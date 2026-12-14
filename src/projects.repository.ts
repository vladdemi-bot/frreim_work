import {Injectable,NotFoundException} from '@nestjs/common';
export interface Task {id:number;projectId:number;title:string;done:boolean;}
export interface ProjectSummary {id:number;title:string;tasksCount:number;doneCount:number;}
interface Project {id:number;title:string;tasks:Task[];}
@Injectable()
export class ProjectsRepository {
 private projects=new Map<number,Project>();private reads=new Map<number,number>();private nextTaskId=10;
 constructor(){this.addFixture(1,'StudyFlow',[false,true]);this.addFixture(2,'CampusHub',[false]);}
 addFixture(id:number,title:string,done:boolean[]){this.projects.set(id,{id,title,tasks:done.map((d,i)=>({id:-(id*10+i),projectId:id,title:'Навчальна задача '+(i+1),done:d}))});}
 private project(id:number){const p=this.projects.get(id);if(!p)throw new NotFoundException({code:'PROJECT_NOT_FOUND'});return p;}
 summary(id:number):ProjectSummary{const p=this.project(id);this.reads.set(id,(this.reads.get(id)??0)+1);console.log(`[repository] summary id=${id} read=${this.reads.get(id)}`);return {id:p.id,title:p.title,tasksCount:p.tasks.length,doneCount:p.tasks.filter(t=>t.done).length};}
 addTask(projectId:number,title:string):Task{const p=this.project(projectId);const task={id:this.nextTaskId++,projectId,title,done:false};p.tasks.push(task);return {...task};}
 summaryReads(id:number){return this.reads.get(id)??0;}
}
