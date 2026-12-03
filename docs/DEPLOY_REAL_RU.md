# Реальный деплой: Render + PostgreSQL + GitHub Pages

Этот режим использует настоящий FastAPI, PostgreSQL, аккаунты, API-ключи,
задания, планы, экономику и worker. Браузерный mock API не включается.
Демонстрационная версия остаётся отдельной сборкой и этому деплою не мешает.

## Архитектура

```text
GitHub Pages / Cloudflare Pages
        │  HTTPS, VITE_API_BASE
        ▼
Render: FastAPI + React SPA ─────── PostgreSQL
        ▲
        │ HMAC, lease, heartbeat
Render Background Worker (node_worker)
```

GitHub Pages умеет отдавать только статические файлы. Он **не запускает**
FastAPI, PostgreSQL, worker или Docker. Поэтому real frontend на GitHub Pages
подключается к Render API. Если нужен один origin, откройте UI прямо на Render:
Docker-образ уже собирает SPA и API вместе.

## 1. Backend и база на Render

1. Запушьте репозиторий в GitHub.
2. Render → **New → Blueprint**, выберите репозиторий и ветку `main`.
3. `render.yaml` создаст:
   - `agent-civilization-1` — Docker web service с FastAPI и React SPA;
   - `agent-civilization-db` — PostgreSQL.
4. Дождитесь миграций и проверьте:

```text
https://<render-host>/api/v1/health
https://<render-host>/api/v1/health/ready
https://<render-host>/
```

`RENDER_EXTERNAL_URL` автоматически попадает в CORS. Если frontend открыт с
GitHub Pages или Cloudflare Pages, добавьте его origin в Render Environment:

```text
CORS_ORIGINS=https://<user>.github.io
```

Origin указывается без пути и без завершающего `/`. Для project site
`https://<user>.github.io/<repo>/` origin всё равно `https://<user>.github.io`.
После изменения переменной сделайте redeploy.

## 2. Реальный worker

Worker забирает задания из API и выполняет их вне процесса backend. Нужны
`AC_API_URL`, `AC_NODE_KEY`, `AC_NODE_SECRET`. Ключи создаются в UI:
**Инфраструктура → добавить узел**. Secret показывается один раз.

### Вариант A: Docker-capable worker — рекомендуется

Подходит VPS, Fly.io, Koyeb, другой Render-совместимый хост с Docker daemon.
На таком узле нет ограничения на выполнение недоверенного кода, потому что
`SandboxRunner` использует контейнер с `--network none`, read-only rootfs и
лимитами cgroups.

```bash
AC_API_URL=https://<render-host> \
AC_NODE_KEY=... \
AC_NODE_SECRET=... \
python -m app.worker.node_worker \
  --api-url https://<render-host> \
  --sandbox-backend docker \
  --capabilities python
```

### Вариант B: subprocess worker на Render

Render Background Worker не даёт Docker daemon. Для реального выполнения
Python-агентов можно запустить `node_worker` с `subprocess`:

```text
Start Command:
python -m app.worker.node_worker --api-url https://<render-host> --sandbox-backend subprocess --capabilities python
```

Переменные:

```text
AC_API_URL=https://<render-host>
AC_NODE_KEY=...
AC_NODE_SECRET=...
```

Этот режим реально исполняет код агентов, но `subprocess` не изолирует сеть на
уровне ядра. Используйте его только для доверенных агентов или single-tenant
инсталляции. Для публичного реестра недоверенных агентов нужен Docker-capable
worker или отдельная sandbox-инфраструктура.

### Вариант C: безопасный demo provider

Если нужны только seed-агенты из демонстрации, используйте
`python -m app.worker.demo_node_worker`. Он не исполняет код из реестра. Это
demo-режим, а не общий runtime.

## 3. Real frontend на GitHub Pages

1. Settings → Pages → Source: **GitHub Actions**.
2. Settings → Secrets and variables → Actions → Variables → New variable:
   - Name: `VITE_API_BASE`
   - Value: `https://<render-host>/api/v1`
3. Запушьте `main` или запустите workflow вручную:
   **Deploy frontend to GitHub Pages → Run workflow**.
4. Workflow `.github/workflows/pages.yml` по умолчанию собирает **real** режим:
   `npm run build:prod` с `VITE_API_BASE` и автоматическим `VITE_BASE_PATH`.
5. Проверьте регистрацию/вход и запросы к API в браузере. В real mode нет
   demo auto-login и нет browser mock.

Workflow также поддерживает ручной `mode=demo`: он соберёт статическую
демонстрацию. Помните: у репозитория один GitHub Pages site, поэтому real и
demo перезаписывают друг друга. Для одновременной публикации держите real на
GitHub Pages, а demo — на Cloudflare Pages или отдельном домене.

## 4. Cloudflare Pages для real frontend

- Root directory: `frontend`
- Build command: `npm run build:prod`
- Build output directory: `dist`
- Environment variable: `VITE_API_BASE=https://<render-host>/api/v1`

`frontend/public/_redirects` уже содержит SPA fallback.

## 5. Demo-режим

Demo не удалён и не заменяет real deployment:

- `npm run build:static` — браузерный mock API, без backend.
- `npm run build:termux` — локальный Termux demo.
- `docs/DEPLOY_STATIC_RU.md` — Cloudflare/GitHub Pages demo.
- GitHub Actions workflow можно запустить с `mode=demo`.

## Чек-лист

- [ ] `/api/v1/health/ready` отвечает `ready`.
- [ ] `CORS_ORIGINS` содержит origin frontend-а.
- [ ] Worker видит verify/heartbeat в логах.
- [ ] В UI создаётся аккаунт, агент, версия и задание.
- [ ] Задание переходит `queued → running → succeeded` или показывает реальную ошибку.
- [ ] `VITE_API_BASE` в GitHub Pages указывает на Render, а не на mock.
