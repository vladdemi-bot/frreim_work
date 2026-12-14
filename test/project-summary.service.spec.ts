import 'reflect-metadata';
import {Test,type TestingModule} from '@nestjs/testing';
import {ProjectSummaryService} from '../src/project-summary.service';
import {SummaryCache} from '../src/summary-cache';import {SummaryRepository} from '../src/summary.repository';
import {makeCache,makeRepo,summary} from './doubles';
describe('ProjectSummaryService: без Redis і БД',()=>{
 let moduleRef:TestingModule|undefined;
 let service:ProjectSummaryService;
 let cache:ReturnType<typeof makeCache>;
 let repo:ReturnType<typeof makeRepo>;
 beforeEach(async()=>{
  cache=makeCache();repo=makeRepo();
  const builder=Test.createTestingModule({providers:[ProjectSummaryService,
   {provide:SummaryCache,useValue:{}},{provide:SummaryRepository,useValue:{}}]});
  builder.overrideProvider(SummaryCache).useValue(cache);
  builder.overrideProvider(SummaryRepository).useValue(repo);
  moduleRef=await builder.compile();
  service=moduleRef.get(ProjectSummaryService);
 });
 afterEach(async()=>{await moduleRef?.close();moduleRef=undefined;});
 it('cache miss: читає repository і кешує summary з TTL 30 с',async()=>{
  cache.get.mockResolvedValue(undefined);
  repo.getSummary.mockResolvedValue(summary);

  const actual=await service.getSummary(7);

  expect(actual).toEqual(summary);
  expect(repo.getSummary).toHaveBeenCalledWith(7);
  expect(cache.get).toHaveBeenCalledWith('project-summary:7');
  expect(cache.set).toHaveBeenCalledWith('project-summary:7',summary,30);
 });
 it('cache hit: повертає cache без читання repository',async()=>{
  cache.get.mockResolvedValue(summary);

  const actual=await service.getSummary(7);

  expect(actual).toEqual(summary);
  expect(cache.get).toHaveBeenCalledWith('project-summary:7');
  expect(repo.getSummary).not.toHaveBeenCalled();
  expect(cache.set).not.toHaveBeenCalled();
 });
 it('invalidation: видаляє ключ лише потрібного проєкту',async()=>{
  await service.invalidate(7);

  expect(cache.del).toHaveBeenCalledWith('project-summary:7');
  expect(cache.del).toHaveBeenCalledTimes(1);
  expect(repo.getSummary).not.toHaveBeenCalled();
 });
});
