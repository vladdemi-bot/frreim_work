# ПР13. Здача
ПІБ / група: Demianencko_Vlad_knk-23
Команда запуску: npm ci; npm run check; npm test
Результат першого запуску (3/3): npm run check — 3/3 passed
Результат повторного запуску (3/3): npm test — 3/3 passed
- Miss: якими asserts перевірено читання і TTL?
  `repo.getSummary` перевіряється з аргументом `7`, а `cache.set` — з ключем `project-summary:7`, fixture-результатом і TTL `30`.
- Hit: який assert доводить, що repository не читали?
  `expect(repo.getSummary).not.toHaveBeenCalled()` разом із перевіркою повернутого cache-результату.
- Invalidation: який ключ видаляємо?
  Ключ `project-summary:7`; виклик перевіряється один раз через `toHaveBeenCalledTimes(1)`.
- Чому PASS не доводить правильність підключення до справжнього Redis?
  Unit-тест перевіряє підмінені doubles і виклики інтерфейсу, але не реальний Redis-клієнт, мережу, час TTL та збереження даних у живому Redis.
Додати test/project-summary.service.spec.ts. Сервіс і конфігурацію не змінювати.
