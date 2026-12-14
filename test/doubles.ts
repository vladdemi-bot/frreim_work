import type {ProjectSummary} from '../src/project-summary.type';
export const summary:ProjectSummary={projectId:7,taskCount:3,completedCount:1};
export function makeCache(){
 const data=new Map<string,ProjectSummary>();
 return {
  get:jest.fn(async(key:string):Promise<ProjectSummary|undefined>=>data.get(key)),
  set:jest.fn(async(key:string,value:ProjectSummary,_ttlSeconds:number):Promise<void>=>{data.set(key,value);}),
  del:jest.fn(async(key:string):Promise<void>=>{data.delete(key);})
 };
}
export const makeRepo=()=>({getSummary:jest.fn(async(_id:number):Promise<ProjectSummary|undefined>=>undefined)});
