import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { MembershipRole, Prisma } from '@prisma/client';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { DEFAULT_PAGE, DEFAULT_SIZE, ListProjectsQueryDto } from './dto/list-projects-query.dto';
import { ProjectsRepository } from './projects.repository';

@Injectable()
export class ProjectsService {
  constructor(private readonly repo: ProjectsRepository) {}

  async list(query: ListProjectsQueryDto) {
    const page = query.page ?? DEFAULT_PAGE;
    const size = query.size ?? DEFAULT_SIZE;
    const sort = query.sort ?? 'createdAt';
    const order = query.order ?? 'desc';

    // відсутній параметр — фільтр не застосовується
    const where: Prisma.ProjectWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.assigneeId) where.assigneeId = query.assigneeId;

    // другий ключ id — однозначний порядок при однакових значеннях
    const orderBy = [{ [sort]: order }, { id: order }] as Prisma.ProjectOrderByWithRelationInput[];

    const { items, total } = await this.repo.findPage({
      where,
      orderBy,
      skip: (page - 1) * size,
      take: size,
    });

    const totalPages = Math.ceil(total / size);
    return {
      data: items,
      meta: {
        page,
        size,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  create(dto: CreateProjectDto) {
    const { ownerId, ...projectData } = dto;
    return this.repo.createWithOwner(projectData, ownerId);
  }

  async getById(id: string) {
    const project = await this.repo.findById(id);
    if (!project) {
      throw new NotFoundException({ code: 'PROJECT_NOT_FOUND', message: 'Проєкт не знайдено' });
    }
    return project;
  }

  async addMember(projectId: string, dto: AddMemberDto) {
    await this.getById(projectId);
    try {
      return await this.repo.addMember(projectId, dto.userId, dto.role ?? MembershipRole.MEMBER);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({
          code: 'MEMBERSHIP_ALREADY_EXISTS',
          message: 'Користувач уже є учасником проєкту',
        });
      }
      throw e; // P2003 (немає користувача) та інше обробить глобальний фільтр
    }
  }
}
