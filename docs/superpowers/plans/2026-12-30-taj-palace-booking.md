# Taj Palace Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** Трёхъязычный сайт бронирования с админкой и письмами для `tajpalacehotel.tj`.

**Architecture:** Next.js (App Router, server actions). Вся логика — в `src/lib`, страницы только вызывают её. SQL без ORM через общий интерфейс `Db` (pg или PGlite).

**Tech Stack:** Next.js, React, TypeScript, pg, @electric-sql/pglite, nodemailer, Resend HTTP API (через `fetch`), vitest, Caddy.

**Spec:** `docs/superpowers/specs/2026-12-30-taj-palace-booking-design.md`

## Global Constraints
- Языки `ru` (по умолчанию), `en`, `tg`. Бренд «Taj Palace Hotel & Spa».
- Канонический адрес `https://tajpalacehotel.tj`; администратор `tajpalace2026@gmail.com`.
- Даты — строки `YYYY-MM-DD`; «сегодня» считается по `Asia/Dushanbe`.
- Секреты только в env. Коммиты не делаются, пока пользователь не попросит.

## Review Focus
1. Текст гостя с HTML или переводом строки → в письме экранирован, в теме без переносов (Task 3).
2. Два гостя берут последний номер одновременно → проходит только один (Task 2).
3. Провайдер писем недоступен → бронь сохранена, ошибка в журнале, админу тревога без зацикливания (Task 3).
4. Боты шлют форму пачками → ограничение по IP и скрытое поле-ловушка (Task 4).
5. Изменение отменённой или прошедшей брони → отказ (Task 2).

### Task 1: Каркас, окружения, домен
**Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.gitignore`, `.env.example`, `.env.development`, `.env.production`, `src/lib/config.ts`, `tests/config.test.ts`
**Produces:** `siteUrl(path?: string): string`; редиректы `www` → apex и `/` → `/ru`; HSTS в production.
- [ ] Тест: `siteUrl('/ru')` при `NEXT_PUBLIC_SITE_URL=https://tajpalacehotel.tj/` даёт `https://tajpalacehotel.tj/ru`; без переменной — `http://localhost:3000/ru`. Увидеть FAIL.
- [ ] Реализовать; `npx vitest run` → PASS.

### Task 2: База и брони
**Files:** `src/lib/{db,rooms,i18n,bookings}.ts`, `tests/bookings.test.ts`
**Produces:**
- `getDb(): Promise<Db>`, `createMemoryDb(): Promise<Db>`; `Db.query<T>(sql, params?)`, `Db.transaction(fn)`
- `type Lang = 'ru'|'en'|'tg'`, `isLang(v): v is Lang`
- `parseBooking(raw: Record<string,string>, today: string): {ok:true,value:BookingInput}|{ok:false,error:BookingError}`
- `createBooking(db, input, today): {ok:true,booking,token}|{ok:false,error}`; `getBooking(db, token): Booking|null`
- `updateBooking(db, token, input, today)`, `cancelBooking(db, token, today)`, `listBookings(db)`
- `BookingError = 'required'|'email'|'dates'|'guests'|'room'|'soldout'|'closed'|'notfound'`
- [ ] Тесты: неверные даты/гости/email; создание и чтение по токену; при количестве N бронь N+1 на пересекающиеся даты → `soldout`, на стык дат (выезд = заезд) → ok; `Promise.all` на последний номер → ровно один ok; изменение своей брони не считает саму себя; отменённая/прошедшая → `closed`.
- [ ] FAIL → реализовать (токен 32 байта, в базе sha256; блокировка `pg_advisory_xact_lock` по типу номера) → PASS.

### Task 3: Письма
**Files:** `src/lib/email/{settings,templates,send,notify}.ts`, `tests/email.test.ts`
**Produces:**
- `EmailSettings {provider:'auto'|'resend'|'smtp'; adminEmail; fromEmail; fromName; replyTo; defaultLang; smtpHost; smtpPort; smtpUser; notifyNew; notifyChanged; notifyCancelled; notifyAlerts}`
- `getEmailSettings(db)`, `saveEmailSettings(db, raw): {ok:boolean, error?}`
- `renderEmail(kind, lang, data): {subject,html,text}`
- `sendEmail(db, msg, transport?): Promise<boolean>` — пишет в `email_log`
- `notifyBooking(db, event:'new'|'changed'|'cancelled', booking, token?, transport?)`, `sendSystemAlert(db, title, detail, transport?)`
- [ ] Тесты: все сочетания kind×lang дают непустую тему и текст; `<script>` экранирован; в теме нет `\n`; без ключей письмо пишется в журнал со статусом `logged`; при падающем транспорте `notifyBooking` не бросает, в журнале `failed` и одна попытка тревоги; выключенный флажок не шлёт админу; настройки из базы сильнее env.
- [ ] FAIL → реализовать → PASS.

### Task 4: Публичные страницы
**Files:** `src/lib/rate-limit.ts`, `src/app/[lang]/{layout,page}.tsx`, `src/app/[lang]/booking/[token]/page.tsx`, `src/app/{actions.ts,booking-form.tsx,globals.css,robots.ts,sitemap.ts}`, `src/instrumentation.ts`, `tests/rate-limit.test.ts`
**Produces:** `rateLimit(key, limit, windowMs, now?): boolean`; canonical + hreflang на `/ru`, `/en`, `/tg`; страница брони `noindex`.
- [ ] Тест лимита (6-я попытка из 5 → false, после окна → true): FAIL → PASS.
- [ ] Страницы и действия; поле-ловушка `website`.

### Task 5: Админ-панель
**Files:** `src/lib/auth.ts`, `src/app/admin/{layout,page,actions}.ts(x)`, `src/app/admin/login/page.tsx`, `src/app/admin/settings/page.tsx`, `tests/auth.test.ts`
**Produces:** `createSession(secret, now)`, `verifySession(token, secret, now)`, `passwordMatches(given, expected)`; cookie HttpOnly, SameSite=Strict, Secure в production.
- [ ] Тесты: верная подпись принимается; подделанная, просроченная, пустой секрет — нет; пустой `ADMIN_PASSWORD` не пускает никого. FAIL → PASS.
- [ ] Каждая страница и каждое действие проверяют сессию.

### Task 6: Выкладка и документация
**Files:** `deploy/Caddyfile`, `docs/DNS.md`, `README.md`
- [ ] Записи A/CNAME, SPF, DKIM, DMARC, порядок проверки доставки, переменные, запуск.

### Task 7: Проверка
- [ ] `npx vitest run`, `npx tsc --noEmit`, `npm run build` — без ошибок.
- [ ] В браузере: бронь на трёх языках → изменение → отмена → вход в админку → настройки → тестовое письмо; мобильная ширина.
- [ ] `curl -H "Host: www.tajpalacehotel.tj"` → 308 на apex.
