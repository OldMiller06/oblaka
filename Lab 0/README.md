# Облачные заметки · лабораторная 0

Через форму можно сохранить заметку и увидеть её после перезагрузки страницы. Браузер отправляет JSON на `POST /api/notes` и загружает список через `GET /api/notes`. Express отдаёт страницу и выполняет параметризованные запросы к таблице `notes` в отдельном сервисе PostgreSQL.

![Сохранённая заметка в браузере](cloud-notes.png)

## Локальный запуск

Понадобятся Node.js 22 или новее, npm и запущенный PostgreSQL. Команды ниже выполняются в PowerShell из каталога с `package.json`. Утилита `psql` должна быть в PATH.

1. При первой установке откройте `psql -h localhost -U postgres -d postgres` и выполните команды ниже. Задайте пароль роли при запросе.

   ```sql
   CREATE ROLE cloudnotes LOGIN;
   \password cloudnotes
   CREATE DATABASE cloudnotes OWNER cloudnotes;
   \q
   ```

2. Создайте таблицу и установите зависимости.

   ```powershell
   psql -h localhost -U cloudnotes -d cloudnotes -v ON_ERROR_STOP=1 -f db/init.sql
   npm ci
   ```

3. Введите пароль роли и запустите приложение.

   ```powershell
   $env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Пароль cloudnotes' -AsSecureString)).Password
   $env:HOST = '127.0.0.1'
   npm start
   ```

4. Откройте <http://127.0.0.1:3000>, введите текст, нажмите **Сохранить заметку** и обновите страницу. При проверке показанная на скриншоте запись осталась в списке, а SQL-запрос подтвердил её наличие в PostgreSQL.

По умолчанию приложение подключается к базе `cloudnotes` на `localhost:5432` под ролью `cloudnotes`. Для другой установки задайте `DB_HOST`, `DB_PORT`, `DB_NAME` и `DB_USER`. Проверка подключения доступна по адресу `/health`.
