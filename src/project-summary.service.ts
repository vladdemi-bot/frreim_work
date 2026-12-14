import {Injectable} from '@nestjs/common';
import {SummaryCache} from './summary-cache';import {ProjectsRepository,type ProjectSummary} from './projects.repository';import {CacheLog} from './cache-log';
@Injectable()
export class ProjectSummaryService {
 constructor(private readonly repository:ProjectsRepository,private readonly cache:SummaryCache,private readonly trace:CacheLog){}
 async get(projectId:number):Promise<ProjectSummary>{
  const key=`project-summary:${projectId}`;
  const cached=await this.cache.get(key);
  if(cached){
   this.trace.record('HIT',key);
   return cached;
  }
  this.trace.record('MISS',key);
  const summary=this.repository.summary(projectId);
  await this.cache.set(key,summary,30);
  return summary;
 }
}
