# syntax=docker/dockerfile:1
FROM node:22-alpine AS frontend-build
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim AS app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    FRONTEND_DIST_DIR=/app/frontend_dist \
    PORT=8000

WORKDIR /app/backend

# Системные зависимости минимальны: asyncpg/psycopg имеют wheels
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/pyproject.toml ./
COPY backend/app ./app
RUN pip install --upgrade pip setuptools && pip install .

COPY backend/alembic.ini ./
COPY backend/alembic ./alembic
COPY backend/start.sh ./start.sh
COPY --from=frontend-build /web/dist /app/frontend_dist

# Непривилегированный пользователь
RUN useradd --create-home --uid 10001 appuser \
    && chmod +x /app/backend/start.sh \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD curl -fsS "http://127.0.0.1:${PORT:-8000}/api/v1/health" || exit 1

CMD ["sh", "start.sh"]
