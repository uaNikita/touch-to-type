# Переезд на PostgreSQL + Drizzle

Рабочий план. Живёт в репозитории специально: он рассчитан на то, что контекст между
этапами сбрасывается, и каждый следующий этап начинается с чтения этого файла, а не с
повторного вывода тех же решений.

## Решения, которые уже приняты

Не перерешать — только уточнять по ходу.

- **Postgres + Drizzle.** Схема на TS, миграции файлами через `drizzle-kit`, запросы близки
  к SQL. Не Prisma: она тянет codegen и бинарный клиент, которые придётся встраивать в
  `npm run build` и в `Procfile`, а сейчас node запускает `server/**` вообще без шага сборки.
- **`server/**` остаётся на `.mts`** и на type stripping. Схема Drizzle — тоже `.mts`, потому
  что её грузит node, а не vite.
- **Данных в базе нет** (только dev), поэтому переноса данных не будет вообще — только новая
  схема на пустой базе. Это главная причина делать переезд сейчас.
- **Redis не добавляем.** См. раздел про race в `CLAUDE.md`: живая координация гонки — это
  таймеры и сокеты, а не значения в хранилище, и одним KV она не решается.

## Схема

| было (mongo) | стало (postgres) |
|---|---|
| `user` | `users` + `user_settings` (метроном, keyboard, mode) |
| `user.modes.text.entities[]` | `texts` (own row per text, FK на users) |
| `user.modes.syllable.*` | столбцы в `user_settings` (`fingers_*`, `free_*`), `free_letters` как `text[]` |
| `statistic` (`strict: false`) | `sessions` (mode, keyboard, start, end) + `presses` (session_id, character, hits, typos) |
| `client` | `refresh_tokens` (**хеш** токена, `expires_at`, индекс на хеше) |
| `verification` | `verifications` (token hash, type, `expires_at`) |

