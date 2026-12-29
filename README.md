# Дело о пропавшей звезде · Северная роза

**Без спойлеров:** это новогодняя семейная игра для 2–15 человек, у каждого свой экран. Открывайте личные улики, обсуждайте версии вслух и по очереди вводите общие решения. В каждом из четырёх дел восемь глав, 40 личных задач на игрока, совместные этапы, подсказки и оригинальная развязка.

> Внимание: файлы worker/* и scripts/test*.mjs содержат сюжет, ответы и развязку. Если собираетесь играть, не открывайте их.

## Как играть

1. Один участник создаёт комнату на 2–15 игроков и выбирает своё досье.
2. Остальные получают код из восьми символов или ссылку/QR-код и входят со своих телефонов.
3. После входа всех участников создатель начинает дело. В каждой главе на телефонах разные улики; отдельный участник отвечает за общий ввод.
4. После осмотра и обсуждения улик каждый подтверждает готовность, затем назначенный участник проверяет решение. Состояние синхронизируется через сервер.
5. Если состав изменился, до старта можно изменить количество игроков от 2 до 15.

## Запуск локально

Требуется Node.js 24+ (для встроенного SQLite); сторонних npm-зависимостей нет.

```bash
npm run build
npm test
npm run dev
```

Локальный сервер: http://localhost:3000. Можно указать PORT. Локальное хранилище находится в памяти; при перезапуске тестовые комнаты исчезают. Для игры на отдельных телефонах нужен доступный им HTTPS-сервер.

## Архитектура

- worker/game.js — история, роли, личные улики, проверки;
- worker/page.html — мобильный интерфейс;
- worker/index.js — сервер Cloudflare Worker: комнаты, токены участников, подтверждения готовности, подсказки, проверки ответов;
- drizzle/0000_game.sql — схема D1;
- scripts/build.sh / assemble.mjs — собирают Worker ESM в dist/server/index.js;
- scripts/local-db.mjs / dev.mjs — локальная реализация D1-подобного адаптера на SQLite, исключительно для разработки;
- scripts/test.mjs — тесты обеих конфигураций с правильными/неправильными ответами и изоляцией ролей;
- vendor/qr — MIT QRCode, формируется локально, адреса не передаются внешним сервисам.

Для облачного запуска задайте Worker binding DB на D1 и примените SQL-миграцию. Игроки не вводят паспортные, контактные или иные личные данные; роль, код комнаты и игровой токен нужны только для текущего дела. Сервер не включает ответы и улики других игроков в исходную страницу. Комната становится недоступной после 7 дней без обновлений. Ссылка на игру открытая, код каждой комнаты случайный; не публикуйте приватные приглашения в общих каналах.

Сюжет, оформление, графика и персонажи оригинальные. Сходство с реальными людьми случайно. Библиотека формирования QR-кода поставляется с собственной лицензией.

## Universal party mode

Choose one of four original cases, 2–15 players, custom nickname, portrait and a unique detective role with easy, medium or hard difficulty. Each new investigation has eight chapters and forty personal puzzles per player; a separate solo training story runs entirely in the browser. The public page has no room registry. Joining requires the 8-character invitation code and players receive a random device token. Returning to the landing page retains only that device’s session. The host can explicitly close the room for all participants. Additive migrations preserve legacy rooms. All assets are original fictional illustrations.

Run `npm test` for legacy and universal API coverage, including every player count and all four stories. The source and test files contain plot spoilers; do not read them if you plan to play.

The optional adults-only case has a non-graphic fictional mystery and an optional exploration branch. A separate standalone single-player visual novel presents full-screen illustrated scenes and character portraits, 58 branching scenes and nine endings, and saves each dialogue step only on the current device. Feedback is written via a public submission endpoint with no public read API; only the Site owner can review the database table. No room identifiers are saved in feedback.

## Расширенное дело «Пропавшая звезда» (V15)

Новые комнаты, созданные через интерфейс, используют версию 2 этой истории: 8 глав, 40 личных задач на каждого из 2–15 игроков, 13 механик, разделение улик между соседними ролями и отдельный общий замок каждой главы. Старая версия комнаты по-прежнему проходит 5 общих раундов. Личные шаги проверяются сервером и восстанавливаются после обновления страницы.

Локальные проверки: `npm run build && npm test && npm run test:long`. Проверочные изображения с вымышленными данными доступны только на локальном `npm run dev`, с параметрами `?qaFixture=ticket&previewWidth=390`, `?qaFixture=lever&previewWidth=375`, `?qaFixture=team&previewWidth=390`. В production их нет.

## Расширение всех расследований (V16)

Новые комнаты всех четырёх дел используют правило версии 2: 8 глав × 5 личных загадок на игрока, 8 командных замков, 13 типов механик, сохранение персонального прогресса. В новых историях дополнительно предусмотрено пять собственных сюжетных коллективных дедукций на основе разделённых подлинных материалов. Существующие комнаты версии 1 завершают прежние пять раундов, комнаты «Пропавшей звезды» версии 2 продолжают начатый прогресс без изменения ответов. У взрослого дела сохраняются пять секретных находок и необязательный эпилог. Новых миграций не требуется.

Проверки: `npm run build && npm test && npm run test:long` (включает все возможные составы 2–15 игроков для всех четырёх расширенных дел, оригинальные комнаты и секретный эпилог). Локальные безопасные макеты добавлены как `?qaFixture=train&previewWidth=390`, `?qaFixture=manor&previewWidth=375`, `?qaFixture=adult&previewWidth=390`; они не содержат подлинных сюжетных данных и недоступны на production.

Проверка новеллы: `npm run test:novel`. Проверяет достижимость всех 58 сцен и 9 концовок, отсутствие циклов и тупиков, 36 792 последовательности выборов, наличие всех иллюстраций и объём реплик.
