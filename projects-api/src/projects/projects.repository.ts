import { Injectable } from '@nestjs/common';
import { MembershipRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProjectsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Фільтрація, сортування і пагінація — у запиті до БД. total рахується з тим самим where. */
  async findPage(params: {
    where: Prisma.ProjectWhereInput;
    orderBy: Prisma.ProjectOrderByWithRelationInput[];
    skip: number;
    take: number;
  }) {
    const { where, orderBy, skip, take } = params;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({ where, orderBy, skip, take }),
      this.prisma.project.count({ where }),
    ]);
    return { items, total };
  }

  findById(id: string) {
    return this.prisma.project.findUnique({ where: { id } });
  }

  /** Project + membership OWNER в одній транзакції. Усі запити всередині — через tx. */
  createWithOwner(projectData: Prisma.ProjectUncheckedCreateInput, ownerId: string) {
    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.create({ data: projectData });

      await tx.projectMembership.create({
        data: { projectId: project.id, userId: ownerId, role: MembershipRole.OWNER },
      });

      return project;
    });
  }

  addMember(projectId: string, userId: string, role: MembershipRole) {
    return this.prisma.projectMembership.create({ data: { projectId, userId, role } });
  }
}
