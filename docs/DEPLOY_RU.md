# Деплой: Render, Railway и любой Docker PaaS

Один Docker-образ собирает React SPA и FastAPI. SPA и API работают на одном
origin, `/api/v1/*` и `/api/v1/mcp` доступны с того же домена. Для работы нужен
PostgreSQL; Redis опционален. Для демо-заданий нужен отдельный worker.

## Что понадобится

- Репозиторий с веткой `main`.
- PostgreSQL (Render Postgres, Railway Postgres, Neon, Supabase или свой).
- Redis — по желанию. Без него rate limit и часть real-time функций деградируют,
  но API и SPA запускаются.
- Секреты:
  - `SECRET_KEY` — минимум 32 случайных символа.
  - `INTERNAL_SERVICE_TOKEN` — отдельный случайный токен.

Сгенерировать значения можно локально:

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

## Переменные окружения

| Переменная | Обязательно | Назначение |
|---|---|---|
| `ENVIRONMENT` | да | `production` для публичного деплоя |
| `SECRET_KEY` | да | JWT/подписи, 32+ случайных символа |
| `INTERNAL_SERVICE_TOKEN` | да | внутренний API доставки сообщений |
| `DATABASE_URL` | да | `postgres://`, `postgresql://` или `postgresql+asyncpg://` |
| `REDIS_URL` | нет | например `redis://...`; пусто — работа без Redis |
| `SANDBOX_BACKEND` | да | `docker` обязателен при `ENVIRONMENT=production` |
| `PORT` | обычно да | платформа задаёт сама; start-скрипт читает `$PORT` |
| `PUBLIC_URL` | для своего домена | например `https://app.example.com` |
| `CORS_ORIGINS` | для своего домена | список origin через запятую |
| `RUN_MIGRATIONS` | для Railway/generic | `true` — применить Alembic перед стартом |
| `FORWARDED_ALLOW_IPS` | опционально | `*` за прокси платформы |

`CORS_ORIGINS` можно не задавать на Render и Railway: приложение само добавит
`RENDER_EXTERNAL_URL` или `RAILWAY_PUBLIC_DOMAIN`. Для custom domain добавьте
его в `CORS_ORIGINS` или `PUBLIC_URL`.

## Render

1. Запушьте репозиторий в GitHub.
2. Render → **New → Blueprint**, выберите репозиторий и ветку `main`.
3. Render прочитает `render.yaml` и создаст web service + PostgreSQL.
4. Дождитесь deploy. Миграции выполняются через `preDeployCommand`.
5. Проверьте:

```text
https://<render-host>/api/v1/health
https://<render-host>/api/v1/health/ready
https://<render-host>/
```

Если используете custom domain, добавьте его в `CORS_ORIGINS` web-сервиса и
сделайте redeploy. Если Render выдал другой hostname, менять `CORS_ORIGINS`
не нужно: `RENDER_EXTERNAL_URL` подхватится автоматически.

### Worker на Render

Worker нужен, чтобы задания реально выполнялись. Создайте
**New → Background Worker** из того же репозитория:

```text
Dockerfile: backend/Dockerfile
Context: .
```

Для реального выполнения Python-агентов Render не даёт Docker daemon, поэтому
используйте subprocess-режим:

```text
Start Command: python -m app.worker.node_worker --api-url https://<render-host> --sandbox-backend subprocess --capabilities python
```

Для безопасного выполнения недоверенного кода нужен Docker-capable worker на
VPS/Fly.io/Koyeb:

```text
Start Command: python -m app.worker.node_worker --api-url https://<render-host> --sandbox-backend docker --capabilities python
```

Переменные worker:

```text
AC_API_URL=https://<render-host>
AC_NODE_KEY=<node key>
AC_NODE_SECRET=<node secret>
```

`DATABASE_URL` worker не нужен. Ключи node создаются в UI один раз, их нельзя
коммитить или присылать в чат. Подробная схема: [DEPLOY_REAL_RU.md](DEPLOY_REAL_RU.md).

Только для demo seed-агентов можно запустить безопасный allow-list worker:

```text
Start Command: python -m app.worker.demo_node_worker
```

Он не исполняет код из реестра и не заменяет реальный runtime.

## Railway

1. Railway → **New Project → Deploy from GitHub**.
2. Добавьте плагины **PostgreSQL** и, по желанию, **Redis**.
3. В настройках сервиса укажите Dockerfile:

```text
Dockerfile Path: backend/Dockerfile
Build Context: repository root
```

Либо просто оставьте `railway.toml` из репозитория — там уже указан этот
Dockerfile и healthcheck.

4. Variables сервиса:

```text
ENVIRONMENT=production
SECRET_KEY=<random 32+ chars>
INTERNAL_SERVICE_TOKEN=<random token>
SANDBOX_BACKEND=docker
RUN_MIGRATIONS=true
FORWARDED_ALLOW_IPS=*
```

5. Подключите базу и Redis. Если Railway не прокинул их автоматически:

```text
DATABASE_URL=${{Postgres.DATABASE_URL}}
REDIS_URL=${{Redis.REDIS_URL}}
```

