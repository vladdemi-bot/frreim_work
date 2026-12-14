# ПР13. Три тести cache-сервісу без Redis і БД
КНК-23 · Серверні фреймворки та REST API.

Мета: перевірити справжній ProjectSummaryService з підміненими залежностями через NestJS TestingModule та overrideProvider.

Окрема практична пара — 90 хвилин: 15 хв запуск і пояснення, 35–40 хв основна робота, 35–40 хв перевірка, запитання та здача. Лекція проводиться окремо.
Лекція 13: https://docs.google.com/presentation/d/1XkvIU357Jw7zdwr_gulZlNGEG4K4w8-5QZ1hlOr2XwM/edit

## Що вже підготовлено
Готові сервіс, cache/repository tokens, fake cache на Map із jest.fn, fixture summary для проєкту 7, Jest/TypeScript, TestingModule, три test-заготовки та демонстрація. Змінюється лише **test/project-summary.service.spec.ts** у чотирьох TODO. Сервер, HTTP-запити, Prisma, Docker і Redis не потрібні. Робота автономна: код із пропущеної ПР11 не переносити.

Передумови: async/await, DI та provider tokens, cache hit/miss з лекції 11, базові expect і jest.fn з лекції 13. TTL у контракті — секунди, miss — undefined.

Це ізольований варіант сервісу з лекції 13: getSummary(7), invalidate(7), cache.del(). У ПР11 відповідні операції називалися get()/cache.delete(), а інвалідація викликалася з TasksService. Алгоритм кешування готовий і повторно не здається. Тут оцінюємо лише тести.

## Запуск
Потрібен Node.js 22 та npm. Відкрийте термінал у каталозі з package.json:
```sh
npm ci
npm run demo
npm run typecheck
npm test
```
Перший npm test **навмисно червоний**: три помилки TODO_CACHE_MISS, TODO_CACHE_HIT, TODO_INVALIDATION означають незавершені тести. Це не проблема встановлення. typecheck має проходити вже у стартері. Для цієї практичної не існує адреси localhost або Postman-колекції: викликаємо методи напряму, HTTP не запускаємо.

npm ci потребує інтернету лише для встановлення залежностей. Після встановлення виконання тестів не потребує мережі; test/no-network.ts блокує спроби створити мережеве з'єднання з тестового процесу. Не видаляйте цей запобіжник.

## Чотири кроки — 35–40 хвилин
1. **Підміни — 10 хв.** У beforeEach знайдіть builder. Перед compile() двічі викличте builder.overrideProvider(TOKEN).useValue(DOUBLE): для SummaryCache передайте cache, для SummaryRepository — repo. Не підміняйте ProjectSummaryService, він має лишатися справжнім. Підказка: TOKEN — імпортований клас, а не рядок із його назвою. Нові doubles вже створюються перед кожним тестом.
2. **Cache miss — 10 хв.** Задайте cache.get.mockResolvedValue(undefined) та repo.getSummary.mockResolvedValue(summary). Викличте await service.getSummary(7). Перевірте actual через toEqual(summary), repository-read з аргументом 7, cache.get з ключем project-summary:7 і cache.set з трьома аргументами: ключ, summary, 30. Приберіть throw TODO тільки після додавання перевірок.
3. **Cache hit — 10 хв.** Налаштуйте cache.get так, щоб він одразу повертав summary. Викличте getSummary(7). Перевірте результат і ключ; repo.getSummary та cache.set не повинні викликатися: expect(fn).not.toHaveBeenCalled(). Одного toEqual недостатньо, щоб довести економію читання repository.
4. **Інвалідація і повторний запуск — 5–10 хв.** Викличте await service.invalidate(7). Перевірте, що cache.del викликано з project-summary:7 рівно один раз, а repository не читали. Запустіть npm run check, потім npm test ще раз. Заповніть submission.md.

Усе лишається в одному spec-файлі. Не змінюйте production-сервіс, щоб підігнати його під expect. У кожному it має бути Act із викликом справжнього сервісу та кілька Assert. Порожній it або expect(true).toBe(true) не перевіряє навчальну мету.

## Очікувана поведінка
Fixture: {"projectId":7,"taskCount":3,"completedCount":1}.

| Сценарій | Дії залежностей | Результат |
|---|---|---|
| Miss | get → undefined; repository повертає summary; set(key, summary, 30) | summary |
| Hit | get → summary; repository та set не викликаються | summary |
| Invalidation | del('project-summary:7') рівно один раз; repository не викликається | Promise<void> |

Після виконання:
```text
PASS test/project-summary.service.spec.ts
Tests: 3 passed, 3 total
```
Новий стан doubles у beforeEach та закриття moduleRef у afterEach вже готові. Після повторного запуску результат має лишатися 3/3. Готове npm run demo показує MISS (repository reads: 1), HIT (reads: 1), DEL, наступний MISS (reads: 2); це демонстрація, а не заміна тестів.

## Що здати
- test/project-summary.service.spec.ts із завершеними підмінами й трьома тестами.
- Заповнений submission.md із результатами двох запусків та короткими відповідями.
- Не додавати node_modules, coverage або весь архів без пояснення.

## Оцінювання — максимум 3 бали
| Бали | Що перевіряється |
|---|---|
| 0,75 | Обидві залежності підмінено через overrideProvider до compile; реальний сервіс, немає мережевих залежностей. |
| 0,75 | Miss-тест перевіряє результат repository та cache.set з правильним ключем і TTL 30. |
| 0,75 | Hit-тест доводить відсутність repository-read; invalidation видаляє правильний ключ; 3/3 двічі. |
| 0,75 | Здача відтворювана; зрозуміло пояснено, що доводять asserts і які межі unit-тестів. |

Додатково за бажанням: cache.get.mockRejectedValue(new Error('CACHE_DOWN')); await expect(service.getSummary(7)).rejects.toThrow('CACHE_DOWN'). У готовому сервісі помилка кешу передається виклику; fallback не реалізовано. Додатковий тест не є умовою максимуму.

## Межі перевірки
Unit-тести не доводять правильність живого Redis, реального TTL, HTTP-авторизації чи виклику інвалідації після запису БД. Ці межі не додаються до обов'язкових трьох тестів. На відміну від ПР15 іншого курсу, тут немає Express/Supertest і перевірок статусів 201/409/404.

## Викладачу до пари
Розпакувати стартер на кожному робочому місці, перевірити Node, заздалегідь виконати npm ci та npm run demo. Продемонструвати червоні TODO-тести й пояснити, що їх мають замінити asserts. Мати чисту копію стартера для тих, хто пропустив ПР11. Без попередньо встановлених залежностей час 35–40 хв нереалістичний. Розв'язок викладача зберігається окремо, студентам його не роздавати.

Джерела: https://docs.nestjs.com/fundamentals/testing ; https://jestjs.io/docs/mock-function-api ; https://jestjs.io/docs/expect
