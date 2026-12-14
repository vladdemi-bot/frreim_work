import {Injectable,NotFoundException} from '@nestjs/common';
import {SummaryCache} from './summary-cache';import {SummaryRepository} from './summary.repository';import type {ProjectSummary} from './project-summary.type';
@Injectable()
export class ProjectSummaryService {
 constructor(private readonly repo:SummaryRepository,private readonly cache:SummaryCache){}
 async getSummary(projectId:number):Promise<ProjectSummary>{
  const key=`project-summary:${projectId}`;
  const cached=await this.cache.get(key);
  if(cached!==undefined)return cached;
  const summary=await this.repo.getSummary(projectId);
  if(!summary)throw new NotFoundException('PROJECT_NOT_FOUND');
  await this.cache.set(key,summary,30);
  return summary;
 }
 async invalidate(projectId:number):Promise<void>{await this.cache.del(`project-summary:${projectId}`);}
}
