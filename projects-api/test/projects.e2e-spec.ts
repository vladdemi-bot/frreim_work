import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MembershipRole, Prisma, ProjectStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

describe('Projects API (інтеграційні тести з реальною PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    // захист: тести очищають таблиці, тому працюємо лише з тестовою БД
    if (!/test/i.test(process.env.DATABASE_URL ?? '')) {
      throw new Error('DATABASE_URL має вказувати на тестову БД (у назві має бути "test"). Створіть .env.test');
    }
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await prisma.projectMembership.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();
  });

  const http = () => request(app.getHttpServer());
  const getList = (qs = '') => http().get(`/api/projects${qs}`);
  const mkUser = () => prisma.user.create({ data: { email: `${randomUUID()}@test.example`, name: 'Tester' } });
  const mkProjects = async (n: number, extra: Partial<Prisma.ProjectUncheckedCreateInput> = {}) => {
    for (let i = 1; i <= n; i++) {
      await prisma.project.create({ data: { name: `Project ${String(i).padStart(3, '0')}`, ...extra } });
    }
  };

  // ---------------------------------------------------------------- пагінація
  describe('пагінація', () => {
    it('без параметрів: перша сторінка зі стандартним size', async () => {
      await mkProjects(12);
      const res = await getList().expect(200);
      expect(res.body.data).toHaveLength(10);
      expect(res.body.meta).toEqual({
        page: 1,
        size: 10,
        total: 12,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      });
    });

    it('size=1 і size=100 допустимі', async () => {
      await mkProjects(3);
      const one = await getList('?size=1').expect(200);
      expect(one.body.data).toHaveLength(1);
      expect(one.body.meta.size).toBe(1);
      expect(one.body.meta.totalPages).toBe(3);

      const hundred = await getList('?size=100').expect(200);
      expect(hundred.body.data).toHaveLength(3);
      expect(hundred.body.meta.size).toBe(100);
    });

    it.each(['?page=0', '?size=-5', '?size=0', '?size=101', '?page=abc', '?size=1.5', '?page=1&page=2'])(
      '%s -> 400 зі зрозумілою помилкою',
      async (qs) => {
        const res = await getList(qs).expect(400);
        expect(res.body.statusCode).toBe(400);
        expect(res.body.code).toBe('VALIDATION_ERROR');
        expect(res.body.requestId).toBeDefined();
        expect(res.body.details.length).toBeGreaterThan(0);
      },
    );

    it('сторінка за межами списку: 200 і data: []', async () => {
      await mkProjects(3);
      const res = await getList('?page=5&size=10').expect(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.meta.total).toBe(3);
      expect(res.body.meta.hasNextPage).toBe(false);
      expect(res.body.meta.hasPreviousPage).toBe(true);
    });

    it('порожня таблиця: 200, totalPages 0', async () => {
      const res = await getList().expect(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.meta.totalPages).toBe(0);
      expect(res.body.meta.hasNextPage).toBe(false);
    });
  });

  // --------------------------------------------------------------- фільтрація
  describe('фільтрація', () => {
    it('status і assigneeId: лише відповідні записи, total з тими самими фільтрами', async () => {
      const a = await mkUser();
      const b = await mkUser();
      await prisma.project.createMany({
        data: [
          { name: 'A1', status: ProjectStatus.ACTIVE, assigneeId: a.id },
          { name: 'A2', status: ProjectStatus.ACTIVE, assigneeId: a.id },
          { name: 'A3', status: ProjectStatus.COMPLETED, assigneeId: a.id },
          { name: 'B1', status: ProjectStatus.ACTIVE, assigneeId: b.id },
          { name: 'N1', status: ProjectStatus.ARCHIVED },
        ],
      });

      const byStatus = await getList('?status=ACTIVE').expect(200);
      expect(byStatus.body.data.every((p: any) => p.status === 'ACTIVE')).toBe(true);
      expect(byStatus.body.meta.total).toBe(3);

      const byAssignee = await getList(`?assigneeId=${a.id}`).expect(200);
      expect(byAssignee.body.data.every((p: any) => p.assigneeId === a.id)).toBe(true);
      expect(byAssignee.body.meta.total).toBe(3);

      const both = await getList(`?status=ACTIVE&assigneeId=${a.id}`).expect(200);
      expect(both.body.data.map((p: any) => p.name).sort()).toEqual(['A1', 'A2']);
      expect(both.body.meta.total).toBe(2);

      // total збігається з кількістю на всіх сторінках, а не з кількістю усіх проєктів
      const paged = await getList('?status=ACTIVE&size=2').expect(200);
      expect(paged.body.data).toHaveLength(2);
      expect(paged.body.meta.total).toBe(3);
      expect(paged.body.meta.totalPages).toBe(2);
    });

    it('немає збігів: 200 і порожній список', async () => {
      await mkProjects(2);
      const res = await getList(`?assigneeId=${randomUUID()}`).expect(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.meta.total).toBe(0);
    });

    it('невідомий status і некоректний UUID: 400', async () => {
      await getList('?status=UNKNOWN').expect(400);
      await getList('?assigneeId=not-a-uuid').expect(400);
    });
  });

  // --------------------------------------------------------------- сортування
  describe('сортування', () => {
    it('невідоме поле або напрямок: 400', async () => {
      await getList('?sort=password').expect(400);
      await getList('?order=up').expect(400);
    });

    it('sort=name&order=asc', async () => {
      await prisma.project.createMany({ data: [{ name: 'Charlie' }, { name: 'Alpha' }, { name: 'Bravo' }] });
      const res = await getList('?sort=name&order=asc').expect(200);
      expect(res.body.data.map((p: any) => p.name)).toEqual(['Alpha', 'Bravo', 'Charlie']);
    });

    it('однакові createdAt: однозначний порядок за id, однаковий при повторі і між сторінками', async () => {
      const at = new Date('2026-01-01T00:00:00.000Z');
      const ids = [1, 2, 3, 4, 5].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
      await prisma.project.createMany({
        data: ids.map((id) => ({ id, name: 'Same', createdAt: at, updatedAt: at })),
      });

      // за замовчуванням createdAt desc, id desc
      const first = await getList().expect(200);
      expect(first.body.data.map((p: any) => p.id)).toEqual([...ids].reverse());

      // повтор без зміни даних — той самий порядок
      const second = await getList().expect(200);
      expect(second.body.data).toEqual(first.body.data);

      // asc: id asc
      const asc = await getList('?sort=createdAt&order=asc').expect(200);
      expect(asc.body.data.map((p: any) => p.id)).toEqual(ids);

      // сторінки не дублюють і не гублять записи
      const seen: string[] = [];
      for (const page of [1, 2, 3]) {
        const res = await getList(`?size=2&page=${page}`).expect(200);
        seen.push(...res.body.data.map((p: any) => p.id));
      }
      expect(seen).toEqual([...ids].reverse());
    });

    it('усі параметри разом', async () => {
      const user = await mkUser();
      for (const name of ['delta', 'bravo', 'echo', 'alpha', 'charlie', 'foxtrot', 'golf']) {
        await prisma.project.create({ data: { name, status: ProjectStatus.ACTIVE, assigneeId: user.id } });
      }
      await prisma.project.create({ data: { name: 'archived', status: ProjectStatus.ARCHIVED } });

      const res = await getList('?page=1&size=5&status=ACTIVE&sort=name&order=asc').expect(200);
      expect(res.body.data.map((p: any) => p.name)).toEqual(['alpha', 'bravo', 'charlie', 'delta', 'echo']);
      expect(res.body.meta).toMatchObject({ page: 1, size: 5, total: 7, totalPages: 2, hasNextPage: true });
    });
  });

  // ---------------------------------------------------- створення + транзакція
  describe('створення проєкту з власником', () => {
    it('створює Project і membership OWNER', async () => {
      const owner = await mkUser();
      const res = await http().post('/api/projects').send({ name: '  Новий проєкт  ', ownerId: owner.id }).expect(201);

      expect(res.headers.location).toBe(`/api/projects/${res.body.id}`);
      expect(res.body.name).toBe('Новий проєкт');

      const project = await prisma.project.findUnique({ where: { id: res.body.id } });
      expect(project).not.toBeNull();
      const memberships = await prisma.projectMembership.findMany({ where: { projectId: res.body.id } });
      expect(memberships).toHaveLength(1);
      expect(memberships[0]).toMatchObject({ userId: owner.id, role: MembershipRole.OWNER });
    });

    it('помилка membership (немає власника): проєкт не залишається в БД (rollback)', async () => {
      const res = await http()
        .post('/api/projects')
        .send({ name: 'Rollback project', ownerId: randomUUID() })
        .expect(400);
      expect(res.body.code).toBe('INVALID_REFERENCE');

      // перевіряємо стан БД окремим запитом
      expect(await prisma.project.count({ where: { name: 'Rollback project' } })).toBe(0);
      expect(await prisma.project.count()).toBe(0);
      expect(await prisma.projectMembership.count()).toBe(0);
    });

    it('некоректне тіло: 400 без запису в БД', async () => {
      const owner = await mkUser();
      await http().post('/api/projects').send({ ownerId: owner.id }).expect(400);
      await http().post('/api/projects').send({ name: 'x', ownerId: 'bad' }).expect(400);
      expect(await prisma.project.count()).toBe(0);
    });

    it('два нові проєкти того самого власника — не дубль membership', async () => {
      const owner = await mkUser();
      await http().post('/api/projects').send({ name: 'P1', ownerId: owner.id }).expect(201);
      await http().post('/api/projects').send({ name: 'P2', ownerId: owner.id }).expect(201);
      expect(await prisma.projectMembership.count({ where: { userId: owner.id } })).toBe(2);
    });
  });

  // ---------------------------------------------------- унікальність membership
  describe('конфлікт унікальності membership', () => {
    it('повторне додавання учасника: 409 і немає дубля', async () => {
      const owner = await mkUser();
      const member = await mkUser();
      const created = await http().post('/api/projects').send({ name: 'P', ownerId: owner.id }).expect(201);
      const projectId = created.body.id;

      await http().post(`/api/projects/${projectId}/members`).send({ userId: member.id }).expect(201);

      const dup = await http().post(`/api/projects/${projectId}/members`).send({ userId: member.id }).expect(409);
      expect(dup.body).toMatchObject({
        statusCode: 409,
        code: 'MEMBERSHIP_ALREADY_EXISTS',
        message: 'Користувач уже є учасником проєкту',
      });
      expect(dup.body.requestId).toBeDefined();
      expect(JSON.stringify(dup.body)).not.toMatch(/prisma|constraint|P2002/i);

      expect(await prisma.projectMembership.count({ where: { projectId, userId: member.id } })).toBe(1);
    });

    it('власник проєкту не може бути доданий вдруге', async () => {
      const owner = await mkUser();
      const created = await http().post('/api/projects').send({ name: 'P', ownerId: owner.id }).expect(201);
      await http().post(`/api/projects/${created.body.id}/members`).send({ userId: owner.id }).expect(409);
    });

    it('неіснуючий проєкт: 404; неіснуючий користувач: 400', async () => {
      const user = await mkUser();
      await http().post(`/api/projects/${randomUUID()}/members`).send({ userId: user.id }).expect(404);

      const owner = await mkUser();
      const created = await http().post('/api/projects').send({ name: 'P', ownerId: owner.id }).expect(201);
      await http().post(`/api/projects/${created.body.id}/members`).send({ userId: randomUUID() }).expect(400);
    });

    it('unique constraint працює на рівні БД, а не лише в сервісі', async () => {
      const owner = await mkUser();
      const project = await prisma.project.create({ data: { name: 'P' } });
      await prisma.projectMembership.create({ data: { projectId: project.id, userId: owner.id } });

      await expect(
        prisma.projectMembership.create({ data: { projectId: project.id, userId: owner.id } }),
      ).rejects.toMatchObject({ code: 'P2002' });
    });
  });
});
