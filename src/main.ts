import {createApp} from './create-app';import {config} from './config';import Redis from 'ioredis';
// Репозиторій цього автономного тренажера зберігає fixtures у пам'яті.
// Перед запуском API прибираємо лише два власні кеш-ключі цих fixtures,
// щоб перезапуск не показував старі підсумки після скидання задач у пам'яті.
async function main(){const redis=new Redis(config.REDIS_URL,{maxRetriesPerRequest:1,connectTimeout:1500,retryStrategy:()=>null});redis.on('error',()=>{});
 try{await redis.del(config.CACHE_NAMESPACE+'project-summary:1',config.CACHE_NAMESPACE+'project-summary:2');}finally{await redis.quit();}
 const app=await createApp();await app.listen(config.PORT,'127.0.0.1');console.log(`StudyFlow API http://127.0.0.1:${config.PORT}/api/v1`);
 for(const signal of ['SIGTERM','SIGINT'] as const)process.once(signal,async()=>{await app.close();process.exit(0);});}
main().catch(e=>{console.error(e?.message??'Startup failed');process.exitCode=1;});
