# Домен tajpalacehotel.tj: DNS, SSL и почта

## 0. Перед выкладкой: домен должен принадлежать отелю
На 30.12.2026 публичный DNS отвечает, что `tajpalacehotel.tj` **не существует**.

1. Зарегистрируйте домен у регистратора зоны `.tj` (администратор зоны — https://www.nic.tj).
2. Владельцем укажите отель или его хозяина, а не разработчика.
3. Сохраните доступ к панели DNS.

## 1. Записи для сайта
| Тип | Имя | Значение |
|---|---|---|
| A | `@` | IPv4-адрес сервера |
| AAAA | `@` | IPv6-адрес сервера (только если он есть) |
| CNAME | `www` | `tajpalacehotel.tj` |

## 2. SSL и HTTPS
Используется `deploy/Caddyfile`: Caddy сам выпускает и продлевает сертификаты Let's Encrypt, переводит HTTP на HTTPS и `www` на основной адрес. Откройте на сервере порты 80 и 443.

## 3. Почта (Resend)
1. В Resend: Domains → Add Domain → `tajpalacehotel.tj`.
2. Добавьте в DNS записи, которые покажет Resend. **Значения копируйте из панели Resend.** Обычно они такие:

| Тип | Имя | Назначение | Примерный вид |
|---|---|---|---|
| MX | `send` | возвраты писем | `feedback-smtp.<регион>.amazonses.com`, приоритет 10 |
| TXT | `send` | SPF | `v=spf1 include:amazonses.com ~all` |
| TXT | `resend._domainkey` | DKIM | `p=...` (длинный ключ) |

3. Добавьте DMARC:

| Тип | Имя | Значение |
|---|---|---|
| TXT | `_dmarc` | `v=DMARC1; p=none` |

`p=none` ничего не блокирует. Когда несколько недель письма проходят проверки, замените на `p=quarantine`.
Отчёты DMARC (`rua=`) на адрес Gmail приходить не будут: чужой домен должен разрешить их приём. Если отчёты нужны, заведите ящик на `tajpalacehotel.tj` или сервис отчётов.

4. Дождитесь статуса **Verified** в Resend.
5. В настройках сервера задайте `RESEND_API_KEY` и `EMAIL_FROM`, например `booking@tajpalacehotel.tj`, затем перезапустите сайт.

## 4. Проверка
```powershell
Resolve-DnsName tajpalacehotel.tj -Type A
```
```powershell
Resolve-DnsName resend._domainkey.tajpalacehotel.tj -Type TXT
```
```powershell
Resolve-DnsName _dmarc.tajpalacehotel.tj -Type TXT
```
Затем сделайте пробную бронь на свой адрес и потом отмените её. В Gmail откройте письмо → ⋮ → «Показать оригинал»: SPF, DKIM и DMARC должны быть **PASS**.

## Пока домен не подтверждён: Gmail SMTP
1. В аккаунте Google отеля включите двухэтапную аутентификацию.
2. Создайте «пароль приложения» (Безопасность → Пароли приложений).
3. На сервере задайте `SMTP_USER` (адрес Gmail) и `SMTP_PASSWORD` (пароль приложения, **не** пароль аккаунта).
4. Перезапустите сайт. Пока не задан `RESEND_API_KEY`, письма идут через Gmail.

Тестовый отправитель Resend (`onboarding@resend.dev`) доставляет письма только на адрес владельца аккаунта Resend, гости их не получат.
