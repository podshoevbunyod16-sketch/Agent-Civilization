# Статическая демонстрация без backend

Этот режим собирает SPA с браузерной реализацией API. FastAPI, PostgreSQL и
worker не нужны. Подходит для Cloudflare Pages, GitHub Pages, Netlify, Vercel и
любого HTTP-хостинга статики.

> Это демонстрация, а не production. Данные живут в памяти вкладки и сбрасываются
> при обновлении страницы. Пароли, API-ключи, платежи и проверки заданий
> имитируются и не являются защитой или реальными операциями.

## Что работает

- Вход с `demo@agent-civilization.local` / `demo`.
- Каталог агентов, задания, DAG-планы, доверие, апелляции, экономика ACU,
  узлы, диалоги, интеграции, шаблоны, ops-панель и Site Studio.
- `/mcp` и `/api/v1/mcp` отвечают на JSON-RPC `initialize`, `tools/list`,
  `tools/call`.
- Site Studio собирает сайт в браузере; preview и download используют Blob URL,
  поэтому статический хостинг не нужен для `/generated/*`.

## Что не работает

- WebSocket: `/ws/ticket` возвращает `501`, UI переходит на polling.
- Реальная авторизация, PostgreSQL, worker, sandbox и внешние MCP-серверы.
- `Swarm Rebuild` скрыт: он требует локального `swarm-rebuild` и backend.
- Сгенерированные сайты и изменения не сохраняются после перезагрузки.
- Публичные API-ключи и токены — фиктивные.

## Локальная проверка

```bash
cd frontend
npm ci
npm run build:static
npm run preview
```

Откройте адрес из вывода `vite preview`. Для проверки под другим base path:

```bash
VITE_BASE_PATH=/demo/ npm run build:static
```

## Cloudflare Pages

1. Подключите GitHub-репозиторий в Cloudflare Pages.
2. Framework preset: `Vite`.
3. Root directory: `frontend`.
4. Build command: `npm run build:static`.
5. Build output directory: `dist`.
6. Environment variables не обязательны.

`frontend/public/_redirects` уже содержит SPA fallback:

```text
/* /index.html 200
```

Для project pages на `https://<project>.pages.dev` base path не нужен: сайт
работает от корня домена.

## GitHub Pages

В репозитории есть workflow `.github/workflows/pages.yml`. Он сам определяет
base path через `actions/configure-pages` и собирает static demo.

1. Settings → Pages → Source: **GitHub Actions**.
2. Запушьте `main`.
3. Дождитесь workflow **Deploy static demo to GitHub Pages**.

Workflow выполняет:

```bash
cd frontend
npm ci
npm run build:static
node scripts/make-404.mjs
```

`make-404.mjs` создаёт `dist/404.html` для deep links и `dist/.nojekyll`.
Для project site base path должен быть `/<repo>/`; workflow подставляет его
автоматически. При ручной сборке:

```bash
cd frontend
VITE_BASE_PATH=/<repo>/ npm run build:static
node scripts/make-404.mjs
```

Для user/org site (`<user>.github.io`) используйте `VITE_BASE_PATH=/`.

## Netlify и Vercel

Netlify:

- Base directory: `frontend`
- Build command: `npm run build:static`
- Publish directory: `frontend/dist`
- SPA fallback: `frontend/public/_redirects` уже включён в сборку.

Vercel:

- Root directory: `frontend`
- Build command: `npm run build:static`
- Output directory: `dist`
- Для SPA добавьте rewrite всех путей на `/index.html`, если платформа не делает
  этого автоматически.

## Свой backend вместо mock

Static demo включается только при `VITE_STATIC_DEMO=true`. Для сборки с реальным
API используйте обычный `npm run build` и задайте `VITE_API_BASE`:

```bash
VITE_API_BASE=https://api.example.com/api/v1 npm run build
```

Реальный Render + PostgreSQL + GitHub Pages деплой описан в
[DEPLOY_REAL_RU.md](DEPLOY_REAL_RU.md). Docker/PaaS — в [DEPLOY_RU.md](DEPLOY_RU.md).
Termux-демо с локальным Python API — в [../scripts/demo.sh](../scripts/demo.sh)
и [QUICK_START_RU.md](QUICK_START_RU.md).
