# Лабораторная 3. Доставка Cloud Notes

Оба пайплайна работают в GitHub Actions. Публикация идёт в GitHub Container Registry (GHCR). Деплой выполняется в Docker Desktop на локальном Windows runner с меткой `cloudnotes-local`. У стенда свой проект Compose, порт 18081 и том PostgreSQL. [Конфигурация деплоя](compose.yml)

| Этап | Учебный плохой пайплайн | Основной пайплайн |
|---|---|---|
| Запуск и проверка | Ручной запуск, сразу сборка | Изменение кода запускает npm ci, проверку синтаксиса и тесты |
| Кеш | Сборка с --no-cache каждый раз | npm использует локальный кеш runner, Docker переиспользует слои зависимостей |
| Версии | Плавающий тег checkout@v4 и тег образа latest | Checkout закреплён по SHA, базовый образ и Trivy по digest, образ приложения по коммиту |
| Безопасность | Нет сканирования | Trivy проверяет ОС и библиотеки, выводит HIGH/CRITICAL, завершает шаг ошибкой при CRITICAL |
| Доставка | Только локальная сборка | Для main после проверок следуют push в GHCR, запуск того же тега через Compose и два запроса curl |

[Плохой workflow](../.github/workflows/lab3-bad.yml) · [Основной workflow](../.github/workflows/lab3.yml) · [Зелёный запуск плохого пайплайна](https://github.com/OldMiller06/devops-lab0-cloud-notes/actions/runs/49945194773)

## Проверка тестового барьера

Коммит `921e105` добавил заведомо неверное утверждение. Из трёх тестов упал один. GitHub пропустил сборку, скан и доставку. В следующем коммите тест восстановлен. Ветка lab3-demo запускает проверки, публикация разрешена только из main. [Прогон с упавшим тестом](https://github.com/OldMiller06/devops-lab0-cloud-notes/actions/runs/49877139864)

![Шаги GitHub Actions и выдержка из журнала теста](evidence/test-failure.png)

## Повторный запуск

Для локального runner нужны Node.js, npm, Git, PowerShell 7, curl.exe и работающий Docker с Linux-контейнерами. Runner регистрируется в этом приватном репозитории с дополнительной меткой cloudnotes-local. При запущенном runner отправка изменений в main или ручной запуск Cloud Notes delivery из main запускает доставку. GitHub выдаёт заданию краткоживущий GITHUB_TOKEN с правом packages: write. Пароль отдельной учебной базы создаётся при первом деплое и хранится в локальном каталоге CloudNotesLab3 профиля пользователя. Повторный деплой сохраняет этот файл и том данных.

Проверить стенд с самого компьютера можно командой `curl.exe -i http://127.0.0.1:18081/health`. Этот endpoint выполняет SELECT 1 в PostgreSQL. Второй запрос к /api/notes дополнительно проверяет доступ к таблице приложения.

[История про Васю из задания](https://habr.com/ru/articles/689234/)

## Сканирование образа и результат деплоя

| Образ приложения | HIGH | CRITICAL | Результат |
|---|---:|---:|---|
| 9c09e8c · полная база Node 22.12.0 (Debian) | 3140 | 235 | Trivy вернул 1, следующие шаги пропущены |
| aa25505 · Node 22.24.0 на Alpine 3.25 | 0 | 0 | Публикация, деплой и curl выполнены |

Числа обозначают записи об уязвимых пакетах в двух конкретных образах на момент скана. В исправленном Dockerfile обновлена и закреплена по digest база Node.js, из рабочего слоя удалены npm и Corepack. Оба прогона использовали один образ Trivy 0.77.0, один кеш базы уязвимостей и одинаковый порог CRITICAL. В сканере не включено игнорирование уязвимостей без исправления.

[Красный прогон Trivy](https://github.com/OldMiller06/devops-lab0-cloud-notes/actions/runs/49945080247) · [Зелёный прогон с деплоем](https://github.com/OldMiller06/devops-lab0-cloud-notes/actions/runs/49945158000)

![Срабатывание Trivy](evidence/trivy-before.png)
![Публикация, деплой и curl в успешном задании](evidence/green.png)

GHCR принял образ с тегом aa2550570710947c93709415399d532a3b6b5520 и digest sha256:6ae16ff776875c0ff512aaba4e814976466fc7079219be572639dab23daaab88. Compose запустил этот тег на машине runner. GitHub Actions получил два ответа HTTP 200:

```text
GET /health     {"status":"ok","instance":"lab3"}
GET /api/notes  {"instance":"lab3","notes":[]}
```

[Выдержка из журнала успешного задания](evidence/green.txt)

## Перенос в oblaka

В evidence сохранены результаты прогонов исходного репозитория. Ссылки на прогоны ведут в него. В oblaka основной workflow собирает сервис из Lab 0 по [Dockerfile релиза](Dockerfile.release) и использует образ ghcr.io/oldmiller06/oblaka. Workflow oblaka запускается на ubuntu-latest в GitHub Actions. Compose и curl проверяют сервис в изолированной временной среде GitHub; после завершения задания эта среда удаляется. Результаты реального локального деплоя из исходного приватного репозитория сохранены выше.