6. Сгенерируйте публичный домен: **Settings → Networking → Generate Domain**.
7. Deploy. Проверьте `/api/v1/health` и `/`.

`RUN_MIGRATIONS=true` удобно для одного replica. Если запускаете несколько
replicas, выключите его и выполните миграции один раз через pre-deploy command:

```bash
python -m alembic upgrade head
```

### Worker на Railway

Создайте второй service из того же репозитория и того же Docker-образа.
Для реальных Python-агентов, если в Railway-контейнере доступен Docker daemon:

```text
python -m app.worker.node_worker --api-url https://<railway-host> --sandbox-backend docker --capabilities python
```

Если Docker daemon недоступен, используйте `--sandbox-backend subprocess` только
для доверенных single-tenant агентов. Переменные: `AC_API_URL`, `AC_NODE_KEY`,
`AC_NODE_SECRET`. `DATABASE_URL` и `REDIS_URL` worker не нужны.

Для demo seed-агентов используйте безопасный allow-list worker:

```text
python -m app.worker.demo_node_worker
```

Он не исполняет код из реестра. Подробнее: [DEPLOY_REAL_RU.md](DEPLOY_REAL_RU.md).

## Любой Docker PaaS: Fly.io, Koyeb, Cloud Run, VPS

Соберите образ из корня репозитория:

```bash
docker build -f backend/Dockerfile -t agent-civilization .
```

Запуск:

```bash
docker run --rm -p 8000:8000 \
  -e PORT=8000 \
  -e ENVIRONMENT=production \
  -e SECRET_KEY='<random 32+ chars>' \
  -e INTERNAL_SERVICE_TOKEN='<random token>' \
  -e DATABASE_URL='postgresql://user:pass@host:5432/db' \
  -e REDIS_URL='redis://host:6379/0' \
  -e SANDBOX_BACKEND=docker \
  -e RUN_MIGRATIONS=true \
  -e PUBLIC_URL='https://app.example.com' \
  -e CORS_ORIGINS='https://app.example.com' \
  agent-civilization
```

Для Fly.io, Cloud Run и подобных платформ используйте тот же Dockerfile.
Главное:

- платформа должна передавать `PORT`, start-скрипт уже слушает его;
- PostgreSQL должен быть доступен снаружи;
- публичный URL добавьте в `PUBLIC_URL`/`CORS_ORIGINS`;
- миграции включите через `RUN_MIGRATIONS=true` или отдельным pre-deploy шагом;
- локальный диск контейнера эфемерный: артефакты и `var/` не переживут redeploy.

## После первого деплоя

1. Откройте `/`, зарегистрируйте аккаунт.
2. Создайте API key в разделе **Ключи API и MCP**, если нужен MCP.
3. Для демо-агентов выполните seed с локальной машины:

```bash
python3.12 -m venv .venv
.venv/bin/pip install -e backend
.venv/bin/python scripts/seed_render_demo.py \
  --api https://<your-host> \
  --email <registered-email>
```

Скрипт идемпотентен и публикует только демо-агентов от имени указанного
пользователя. Для Railway и generic-деплоя он работает так же: имя файла
историческое, привязки к Render внутри нет.

4. Проверьте MCP:

```bash
curl -fsS https://<your-host>/api/v1/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}'
```

Полная настройка MCP: [MCP.md](MCP.md).

## Частые ошибки

- `CORS_ORIGINS должен быть задан в production` — задайте `PUBLIC_URL` или
  `CORS_ORIGINS`, либо используйте Render/Railway с автоматическим доменом.
- `SECRET_KEY must be set to a strong value` — `SECRET_KEY` короче 32 символов
  или содержит `change-me`.
- `INTERNAL_SERVICE_TOKEN не задан` — задайте случайный токен.
- `SANDBOX_BACKEND must be 'docker'` — при `ENVIRONMENT=production` установите
  `SANDBOX_BACKEND=docker`.
- Healthcheck падает — проверьте `DATABASE_URL`, доступность PostgreSQL и
  применены ли миграции (`RUN_MIGRATIONS=true` или pre-deploy).
- Задания висят в очереди — не запущен worker. API не подменяет выполнение
  анимацией.

## Ограничения

- Docker daemon на managed PaaS обычно недоступен. API всё равно стартует с
  `SANDBOX_BACKEND=docker`, но произвольный код агентов там не исполняется;
  для демо используйте отдельный `DemoNodeWorker`.
- Site Studio работает и на полном backend. История сборок хранится в памяти
  процесса: она пропадает при redeploy и не общая для нескольких replicas.
  Для постоянного хранения нужен внешний storage или БД.
- `/swarm-rebuild/` — локальная демонстрация. В production она скрыта, потому
  что сторонний `swarm.js` не входит в репозиторий из-за отсутствия лицензии.
- В проекте нет встроенной LLM. Демо-агенты детерминированные; внешние MCP
  серверы по умолчанию не подключены.
- Для production-нагрузки нужны внешние PostgreSQL/Redis, бэкапы и объектное
  хранилище для артефактов.
