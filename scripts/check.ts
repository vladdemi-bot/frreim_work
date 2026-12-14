import {checkLogin} from './auth-check';
import assert from 'node:assert/strict';import {randomInt} from 'node:crypto';import Redis from 'ioredis';
import {createApp} from '../src/create-app';import {ProjectsRepository} from '../src/projects.repository';import {SummaryCache} from '../src/summary-cache';import {CacheLog} from '../src/cache-log';import {config} from '../src/config';
async function main(){const app=await createApp();await app.listen(0,'127.0.0.1');const base=(await app.getUrl())+'/api/v1';
 const repository=app.get(ProjectsRepository),cache=app.get(SummaryCache),trace=app.get(CacheLog);
 const projectId=randomInt(10000,100000000),otherId=projectId+1,key=`project-summary:${projectId}`,otherKey=`project-summary:${otherId}`;
 repository.addFixture(projectId,'QA project',[false,true]);repository.addFixture(otherId,'QA other',[false]);
 const redis=new Redis(config.REDIS_URL,{lazyConnect:true,maxRetriesPerRequest:1,retryStrategy:()=>null});redis.on('error',()=>{});
 try{
  const token=await checkLogin(base);
  const taskUrl=base+`/projects/${projectId}/tasks`;
  const headers={'Content-Type':'application/json',Authorization:`Bearer ${token}`};
  const denied=await fetch(taskUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Unauthorized task'})});
  assert.equal(denied.status,401);
  assert.deepEqual(await denied.json(),{code:'INVALID_ACCESS_TOKEN'});
  await cache.delete(key);await cache.delete(otherKey);
  const get=async(id:number)=>{const r=await fetch(base+`/projects/${id}/summary`);assert.equal(r.status,200);return r.json();};
  const first=await get(projectId);assert.deepEqual(first,{id:projectId,title:'QA project',tasksCount:2,doneCount:1});assert.equal(repository.summaryReads(projectId),1);
  assert.ok((await cache.ttl(key))>0&&(await cache.ttl(key))<=30,'TTL must be 30 seconds, not milliseconds/no expiry');
  assert.deepEqual(await get(projectId),first);assert.equal(repository.summaryReads(projectId),1,'HIT must skip repository');
  await get(otherId);
  const added=await fetch(taskUrl,{method:'POST',headers,body:JSON.stringify({title:'QA task'})});assert.equal(added.status,201);
  assert.equal(await cache.get(key),null,'After successful write the current project key must be removed');assert.notEqual(await cache.get(otherKey),null,'Other project cache must remain');
  assert.equal((await get(projectId)).tasksCount,3);assert.equal(repository.summaryReads(projectId),2);
  assert.deepEqual(trace.get(key),['MISS','HIT','INVALIDATE','MISS']);
  await get(otherId);assert.equal(repository.summaryReads(otherId),1);
  const invalid=await fetch(taskUrl,{method:'POST',headers,body:JSON.stringify({title:'   '})});assert.equal(invalid.status,400);assert.notEqual(await cache.get(key),null,'Failed validation must not invalidate cache');
  // Прискорюємо закінчення тільки ВЛАСНОГО тестового ключа. Прикладний TTL лишається 30с.
  await redis.connect();await redis.pexpire(config.CACHE_NAMESPACE+key,30);await new Promise(r=>setTimeout(r,70));
  assert.equal((await get(projectId)).tasksCount,3);assert.equal(repository.summaryReads(projectId),3,'Expired key must cause a fresh repository read');
  console.log('PASS: MISS -> HIT -> INVALIDATE -> MISS; TTL30s; actual Redis expiry; no extra repository read; project-specific key; failed write preserves cache');
 }finally{if(redis.status==='ready')await redis.quit();else redis.disconnect();await cache.delete(key);await cache.delete(otherKey);await app.close();}}
main().catch(e=>{console.error(e?.message??e);process.exitCode=1;});
