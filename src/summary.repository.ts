import type {ProjectSummary} from './project-summary.type';
export abstract class SummaryRepository {
 abstract getSummary(projectId:number):Promise<ProjectSummary|undefined>;
}
