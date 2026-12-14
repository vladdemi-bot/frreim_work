import {Injectable} from '@nestjs/common';
export type CacheEvent='MISS'|'HIT'|'INVALIDATE';
@Injectable()
export class CacheLog {
 private events=new Map<string,CacheEvent[]>();
 record(event:CacheEvent,key:string){const list=this.events.get(key)??[];list.push(event);this.events.set(key,list.slice(-40));console.log(`[cache] ${event} ${key}`);}
 get(key:string){return [...(this.events.get(key)??[])];}
}
