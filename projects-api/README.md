# Projects API — пагінація, фільтрація, сортування, транзакції

NestJS + Prisma + PostgreSQL. Структура: **Controller** приймає query → **DTO + ValidationPipe** перевіряють →
**Service** координує → **Repository** виконує запити до БД через `PrismaService`.

## Запуск (Windows, без Docker)

Потрібні Node.js ≥ 18 і встановлений PostgreSQL 14+.

**Найпростіше:** двічі клацніть `setup.cmd` (або `.\setup.cmd` у PowerShell). Скрипт сам:
знайде PostgreSQL → запитає порт і пароль `postgres` → створить бази `campushub` і `campushub_test` →
запише `.env` / `.env.test` → виконає `npm install` → міграцію → інтеграційні тести.

Після цього: `npm run start:dev` → http://localhost:3000/api/projects

**Немає прав адміністратора або невідомий пароль `postgres`?** Запустіть власний локальний PostgreSQL (без прав адміністратора, нічого в системі не змінює):

1. Відкрийте **друге** вікно PowerShell у папці проєкту і виконайте `.\start-local-db.cmd` (перший раз завантажить PostgreSQL, ~1 хв). Вікно не закривайте.
2. У першому вікні `.\setup.cmd`: порт **5440**, пароль **postgres**.

Дані локальної БД лежать у папці `.pgdata` (вона в `.gitignore`).

Вручну (якщо потрібно): створіть бази `campushub` і `campushub_test`, скопіюйте `.env.example` в `.env`,
а `.env.test.example` в `.env.test` (пароль і порт — свої), далі:

```powershell
npm install
npx prisma migrate dev --name init     # створює prisma/migrations (закомітьте)
npm run start:dev
```

Користувачів для ручних перевірок створюйте через `npx prisma studio` (таблиця User).

## Тести (реальна БД, без mock)

```powershell
npm run test:e2e
```

Скрипт на тестовій БД виконує `prisma db push --force-reset`, потім запускає Jest + Supertest.
Тести **очищають таблиці**, тому працюють лише якщо `DATABASE_URL` у `.env.test` містить `test`.

## Ендпоїнти

| Метод і маршрут | Опис | Успіх |
|---|---|---|
| `GET /api/projects` | Список: пагінація, фільтри, сортування | 200 |
| `POST /api/projects` | Створити проєкт + membership OWNER (транзакція) | 201 + `Location` |
| `GET /api/projects/:id` | Один проєкт | 200 / 404 |
| `POST /api/projects/:id/members` | Додати учасника `{ "userId": "<uuid>", "role": "MEMBER" }` | 201 / 409 |

### GET /api/projects

| Параметр | Правила |
|---|---|
| `page` | ціле ≥ 1, за замовчуванням 1 |
| `size` | ціле 1..100, за замовчуванням 10 |
| `status` | `ACTIVE`, `COMPLETED`, `ARCHIVED` |
| `assigneeId` | UUID відповідального (`Project.assigneeId`) |
| `sort` | `createdAt` (за замовч.), `updatedAt`, `name` |
| `order` | `desc` (за замовч.), `asc` |

Відсутній фільтр не застосовується; обидва задані — діють разом (AND). Сортування завжди має другий ключ `id`
(у тому ж напрямку). Некоректні значення → `400`; немає збігів або сторінка за межами → `200` і `data: []`.

```
GET /api/projects?page=1&size=5&status=ACTIVE&sort=name&order=asc
```
```json
{
  "data": [ { "id": "…", "name": "alpha", "status": "ACTIVE", "…": "…" } ],
  "meta": { "page": 1, "size": 5, "total": 7, "totalPages": 2, "hasNextPage": true, "hasPreviousPage": false }
}
```

### POST /api/projects

```json
{ "name": "Мій проєкт", "description": "необов’язково", "assigneeId": "<uuid, необов’язково>", "ownerId": "<uuid>" }
```
`Project` і `ProjectMembership(role = OWNER)` створюються в одній `prisma.$transaction`. Якщо другий запис не вдався
(наприклад, `ownerId` не існує) — відкат, проєкт у БД не лишається. Без авторизації `ownerId` береться з тіла;
з авторизацією його треба брати з поточного користувача.

### Формат помилок

```json
{ "statusCode": 409, "code": "MEMBERSHIP_ALREADY_EXISTS", "message": "Користувач уже є учасником проєкту", "requestId": "…" }
```
Помилки валідації мають `code: "VALIDATION_ERROR"` і масив `details` (`field`, `message`). Внутрішні деталі БД клієнту
не віддаються. `requestId` повертається також у заголовку `X-Request-Id`.

| Код | Коли |
|---|---|
| `VALIDATION_ERROR` | некоректні query, тіло або `:id` |
| `INVALID_REFERENCE` | пов’язаний запис не існує (FK, Prisma P2003) |
| `PROJECT_NOT_FOUND` | проєкту немає |
| `MEMBERSHIP_ALREADY_EXISTS` | дубль membership (Prisma P2002, `@@unique([projectId, userId])`) |

## Відповіді на контрольні запитання

1. **Навіщо `id` другим ключем сортування?** Якщо в багатьох записів однакове `createdAt`/`name`, БД не гарантує порядок між ними, і між сторінками записи можуть дублюватись або губитись. `id` унікальний, тож порядок завжди однозначний.
2. **Сторінки та курсор.** За номером (`skip/take`) — просто, можна перейти на довільну сторінку, але на великих зміщеннях повільно, а при вставках/видаленнях між запитами записи «з’їжджають». За курсором («після запису X») — швидко і стабільно на великих даних, але без довільного переходу на сторінку та з обов’язковим стабільним ключем сортування.
3. **Чому `total` з тими самими фільтрами?** Інакше `totalPages`, `hasNextPage` і кількість результатів описуватимуть інший набір, ніж у `data`: клієнт показуватиме порожні сторінки або не побачить існуючі.
4. **Без спільної транзакції?** Якщо створення membership зламається, проєкт залишиться без власника («осиротілий»), а повторна спроба створить дубль проєкту. Транзакція гарантує «все або нічого».
5. **Чому перевірки дубля в сервісі недостатньо?** Між перевіркою і вставкою два паралельні запити можуть обидва пройти перевірку (race condition) і створити дубль. Unique constraint у БД атомарний і спрацьовує завжди, навіть для запитів повз сервіс.
