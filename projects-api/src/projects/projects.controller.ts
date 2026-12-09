import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects-query.dto';
import { ProjectsService } from './projects.service';

const uuidPipe = new ParseUUIDPipe({
  exceptionFactory: () => new BadRequestException({ code: 'VALIDATION_ERROR', message: 'id має бути UUID' }),
});

@Controller('projects')
export class ProjectsController {
  constructor(private readonly service: ProjectsService) {}

  @Get()
  list(@Query() query: ListProjectsQueryDto) {
    return this.service.list(query);
  }

  @Post()
  async create(@Body() dto: CreateProjectDto, @Res({ passthrough: true }) res: Response) {
    const project = await this.service.create(dto);
    res.setHeader('Location', `/api/projects/${project.id}`);
    return project;
  }

  @Get(':id')
  getOne(@Param('id', uuidPipe) id: string) {
    return this.service.getById(id);
  }

  @Post(':id/members')
  addMember(@Param('id', uuidPipe) id: string, @Body() dto: AddMemberDto) {
    return this.service.addMember(id, dto);
  }
}
