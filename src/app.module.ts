import {BadRequestException,Body,Controller,Get,Module,Param,Post,ServiceUnavailableException,UseGuards} from '@nestjs/common';import {z} from 'zod';
import {AccessTokenGuard,AuthModule} from './auth/auth.module';
import {ProjectSummaryService} from './project-summary.service';import {TasksService} from './tasks.service';import {ProjectsRepository} from './projects.repository';import {SummaryCache} from './summary-cache';import {RedisSummaryCache} from './redis-summary-cache';import {CacheLog} from './cache-log';
function id(raw:string){if(!/^[1-9]\d*$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw new BadRequestException({code:'INVALID_ID'});return Number(raw);}
const taskSchema=z.object({title:z.string().trim().min(1).max(120)}).strict();
@Controller('projects')
class ProjectsController {
 constructor(private readonly summaries:ProjectSummaryService,private readonly tasks:TasksService){}
 @Get(':id/summary') summary(@Param('id') raw:string){return this.summaries.get(id(raw));}
 @UseGuards(AccessTokenGuard)
 @Post(':id/tasks') task(@Param('id') raw:string,@Body() body:unknown){const p=taskSchema.safeParse(body);if(!p.success)throw new BadRequestException({code:'INVALID_INPUT'});return this.tasks.create(id(raw),p.data.title);}
}
@Controller('debug/projects')
class DebugController {
 constructor(private readonly repository:ProjectsRepository,private readonly cache:SummaryCache,private readonly trace:CacheLog){}
 @Get(':id') async debug(@Param('id') raw:string){const projectId=id(raw),key=`project-summary:${projectId}`;return {projectId,summaryReads:this.repository.summaryReads(projectId),cacheEvents:this.trace.get(key),ttlSeconds:await this.cache.ttl(key)};}
}
@Controller('health')
class HealthController {constructor(private readonly cache:SummaryCache){} @Get() async health(){try{const pong=await this.cache.ping();return {status:'ok',redis:pong==='PONG'?'ready':'unknown'};}catch{throw new ServiceUnavailableException({code:'REDIS_UNAVAILABLE'});}}}
@Module({imports:[AuthModule],controllers:[ProjectsController,DebugController,HealthController],providers:[ProjectsRepository,ProjectSummaryService,TasksService,CacheLog,{provide:SummaryCache,useClass:RedisSummaryCache}]})
export class AppModule {}
