import {Injectable} from '@nestjs/common';
import {ProjectsRepository} from './projects.repository';import {SummaryCache} from './summary-cache';import {CacheLog} from './cache-log';
@Injectable()
export class TasksService {
 constructor(private readonly repository:ProjectsRepository,private readonly cache:SummaryCache,private readonly trace:CacheLog){}
 async create(projectId:number,title:string){
  const task=this.repository.addTask(projectId,title); // Готовий успішний запис.
  const key=`project-summary:${projectId}`;
  await this.cache.delete(key);
  this.trace.record('INVALIDATE',key);
  return task;
 }
}
