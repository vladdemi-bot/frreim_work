import {Injectable,type OnModuleInit,type OnModuleDestroy} from '@nestjs/common';
import Redis from 'ioredis';
import {SummaryCache} from './summary-cache';import type {ProjectSummary} from './projects.repository';import {config} from './config';
@Injectable()
export class RedisSummaryCache extends SummaryCache implements OnModuleInit,OnModuleDestroy {
 private readonly client=new Redis(config.REDIS_URL,{lazyConnect:true,maxRetriesPerRequest:1,connectTimeout:1500,retryStrategy:()=>null});
 constructor(){super();this.client.on('error',()=>{});}
 async onModuleInit(){await this.client.connect();}
 async onModuleDestroy(){if(this.client.status==='ready')await this.client.quit();else this.client.disconnect();}
 private key(key:string){return config.CACHE_NAMESPACE+key;}
 async get(key:string):Promise<ProjectSummary|null>{const raw=await this.client.get(this.key(key));return raw===null?null:JSON.parse(raw);}
 async set(key:string,value:ProjectSummary,ttlSeconds:number){if(!Number.isInteger(ttlSeconds)||ttlSeconds<1||ttlSeconds>3600)throw new RangeError('TTL seconds');await this.client.set(this.key(key),JSON.stringify(value),'EX',ttlSeconds);}
 async delete(key:string){await this.client.del(this.key(key));}
 async ttl(key:string){return this.client.ttl(this.key(key));}
 async ping(){return this.client.ping();}
}
