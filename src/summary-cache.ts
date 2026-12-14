import type {ProjectSummary} from './project-summary.type';
// Runtime-token для DI. Мережевої реалізації у цьому тренажері немає.
export abstract class SummaryCache {
 abstract get(key:string):Promise<ProjectSummary|undefined>;
 abstract set(key:string,value:ProjectSummary,ttlSeconds:number):Promise<void>;
 abstract del(key:string):Promise<void>;
}
