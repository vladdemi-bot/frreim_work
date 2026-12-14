import type {ProjectSummary} from './projects.repository';
// Готовий adapter contract. TTL передається в СЕКУНДАХ.
export abstract class SummaryCache {
 abstract get(key:string):Promise<ProjectSummary|null>;
 abstract set(key:string,value:ProjectSummary,ttlSeconds:number):Promise<void>;
 abstract delete(key:string):Promise<void>;
 abstract ttl(key:string):Promise<number>;
 abstract ping():Promise<string>;
}
