// Окремий готовий приклад без Jest: подивитися поведінку ДО написання тестів.
import 'reflect-metadata';import {ProjectSummaryService} from '../src/project-summary.service';
import {SummaryCache} from '../src/summary-cache';import {SummaryRepository} from '../src/summary.repository';import type {ProjectSummary} from '../src/project-summary.type';
async function main(){
 const data=new Map<string,ProjectSummary>();let reads=0;
 const cache:SummaryCache={get:async key=>data.get(key),set:async(key,v,ttl)=>{console.log('SET',key,'TTL',ttl);data.set(key,v);},del:async key=>{console.log('DEL',key);data.delete(key);}};
 const repo:SummaryRepository={getSummary:async id=>{reads++;return {projectId:id,taskCount:3,completedCount:1};}};
 const service=new ProjectSummaryService(repo,cache);
 console.log('MISS:',await service.getSummary(7),'repository reads:',reads);
 console.log('HIT:',await service.getSummary(7),'repository reads:',reads);
 await service.invalidate(7);
 console.log('AFTER INVALIDATE:',await service.getSummary(7),'repository reads:',reads);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