Всё, что ссылается на пользователя, — `ON DELETE CASCADE`. Это убирает ручную уборку в
`deleteAccount` ([server/controllers/user/controller.mts:102-131](server/controllers/user/controller.mts#L102-L131)),
которая сейчас идёт четырьмя запросами без транзакции.

`presses` отдельной таблицей, а не `jsonb`, — потому что весь смысл переезда в том, чтобы
«точность по букве за месяц» считалась запросом с `GROUP BY`, а не в браузере.

## Область работ

Полная: **11 файлов**. Грепа по `models/` недостаточно — он находит 3 файла, а не 6.
`text` и `syllable` контроллеры **не импортируют модель**, но правят mongoose-документ через
`req.user` (`user.set(...)` + `user.save()`), поэтому меняются тоже. Это 15 из 43 вхождений.

| файл | что в нём |
|---|---|
| `server/database.mts` | подключение как сайд-эффект импорта → пул Drizzle |
| `server/models/*.mts` (4) | удаляются, вместо них `server/schema.mts` |
| `server/passport.mts` | `User.findOne` / `findById`, `validPassword` |
| `server/controllers/auth/controller.mts` | 20 вхождений, самый крупный |
| `server/controllers/user/controller.mts` | 8, здесь же каскадное удаление |
| `server/controllers/modes/text/controller.mts` | 13 — через `req.user`, не через модель |
| `server/controllers/modes/syllable/controller.mts` | 2 — то же |
| `server/errors.mts` | `mongoose.Error.ValidationError` → ошибки Drizzle/pg |
| `server/types.mts` | `MongoDoc` уходит; типы выводятся из схемы |

`store/`, `blocks/`, `client/` не трогаем **кроме** этапа 5 — форма `/user` меняется только
там.

## Этапы

Каждый этап — отдельный заход с чистым контекстом. Читать этот файл + только файлы своего
этапа. Коммит в конце каждого (сообщение предложить, дождаться «да»).

### 1. Схема и подключение — **сделано**

`server/schema.mts` (7 таблиц), `drizzle.config.mts`, `server/database.mts`,
`server/migrations/0000_handy_blue_marvel.sql`. Миграция применена к локальной базе `ttt`
(PostgreSQL 18.4). Проверено на живой базе: 7 таблиц, 7 PK, 7 FK, 4 UNIQUE, 3 CHECK;
удаление пользователя каскадом уносит настройки, тексты, сессии, нажатия и оба вида токенов
одним запросом; CHECK отклоняет `mode='nonsense'`; `server/database.mts` подключается и
читает через drizzle.

Что выяснилось по ходу и решено:

- **`database.mts` держит ОБА подключения.** Убрать `mongoose.connect` на этапе 1 нельзя:
  `server/models/**` остаются до конца этапа 3, и без соединения приложение падает на любом
  запросе к базе. Мongo-половина хардкодит `mongodb://localhost:27017/ttt`, потому что
  `database` в конфиге теперь описывает postgres. Удаляется целой секцией на этапе 3 вместе с
  зависимостью `mongoose`.
- **Креденшелы локального pg — через `PGUSER` / `PGPASSWORD`.** `default.cjs` их не содержит
  специально; `pg` читает env, когда `username`/`password` не заданы. Кода это не потребовало.
  Локально это `postgres` / `postgres`. Имена `DATABASE_USERNAME` / `DATABASE_PASSWORD`,
  которые лежат где-то в окружении, **этот проект не читает** — он ходит только через
  `server/config.mts` и через pg-шные `PG*`.
- На сервере есть посторонняя база `chistaya` от 20 марта — при любых операциях её не трогать.
- **`server/config.mts` больше не использует `import.meta.dirname`.** drizzle-kit грузит
  `drizzle.config.mts` через commonjs-трансформ, где его нет, — `NODE_CONFIG_DIR` собирался из
  `undefined`. Теперь через `fileURLToPath(import.meta.url)`, работает в обоих режимах.
- **drizzle-kit не находит `.mts`-конфиг сам** — ищет `drizzle.config.ts|js|json`. Поэтому все
  три `db-*` скрипта передают `--config=drizzle.config.mts` явно.
- **`new_password_hash` вместо `newPassword`.** Тот же флоу сброса пароля, но в базе хеш, а не
  открытый текст: mongoose-хук хешировал только `password`, а `restoreAccess` писал в
  `newPassword`. На этапе 3 `verifyToken` просто переносит хеш в `password_hash`, не перехешируя.
- **`users.email` теперь UNIQUE** — `signUp` делал `findOne` и потом `insert`, что два
  одновременных сигнапа оба проходят. Проверка формата адреса уезжает в приложение.
- **`sessions (user_id, started_at)` UNIQUE** — это и есть ключ апсерта статистики, так что
  апсерт становится одним `ON CONFLICT` вместо select + ветки.
- **`user_settings.text_selected_id` → FK с `ON DELETE SET NULL`.** Массив в документе такого
  выразить не мог: удаление текста оставляло висящий `selectedId`.
- Дефолт из `defaultsWhichCanBeOverwrittenByLS.text.entities` (два демо-текста) столбцом больше
  не выражается — это засев двух строк при регистрации, логика приложения. Этап 3.

### 2. Better Auth — **вместо** прежнего этапа 2

Прежний этап 2 был `verifications` + `refresh_tokens`. Better Auth заменяет обе таблицы своими,
так что делать его перед переходом означало бы писать код на выброс. Session-based auth,
которую хотелось получить отдельно, — это дефолт Better Auth, а не вторая задача.

Better Auth владеет четырьмя таблицами: `user`, `session`, `account`, `verification`. Наши
`user_settings`, `texts`, `presses` и статистика остаются нашими.

Что уходит на удаление: `refresh_tokens`, `verifications`, `server/passport.mts`, весь роутер
`/auth`, токеновая машинерия в `store/slices/fetch.ts` вместе с `fetch.accessToken` /
`refreshToken` в сторе, куки `tt_access` / `tt_refresh`, зависимости `passport`, `passport-jwt`,
`passport-local`, `jsonwebtoken`.

Что закрывается само, без отдельной работы (из разбора авторизации):

- refresh-токен в `PRELOADED_STATE` — токенов в сторе больше нет вообще;
- флаги куки — Better Auth ставит httpOnly / Secure / SameSite сам;
- хеширование и ротация токена — это её `session`;
- rate limiting на auth-эндпоинтах — встроен;
- plaintext `new_password_hash` и генерация пароля сервером — в её флоу пароль задаёт
  пользователь, письмо несёт только одноразовый токен;
- enumeration — ответы обобщённые.

**Монтирование — сделано.** `app.all('/api/auth/*splat', toNodeHandler(auth))` в `index.mts`,
впереди `express.json()`. Проверено на живом сервере (порт 5551, `NODE_CONFIG='{"port":5551}'`):
регистрация через HTTP отдаёт 200, кука приходит с `HttpOnly; SameSite=Lax; Max-Age=604800`
(то есть уже не сессионная), `get-session` по ней работает, старый `/auth/tokens` по-прежнему
отвечает 401 с разобранным телом, SSR-страницы рендерятся. `Secure` на localhost не ставится —
он появится, когда baseURL станет https.

`BETTER_AUTH_SECRET` читается из окружения. В `default.cjs` его нет намеренно.

**Письма — сделано.** `sendMail` извлечён из `controllers/auth/controller.mts` в
`server/utils/sendMail.mts` (нужен обоим стекам), два новых шаблона под её `url`, шаблоны
компилируются синхронно, `requireEmailVerification: true`.

Проверено с подменённым методом транспорта — Gmail-креды в репозитории мёртвые, а проверять
надо обвязку, не SMTP: письмо уходит со ссылкой на `/api/auth/verify-email?token=…` (JWT, час
жизни), вход до подтверждения отклоняется как `FORBIDDEN / EMAIL_NOT_VERIFIED`, сброс пароля
присылает ссылку, пароля в теле ни того, ни другого письма нет.

Осталось в этом этапе: клиент, шаг 4 SSR, авторизация сокета, и только потом удаление старого
роутера и passport.

Отдельно на клиентский этап: ссылка сброса ведёт на `/api/auth/reset-password/:token`, откуда
Better Auth редиректит на `callbackURL` с токеном в запросе. Нужна страница, где посетитель
вводит новый пароль, — сейчас такой нет, `/verify` устроен под старый флоу.

Три вещи, которые надо держать в голове:

- **Better Auth монтируется ДО `express.json()`.** Документация прямо предупреждает: иначе
  клиент подвисает. В `server/index.mts` сейчас `express.json` идёт первым, так что порядок
  придётся менять — и отказ будет тихим, не ошибкой.
- **`auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`** заменяет шаг 4 SSR, где
  сейчас `getData()` ходит HTTP-запросом на самого себя (`http://localhost:5550/user`). Это
  улучшение, но переписывается вся аутентификационная часть `render`.
- **Express 5 требует именованный wildcard:** `app.all('/api/auth/*splat', toNodeHandler(auth))`.

**Схема — сделано.** `server/authSchema.mts` (её четыре таблицы), `server/auth.mts`
(конфигурация), наш `schema.mts` без `users` / `refresh_tokens` / `verifications`, одна
миграция на восемь таблиц, применена. Проверено вызовами самой библиотеки: регистрация,
вход, хеш пароля в `account.password`, `bio` из `additionalFields`, каскад при удалении
пользователя.

Что выяснилось:

- **`user.id` строковый** (32 символа, генерирует библиотека), поэтому `user_settings.user_id`,
  `texts.user_id` и `typing_sessions.user_id` — `text`, а не `uuid`. Общий хелпер `userId()`
  в `schema.mts`.
- **Колонки она ищет по JS-свойству, не по имени в SQL** — проверено эмпирически. Поэтому
  свойства camelCase, а колонки snake_case, как везде у нас.
- **Спрашивать схему надо у пакета, а не у документации.** `getAuthTables()` из
  `better-auth/db` — источник истины; страница про Drizzle-адаптер, например, называет пакет
  `@better-auth/drizzle-adapter`, тогда как импортировать надо `better-auth/adapters/drizzle`.
- **Наш `users` заменён её `user` целиком:** пароль уезжает в `account.password`, `active` →
  `emailVerified`, `new_password_hash` исчезает, `bio` объявляется через `additionalFields`.
- **`name` у неё обязательный**, а наша форма регистрации собирает только адрес. Решить на
  клиентском этапе: собирать имя или подставлять что-то серверу.
- **Срок сессии по умолчанию 7 дней**, у старого refresh-токена было 30 (при том что кука была
  сессионной и умирала с закрытием браузера). Менять или нет — продуктовое решение,
  `session.expiresIn`.
- **`drizzle.config.mts` перечисляет ОБА файла схемы.** С одним диff молча не заметил четыре
  таблицы и сгенерировал неполную миграцию.
- **drizzle-kit не умеет генерировать без TTY, когда в диффе есть и удаление, и создание**
  таблицы: `users` → `user` он принимает за переименование и спрашивает. Пока схему никто не
  читает, это решалось пересборкой единственной миграции; **дальше миграции append-only**, и
  такие переходы придётся разбивать на два шага (сначала удаление, потом создание).

Радиус больше, чем у всех постгресных этапов вместе: кроме сервера это `blocks/Authorization/**`,
`store/slices/fetch.ts`, шаг 4 SSR и авторизация сокета в `race/socket.mts` (она принимает
`tt_access` или `tt_anonymous`). Анонимный флоу — не аутентификация, остаётся своим.

Остаётся настоящей работой, а не подарком: **CSRF**. Cookie-based auth означает, что
изменяющие запросы к нашим `/user`, `/text`, `/syllable` нужно защищать. `SameSite=Lax`
закрывает основное, но не всё.

### 2a. Переименовать `sessions` → `typing_sessions` (сделать до этапа 4)

У Better Auth таблица `session` — про авторизацию, у нас `sessions` — про сессии набора текста.
В Postgres это разные имена, но для человека и в экспортах drizzle (`session` против `sessions`)
это ловушка. Дешёвая миграция сейчас, дорогая — после того как этап 4 напишет по ней запросы.

### 3. `texts`
`text/controller.mts`, `syllable/controller.mts`, `user_settings`. Без `users` — его забирает
Better Auth на этапе 2. Здесь же удаляются `server/models/**`, mongo-секция из `database.mts`
и зависимости `mongoose` / `mongodb`.

### 4. `typing_sessions` + `presses`
Последними, потому что вместе с ними переписывается `getData`: `/user` начинает отдавать
агрегаты, а не всю историю сессий целиком.

### 5. Клиент под новую форму `/user`
`store/slices/user.ts`, `blocks/StatisticPage/index.tsx`, `constants/defaultState.ts`,
`store/types.ts` + `store/index.test.ts` (29 кейсов — единственный тест в проекте, он же
единственная автоматическая проверка всего этапа).

## Экономия контекста

Что реально жжёт токены на такой задаче и что с этим делать:

- **Сброс контекста между этапами.** Этапы независимы, а этот файл держит решения. Без него
  каждый заход заново выводит схему из четырёх моделей.
- **Не читать файл дважды.** В рамках этапа — прочитать, отредактировать, не перечитывать для
  проверки: `Edit` падает, если не совпало.
- **Никаких субагентов на редактирование.** Субагент заново читает те же файлы — двойной
  расход. На разведку (найти все вхождения) — можно, на правку — нет.
- **`npm run typecheck` вместо чтения** — он точнее и дешевле, чем перечитывать файлы в
  поисках несостыковок типов.
- **Проверять `git diff --stat`, а не файлы.**

## Что в переезд не входит

Правки авторизации — отдельная работа, не смешивать. На этот план ложатся только два пункта
из неё, потому что они и так переписываются вместе со схемой:

- хеш refresh-токена (**этап 2**);
- `logout`, привязанный к пользователю: `{ n }` — это форма ответа mongoose 5, на Drizzle она
  всё равно меняется (**этап 2**).

Остальное — флаги куки, rate limiting, plaintext `newPassword`, генерация пароля сервером,
enumeration, httpOnly — отдельными заходами после.
