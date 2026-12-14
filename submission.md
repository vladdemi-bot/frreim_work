# Здача ПР14

ПІБ, група: Demianencko_Vlad_knk-23

URL усіх трьох запитів до CampusHub:

- http://127.0.0.1:3014/events/1/weather

## success

HTTP-статус і JSON:

HTTP/1.1 200 OK

```json
{"temperature":18}
```

## slow

HTTP-статус і JSON:

HTTP/1.1 504 Gateway Timeout

```json
{"code":"UPSTREAM_TIMEOUT"}
```

Орієнтовний час відповіді: приблизно 1276 мс.

## invalid

Що повернув провайдер:

```json
{"temperature":"warm"}
```

HTTP-статус і JSON нашого API:

HTTP/1.1 502 Bad Gateway

```json
{"code":"UPSTREAM_BAD_RESPONSE"}
```

## Перевірки

`npm run typecheck` — результат: PASS, помилок типів немає.

`npm run check` — результат: PASS для всіх готових сценаріїв перевірки.

## Відповіді на запитання

1. Який запит надсилає Postman, а який — Express? Укажіть, куди йде кожен із них.

Postman або REST Client надсилає запити до CampusHub на порт 3014 і до провайдера на порт 4014 для перемикання режиму. Express приймає запит CampusHub і сам надсилає окремий GET на провайдер за адресою з конфігурації.

2. Чому зовнішній HTTP 200 із `{"temperature":"warm"}` дає `502` у CampusHub? Що тут перевіряє `safeParse`?

Це помилка даних провайдера, тому CampusHub повертає 502, а не 400. `weatherSchema.safeParse(raw)` перевіряє тип і межі поля `temperature`: рядок "warm" не є скінченним числом від -100 до 70.

3. Провайдер одразу надіслав заголовки, але затримав тіло. Який статус поверне CampusHub і чому?

CampusHub поверне 504 `UPSTREAM_TIMEOUT`, тому що виконання запиту перевищує готовий таймаут 1000 мс під час очікування або читання тіла.

4. Чому після таймауту наступний запит знову може успішно отримати погоду?

Для кожного виклику `requestJson` створює новий `AbortController` і таймер. Попереднє скасування не кешується й не блокує наступний запит, тому після повернення провайдера в `success` новий запит працює нормально.

## Додаткова перевірка

Файл запитів або експорт Postman:

[requests-extra.http](requests-extra.http)

`body-slow` — статус і JSON:

HTTP/1.1 504 Gateway Timeout

```json
{"code":"UPSTREAM_TIMEOUT"}
```

Повторний GET у режимі `success` — статус і JSON:

HTTP/1.1 200 OK

```json
{"temperature":18}
```
