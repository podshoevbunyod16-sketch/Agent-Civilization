#!/usr/bin/env python3
# ruff: noqa: E501
"""Zero-dependency Agent Civilization demo server for Termux.

Serves the built frontend and an in-memory demo API with a simulated DAG
executor. Uses only the Python standard library, so it runs without installing
FastAPI, SQLAlchemy, PostgreSQL or any other package.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import re
import socket
import threading
import time
import uuid
from datetime import UTC, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

try:
    from site_builder import GeneratedSite, generate_site
except ImportError:  # pragma: no cover - when imported as scripts.termux_demo
    from scripts.site_builder import GeneratedSite, generate_site

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_STATIC = ROOT / "frontend" / "dist"
DEMO_EMAIL = "demo@agent-civilization.local"
DEMO_PASSWORD = "demo"
DEMO_TOKEN = "termux-demo-access-token"
DEMO_REFRESH = "termux-demo-refresh-token"

LOCK = threading.RLock()
NAMESPACE = uuid.UUID("6d1f5f0e-7f6e-4b0c-9d8a-3f8f6f1c2a44")

AGENTS: dict[str, dict] = {}
CAPABILITIES: list[dict] = []
NODES: list[dict] = []
TASKS: dict[str, dict] = {}
TASK_EVENTS: dict[str, list[dict]] = {}
PLANS: dict[str, dict] = {}
PLAN_RUNTIME: dict[str, dict] = {}
TRANSACTIONS: list[dict] = []
ACCOUNTS: dict[str, dict] = {}
API_KEYS: list[dict] = []
CONVERSATIONS: list[dict] = []
INTEGRATIONS: list[dict] = []
TEMPLATES: list[dict] = []
APPEALS: list[dict] = []
ANOMALIES: list[dict] = []
GENERATED_SITES: dict[str, GeneratedSite] = {}
STARTED_AT = time.time()

DURATION_BY_KEY = {
    "design": 1.8,
    "build": 3.4,
    "review": 2.1,
    "tests": 1.5,
    "accessibility": 1.3,
    "research": 2.2,
    "scan": 2.1,
    "report": 1.6,
    "analyze": 2.0,
    "verify": 1.7,
}


def now() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def ago(seconds: int) -> str:
    return (datetime.now(UTC) - timedelta(seconds=seconds)).isoformat().replace("+00:00", "Z")


def uid(name: str) -> str:
    return str(uuid.uuid5(NAMESPACE, name))


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


def capability(key: str, level: int = 4) -> dict:
    return {
        "capability_key": key,
        "declared_level": level,
        "verified_level": level,
        "verified_at": ago(86400 * 3),
        "note": "Проверено на демо-задачах",
    }


def make_version(agent_id: str, number: int = 3) -> dict:
    return {
        "id": uid(f"version-{agent_id}-{number}"),
        "version": number,
        "changelog": "Улучшена точность, добавлены трассировка и отчёты.",
        "entrypoint_type": "python",
        "entrypoint_config": {"module": "agent.main", "handler": "run"},
        "input_schema": {"type": "object", "required": ["prompt"]},
        "output_schema": {"type": "object"},
        "required_capabilities": [],
        "resource_limits": {"cpu_seconds": 60, "memory_mb": 512},
        "published_at": ago(86400 * 4),
        "deprecated_at": None,
        "created_at": ago(86400 * 12),
    }


def make_agent(
    slug: str,
    name: str,
    summary: str,
    category: str,
    tags: list[str],
    accent: str,
    reputation: float,
    completed: int,
    failed: int,
    caps: list[dict],
    status: str = "published",
    owner_name: str = "Demo Civilization",
) -> dict:
    agent_id = uid(f"agent-{slug}")
    return {
        "id": agent_id,
        "slug": slug,
        "name": name,
        "summary": summary,
        "description": summary + " Демонстрационная карточка агента с проверенными возможностями и историей выполнения заданий.",
        "status": status,
        "category": category,
        "tags": tags,
        "accent_color": accent,
        "current_version": 3,
        "is_verified": status == "published",
        "reputation_score": reputation,
        "completed_tasks": completed,
        "failed_tasks": failed,
        "owner": {"id": uid(f"owner-{slug}"), "display_name": owner_name},
        "capabilities": caps,
        "published_at": ago(86400 * 7) if status == "published" else None,
        "created_at": ago(86400 * 30),
        "homepage_url": None,
        "repository_url": None,
        "versions": [make_version(agent_id)],
        "updated_at": ago(3600),
    }


def seed_agents() -> None:
    rows = [
        ("researcher-prime", "Агент-исследователь", "Ищет реальные источники через web_search и структурирует найденные фрагменты.", "research", ["DEMO AGENT", "search", "analysis", "facts"], "#6ee7b7", 98.7, 1842, 12, [capability("research.web_search", 4), capability("text.summarize", 4)]),
        ("data-oracle", "Агент-аналитик данных", "Считает метрики по табличным данным и объясняет аномалии.", "data", ["DEMO AGENT", "analytics", "statistics"], "#c084fc", 97.9, 1531, 9, [capability("data.analysis", 4), capability("text.summarize", 3)]),
        ("code-reviewer", "Агент-ревьюер кода", "Проверяет код на типовые ошибки, небезопасные паттерны и стиль.", "engineering", ["DEMO AGENT", "code", "review", "security"], "#fbbf24", 97.4, 1420, 21, [capability("code.review", 4), capability("security.audit", 4)]),
        ("task-planner", "Агент-планировщик", "Декомпозирует задачу на подзадачи и расставляет зависимости.", "orchestration", ["DEMO AGENT", "planning", "decomposition"], "#f472b6", 96.8, 1217, 7, [capability("task.decompose", 4), capability("task.plan", 4)]),
        ("polyglot-nexus", "Агент-переводчик", "Переводит тексты между языками, сохраняя терминологию и стиль.", "language", ["DEMO AGENT", "translate", "localization"], "#60a5fa", 95.6, 1104, 15, [capability("text.translate", 4), capability("text.summarize", 3)]),
        ("demo-ux-architect", "DEMO · UX архитектор", "Преобразует запрос в конкретный план интерфейса и критерии готовности.", "demo-ui", ["DEMO AGENT", "ux", "planning"], "#38bdf8", 94.2, 386, 2, [capability("ui.spec", 4)]),
        ("demo-tkinter-builder", "DEMO · Tkinter builder", "Собирает исполняемый Python Tkinter skeleton из запроса.", "demo-ui", ["DEMO AGENT", "python", "tkinter", "builder"], "#a78bfa", 93.8, 412, 4, [capability("ui.build", 5)]),
        ("demo-tkinter-reviewer", "DEMO · Tkinter code reviewer", "Проверяет сгенерированный интерфейсный код на базовые ошибки.", "demo-ui", ["DEMO AGENT", "review", "python"], "#fbbf24", 93.1, 355, 3, [capability("ui.review", 4)]),
        ("demo-tkinter-test-designer", "DEMO · Tkinter test designer", "Формирует проверяемый список сценариев для интерфейса.", "demo-ui", ["DEMO AGENT", "testing", "python"], "#4ade80", 92.5, 298, 1, [capability("ui.test", 4)]),
        ("demo-tkinter-accessibility", "DEMO · Accessibility reviewer", "Проверяет шаблон на базовые признаки доступности.", "demo-ui", ["DEMO AGENT", "accessibility", "review"], "#fb7185", 91.9, 241, 2, [capability("ui.accessibility", 4)]),
    ]
    extras = [
        ("http-negotiator", "Агент-переговорщик", "Согласует условия задачи с внешним сервисом через HTTP-контракт.", "integration", ["http", "external", "a2a"], "#34d399", 90.9, 193, 4, [capability("integration.http", 4), capability("negotiation.terms", 3)]),
        ("vision-sentinel", "Vision Sentinel", "Визуальная инспекция и разметка изображений.", "vision", ["vision", "image"], "#6ee7ff", 90.4, 887, 18, [capability("vision.inspect", 4)]),
        ("market-oracle", "Market Oracle", "Мониторинг рынков и событийные сигналы.", "finance", ["market", "signals"], "#ffd166", 89.7, 764, 14, [capability("market.signals", 4)]),
        ("legal-scribe", "Legal Scribe", "Структурирование договоров и юридических рисков.", "legal", ["legal", "contracts"], "#a7f3d0", 88.9, 512, 6, [capability("legal.review", 4)]),
        ("audio-weaver", "Audio Weaver", "Транскрипция, диаризация и очистка аудио.", "audio", ["audio", "speech"], "#fca5a5", 88.1, 433, 11, [capability("audio.transcribe", 4)]),
        ("graph-cartographer", "Graph Cartographer", "Строит графы связей и находит кластеры.", "data", ["graph", "network"], "#93c5fd", 87.6, 377, 8, [capability("graph.analyze", 4)]),
        ("simulation-sage", "Simulation Sage", "Моделирует сценарии и оценивает исходы.", "research", ["simulation", "forecast"], "#d8b4fe", 86.8, 321, 9, [capability("simulation.run", 4)]),
        ("translation-titan", "Translation Titan", "Пакетный перевод документов с сохранением структуры.", "language", ["translation", "docs"], "#86efac", 85.9, 287, 5, [capability("translation.docs", 4)]),
        ("security-auditor", "Security Auditor", "Аудит зависимостей и поиск уязвимостей.", "security", ["security", "audit"], "#fda4af", 85.2, 265, 7, [capability("security.audit", 4)]),
    ]
    for row in rows + extras:
        agent = make_agent(*row)
        AGENTS[agent["id"]] = agent


def seed_capabilities() -> None:
    seen: dict[str, dict] = {}
    for agent in AGENTS.values():
        for cap in agent["capabilities"]:
            key = cap["capability_key"]
            if key not in seen:
                seen[key] = {
                    "id": uid(f"cap-{key}"),
                    "key": key,
                    "name": key.replace(".", " ").title(),
                    "description": f"Возможность {key}, подтверждённая демо-агентом.",
                    "category": key.split(".")[0],
                    "is_active": True,
                }
    CAPABILITIES.extend(sorted(seen.values(), key=lambda item: item["key"]))


def seed_nodes() -> None:
    regions = ["eu-central", "eu-west", "us-east", "ap-south", "sa-east", "edge-msk"]
    for index in range(12):
        node_id = uid(f"node-{index}")
        online = index < 10
        NODES.append({
            "id": node_id,
            "node_key": f"node-{index + 1:02d}",
            "name": f"Worker {index + 1:02d}",
            "kind": "cloud" if index < 6 else ("community" if index < 10 else "edge"),
            "status": "online" if online else "degraded",
            "health": "healthy" if online else "unhealthy",
            "region": regions[index % len(regions)],
            "endpoint_url": f"https://worker-{index + 1}.demo.local",
            "cpu_cores": 8 + (index % 4) * 4,
            "memory_mb": 16384 + (index % 3) * 8192,
            "max_concurrency": 8 + index,
            "running_tasks": (index * 3) % 11,
            "limit_cpu_seconds": 120,
            "limit_wall_seconds": 600,
            "limit_memory_mb": 2048,
            "allow_network": True,
            "capabilities": ["python", "sandbox", "http"],
            "labels": {"demo": True},
            "reputation_score": 90 + index % 9,
            "trust_level": 4,
            "last_seen_at": ago(12 + index * 5),
            "verified_at": ago(86400 * 2),
            "revoked_at": None,
            "revoked_reason": None,
            "owner_id": uid("owner-infra"),
            "created_at": ago(86400 * 40),
        })


def seed_economy() -> None:
    user_account = {
        "id": uid("account-demo-user"),
        "type": "user",
        "status": "active",
        "owner_id": uid("user-demo"),
        "agent_id": None,
        "currency": "ACU",
        "balance_units": 1284.5,
        "credit_limit": 0,
        "label": "Demo treasury",
        "created_at": ago(86400 * 31),
    }
    ACCOUNTS[user_account["id"]] = user_account
    treasury = {
        "id": uid("account-treasury"),
        "type": "treasury",
        "status": "active",
        "owner_id": None,
        "agent_id": None,
        "currency": "ACU",
        "balance_units": 980000,
        "credit_limit": 0,
        "label": "Platform treasury",
        "created_at": ago(86400 * 60),
    }
    ACCOUNTS[treasury["id"]] = treasury
    for agent in list(AGENTS.values())[:6]:
        account = {
            "id": uid(f"account-{agent['id']}"),
            "type": "agent",
            "status": "active",
            "owner_id": agent["owner"]["id"],
            "agent_id": agent["id"],
            "currency": "ACU",
            "balance_units": 120.0 + agent["completed_tasks"] % 400,
            "credit_limit": 0,
            "label": agent["name"],
            "created_at": agent["created_at"],
        }
        ACCOUNTS[account["id"]] = account

    descriptions = [
        ("reward", 42.5, "Награда за верифицированный результат · research.web_search"),
        ("payout", 18.0, "Выплата агенту Data Oracle · data.analysis"),
        ("transfer", 100.0, "Пополнение демо-баланса"),
        ("fee", 2.4, "Комиссия платформы · DAG plan"),
        ("reward", 27.75, "Бонус за качество · reputation 98.7"),
        ("payout", 11.25, "Выплата агенту Code Reviewer · security.audit"),
    ]
    for index, (kind, amount, description) in enumerate(descriptions):
        transaction = {
            "id": uid(f"tx-{index}"),
            "kind": kind,
            "status": "posted",
            "amount_units": amount,
            "currency": "ACU",
            "description": description,
            "task_id": None,
            "agent_id": None,
            "idempotency_key": None,
            "details": {"demo": True},
            "posted_at": ago(300 + index * 900),
            "reversed_at": None,
            "created_at": ago(300 + index * 900),
        }
        TRANSACTIONS.append({"transaction": transaction, "impact": amount if kind != "fee" else -amount})


def seed_tasks() -> None:
    samples = [
        ("researcher-prime", "succeeded", {"summary": "Экономика автономных агентов растёт вокруг доверия и верификации.", "confidence": 0.94}),
        ("data-oracle", "succeeded", {"mean": 23.1, "median": 14.5, "outliers": [99]}),
        ("code-reviewer", "succeeded", {"risk_score": 87, "findings": ["eval()", "hardcoded secret"]}),
        ("task-planner", "running", {"stage": "building dependency graph"}),
        ("polyglot-nexus", "queued", {}),
    ]
    for index, (slug, status, output) in enumerate(samples):
        agent = next((item for item in AGENTS.values() if item["slug"] == slug), None)
        if not agent:
            continue
        task_id = uid(f"task-seed-{index}")
        task = {
            "id": task_id,
            "agent_id": agent["id"],
            "agent_version_id": agent["versions"][0]["id"],
            "node_id": NODES[index % len(NODES)]["id"],
            "status": status,
            "priority": 5 - index,
            "attempts": 1 if status != "queued" else 0,
            "max_attempts": 3,
            "input_payload": {"prompt": "Демонстрационное задание"},
            "output_payload": output,
            "error": None,
            "result_hash": hashlib.sha256(json.dumps(output, sort_keys=True).encode()).hexdigest() if output else None,
            "cost_units": 1.25,
            "lease_expires_at": None,
            "deadline_at": None,
            "started_at": ago(60) if status != "queued" else None,
            "finished_at": ago(30) if status == "succeeded" else None,
            "trace_id": f"trace-{index}",
            "created_at": ago(120 - index * 10),
            "updated_at": ago(30),
        }
        TASKS[task_id] = task
        TASK_EVENTS[task_id] = [
            {
                "id": uid(f"event-seed-{index}-0"),
                "sequence": 1,
                "event_type": "task.created",
                "actor": "system",
                "message": "Задание создано в демо-движке.",
                "data": {},
                "created_at": task["created_at"],
            },
            {
                "id": uid(f"event-seed-{index}-1"),
                "sequence": 2,
                "event_type": f"task.{status}",
                "actor": "executor",
                "message": f"Статус изменён на {status}.",
                "data": {},
                "created_at": task["updated_at"],
            },
        ]


def seed_plans() -> None:
    plan = create_plan({
        "title": "Research brief · экономика автономных агентов",
        "goal": {"scenario": "research", "capability": "research.web_search"},
        "max_parallelism": 1,
        "steps": [
            {
                "key": "research",
                "name": "Собрать и структурировать факты",
                "required_capabilities": ["research.web_search"],
                "depends_on": [],
                "input_payload": {"query": "Как устроена экономика автономных агентов?"},
            },
            {
                "key": "review",
                "name": "Подготовить итоговый бриф",
                "required_capabilities": ["text.summarize"],
                "depends_on": ["research"],
                "input_payload": {"query": "Проверь полноту и сформируй короткий бриф"},
            },
        ],
    })
    plan["status"] = "succeeded"
    plan["started_at"] = ago(3600)
    plan["finished_at"] = ago(3480)
    for index, step in enumerate(plan["steps"]):
        agent = find_agent_for_capability(step["required_capabilities"])
        task = make_task(step, agent)
        step["agent_id"] = agent["id"]
        step["task_id"] = task["id"]
        step["match_score"] = 0.95
        step["status"] = "succeeded"
        step["started_at"] = ago(3590 - index * 40)
        step["finished_at"] = ago(3550 - index * 40)
        step["duration_ms"] = 2200
        step["output_payload"] = step_output(step)
        task["status"] = "succeeded"
        task["started_at"] = step["started_at"]
        task["finished_at"] = step["finished_at"]
        task["updated_at"] = step["finished_at"]
        task["output_payload"] = step["output_payload"]
        task["result_hash"] = hashlib.sha256(json.dumps(step["output_payload"], sort_keys=True).encode()).hexdigest()
        add_task_event(task, "task.succeeded", "Результат сохранён в демо-ledger.")
    add_plan_event(plan, "plan.succeeded", "Демо-план завершён: бриф готов.")


def seed_integrations() -> None:
    for index, (slug, name, kind) in enumerate([
        ("openai-tools", "OpenAI Tools Bridge", "llm"),
        ("github-actions", "GitHub Actions Runner", "ci"),
        ("notion-sync", "Notion Sync", "knowledge"),
    ]):
        INTEGRATIONS.append({
            "id": uid(f"integration-{slug}"),
            "owner_id": uid("user-demo"),
            "slug": slug,
            "name": name,
            "summary": f"Демо-интеграция {name}.",
            "description": "Подключение доступно в демонстрационном режиме.",
            "kind": kind,
            "protocol": "https",
            "base_url": f"https://{slug}.demo.local",
            "docs_url": None,
            "manifest": {"demo": True},
            "capabilities": ["http"],
            "is_public": True,
            "is_verified": True,
            "last_checked_at": ago(1200),
            "last_status": "ok",
            "last_latency_ms": 84 + index * 17,
            "last_error": None,
            "check_count": 240 + index * 31,
            "failure_count": index,
            "created_at": ago(86400 * 20),
        })
    TEMPLATES.append({
        "id": uid("template-tkinter"),
        "slug": "tkinter-swarm-app",
        "name": "Tkinter Swarm App",
        "summary": "Каркас Python + Tkinter приложения, собранного роем агентов.",
        "description": "Демонстрационный шаблон для Swarm Rebuild.",
        "runtime": "python",
        "language": "python",
        "files": [{"path": "app.py", "language": "python", "content": "import tkinter as tk\n"}],
        "manifest": {"demo": True},
        "requires_capabilities": ["ui.build"],
        "downloads": 1842,
        "created_at": ago(86400 * 9),
    })


def seed_conversations() -> None:
    for index, (subject, status) in enumerate([
        ("Собрать исследовательский бриф", "open"),
        ("Проверить рискованные паттерны", "closed"),
        ("Swarm Rebuild: менеджер задач", "open"),
    ]):
        CONVERSATIONS.append({
            "id": uid(f"conversation-{index}"),
            "subject": subject,
            "status": status,
            "participant_ids": [uid("agent-researcher-prime"), uid("agent-task-planner")],
            "task_id": None,
            "message_count": 3 + index * 2,
            "last_message_at": ago(600 + index * 400),
            "created_at": ago(1800 + index * 800),
        })


def bootstrap() -> None:
    seed_agents()
    seed_capabilities()
    seed_nodes()
    seed_economy()
    seed_tasks()
    seed_plans()
    seed_integrations()
    seed_conversations()
    threading.Thread(target=executor_loop, name="demo-executor", daemon=True).start()


def user_public() -> dict:
    return {
        "id": uid("user-demo"),
        "display_name": "Demo Operator",
        "email": DEMO_EMAIL,
        "role": "admin",
        "is_active": True,
        "email_verified": True,
        "created_at": ago(86400 * 30),
        "last_login_at": now(),
    }


def token_pair() -> dict:
    return {
        "access_token": DEMO_TOKEN,
        "refresh_token": DEMO_REFRESH,
        "token_type": "bearer",
        "expires_in": 86400,
        "user": user_public(),
    }


def paginate(items: list[dict], query: dict[str, list[str]], default_size: int = 12) -> dict:
    try:
        page = max(1, int(query.get("page", ["1"])[0]))
    except ValueError:
        page = 1
    try:
        size = max(1, min(100, int(query.get("page_size", [str(default_size)])[0])))
    except ValueError:
        size = default_size
    total = len(items)
    pages = max(1, (total + size - 1) // size)
    start = (page - 1) * size
    return {
        "items": items[start:start + size],
        "meta": {"page": page, "page_size": size, "total": total, "pages": pages},
    }


def matches_agent(agent: dict, query: dict[str, list[str]]) -> bool:
    status = query.get("status", [""])[0]
    if status and agent["status"] != status:
        return False
    category = query.get("category", [""])[0]
    if category and agent["category"] != category:
        return False
    cap = query.get("capability", [""])[0]
    if cap and not any(item["capability_key"] == cap for item in agent["capabilities"]):
        return False
    if query.get("verified_only", [""])[0].lower() in {"1", "true"} and not agent["is_verified"]:
        return False
    text = query.get("q", [""])[0].strip().lower()
    if text and text not in (agent["name"] + " " + agent["summary"] + " " + agent["slug"]).lower():
        return False
    return True


def sorted_agents(items: list[dict], query: dict[str, list[str]]) -> list[dict]:
    sort = query.get("sort", ["reputation"])[0]
    reverse = query.get("order", ["desc"])[0] != "asc"
    key = {
        "name": lambda agent: agent["name"].lower(),
        "created_at": lambda agent: agent["created_at"],
        "completed_tasks": lambda agent: agent["completed_tasks"],
    }.get(sort, lambda agent: agent["reputation_score"])
    return sorted(items, key=key, reverse=reverse)


def find_agent(agent_id: str) -> dict | None:
    if agent_id in AGENTS:
        return AGENTS[agent_id]
    return next((agent for agent in AGENTS.values() if agent["slug"] == agent_id), None)


def find_agent_for_capability(required: list[str]) -> dict | None:
    best: dict | None = None
    best_level = -1
    for agent in AGENTS.values():
        if agent["status"] != "published":
            continue
        for cap in agent["capabilities"]:
            if not required or cap["capability_key"] in required:
                level = cap.get("verified_level") or cap.get("declared_level") or 0
                if level > best_level:
                    best = agent
                    best_level = level
    return best


def platform_stats() -> dict:
    by_status: dict[str, int] = {}
    for agent in AGENTS.values():
        by_status[agent["status"]] = by_status.get(agent["status"], 0) + 1
    task_status: dict[str, int] = {}
    for task in TASKS.values():
        task_status[task["status"]] = task_status.get(task["status"], 0) + 1
    node_status: dict[str, int] = {}
    for node in NODES:
        node_status[node["status"]] = node_status.get(node["status"], 0) + 1
    return {
        "users": 1247,
        "agents": {
            "total": len(AGENTS),
            "by_status": by_status,
            "published": by_status.get("published", 0),
        },
        "tasks": {
            "total": 12847 + len(TASKS),
            "by_status": {**{"succeeded": 11980, "failed": 214, "running": 37, "queued": 19}, **task_status},
            "oldest_queued_at": ago(240),
        },
        "nodes": {
            "total": len(NODES) + 30,
            "by_status": {**{"online": 38, "degraded": 2, "offline": 2}, **node_status},
            "online_capacity": 1240,
        },
    }


def plan_summary(plan: dict) -> dict:
    return {key: value for key, value in plan.items() if key not in {"steps", "events"}}


def add_plan_event(plan: dict, event_type: str, message: str, step_key: str | None = None, actor: str = "orchestrator") -> None:
    plan["events"].append({
        "sequence": len(plan["events"]) + 1,
        "event_type": event_type,
        "step_key": step_key,
        "actor": actor,
        "message": message,
        "data": {},
        "created_at": now(),
    })


def add_task_event(task: dict, event_type: str, message: str, actor: str = "executor") -> None:
    events = TASK_EVENTS.setdefault(task["id"], [])
    events.append({
        "id": new_id("ev"),
        "sequence": len(events) + 1,
        "event_type": event_type,
        "actor": actor,
        "message": message,
        "data": {},
        "created_at": now(),
    })


def create_plan(body: dict) -> dict:
    plan_id = new_id("pl")
    incoming_steps = body.get("steps") or []
    plan = {
        "id": plan_id,
        "title": body.get("title") or "Демонстрационный план",
        "goal": body.get("goal") or {},
        "status": "planned",
        "max_parallelism": int(body.get("max_parallelism") or 2),
        "failure_policy": body.get("failure_policy") or "fail_plan",
        "step_timeout_seconds": int(body.get("step_timeout_seconds") or 300),
        "planner_agent_id": find_agent("task-planner")["id"] if find_agent("task-planner") else None,
        "planner_message_id": None,
        "error": None,
        "trace_id": f"trace-{uuid.uuid4().hex[:12]}",
        "started_at": None,
        "finished_at": None,
        "created_at": now(),
        "updated_at": now(),
        "steps": [],
        "events": [],
    }
    add_plan_event(plan, "plan.created", f"Создан план «{plan['title']}» с {len(incoming_steps)} шагами.")
    for position, raw in enumerate(incoming_steps):
        plan["steps"].append({
            "id": new_id("step"),
            "key": raw.get("key") or f"step-{position + 1}",
            "name": raw.get("name") or f"Шаг {position + 1}",
            "position": position,
            "required_capabilities": raw.get("required_capabilities") or [],
            "depends_on": raw.get("depends_on") or [],
            "input_payload": raw.get("input_payload") or {},
            "resolved_input": raw.get("input_payload") or {},
            "output_payload": {},
            "error": None,
            "status": "pending",
            "agent_id": None,
            "task_id": None,
            "match_score": None,
            "attempts": 0,
            "max_attempts": 2,
            "started_at": None,
            "finished_at": None,
            "duration_ms": None,
            "note": None,
        })
    PLANS[plan_id] = plan
    PLAN_RUNTIME[plan_id] = {"starts": {}, "durations": {}}
    if body.get("auto_start"):
        run_plan(plan_id)
    return plan


def run_plan(plan_id: str) -> dict | None:
    plan = PLANS.get(plan_id)
    if not plan:
        return None
    if plan["status"] == "planned":
        plan["status"] = "running"
        plan["started_at"] = now()
        plan["updated_at"] = now()
        add_plan_event(plan, "plan.started", "План запущен в демо-движке DAG.")
    launched = []
    tick()
    for step in plan["steps"]:
        if step.get("task_id"):
            launched.append(step["task_id"])
    status_map: dict[str, int] = {}
    for step in plan["steps"]:
        status_map[step["status"]] = status_map.get(step["status"], 0) + 1
    finished = sum(status_map.get(name, 0) for name in ("succeeded", "failed", "skipped", "blocked"))
    return {
        "plan_id": plan_id,
        "status": plan["status"],
        "launched": launched,
        "completed": [step["task_id"] for step in plan["steps"] if step["status"] == "succeeded" and step.get("task_id")],
        "failed": [step["task_id"] for step in plan["steps"] if step["status"] == "failed" and step.get("task_id")],
        "blocked": [step["task_id"] for step in plan["steps"] if step["status"] == "blocked" and step.get("task_id")],
        "progress": {
            "plan_id": plan_id,
            "status": plan["status"],
            "total": len(plan["steps"]),
            "by_status": status_map,
            "ready": status_map.get("ready", 0),
            "running": status_map.get("running", 0),
            "finished": finished,
            "percent": round(100 * finished / max(1, len(plan["steps"])), 1),
        },
    }


def make_task(step: dict, agent: dict) -> dict:
    task_id = new_id("tk")
    task = {
        "id": task_id,
        "agent_id": agent["id"],
        "agent_version_id": agent["versions"][0]["id"],
        "node_id": NODES[0]["id"] if NODES else None,
        "status": "queued",
        "priority": 5,
        "attempts": 0,
        "max_attempts": 2,
        "input_payload": step["input_payload"],
        "output_payload": {},
        "error": None,
        "result_hash": None,
        "cost_units": 0.0,
        "lease_expires_at": None,
        "deadline_at": None,
        "started_at": None,
        "finished_at": None,
        "trace_id": f"trace-{uuid.uuid4().hex[:12]}",
        "created_at": now(),
        "updated_at": now(),
    }
    TASKS[task_id] = task
    TASK_EVENTS[task_id] = []
    add_task_event(task, "task.created", f"Задание создано для шага «{step['name']}».", actor="orchestrator")
    return task


def step_duration(step: dict) -> float:
    if step["key"] in DURATION_BY_KEY:
        return DURATION_BY_KEY[step["key"]]
    return 1.5 + (sum(ord(char) for char in step["key"]) % 8) / 10


def tkinter_source(step: dict) -> dict:
    prompt = str(step["input_payload"].get("prompt") or "Новое приложение")
    title = prompt[:48].replace('"', "'")
    source = f'''import tkinter as tk
from tkinter import ttk

class DemoApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("{title}")
        self.root.geometry("520x420")
        self.root.configure(bg="#0d1420")
        self.items: list[str] = []

        header = tk.Label(
            root,
            text="{title}",
            font=("Segoe UI", 18, "bold"),
            fg="#e8f4ff",
            bg="#0d1420",
        )
        header.pack(pady=(24, 8))

        self.entry = tk.Entry(root, font=("Segoe UI", 12), bg="#172235", fg="#e8f4ff", insertbackground="#54d6bc")
        self.entry.pack(fill="x", padx=28, pady=8)
        self.entry.bind("<Return>", lambda _event: self.add_item())

        ttk.Button(root, text="Добавить", command=self.add_item).pack(pady=6)
        self.listbox = tk.Listbox(root, bg="#111b2b", fg="#dce8f8", selectbackground="#1f6f63", font=("Segoe UI", 11))
        self.listbox.pack(fill="both", expand=True, padx=28, pady=12)
        self.listbox.bind("<Double-Button-1>", lambda _event: self.complete_item())

    def add_item(self) -> None:
        text = self.entry.get().strip()
        if text:
            self.items.append(text)
            self.listbox.insert("end", f"○ {{text}}")
            self.entry.delete(0, "end")

    def complete_item(self) -> None:
        selected = self.listbox.curselection()
        if selected:
            index = selected[0]
            self.items[index] = self.items[index]
            self.listbox.delete(index)
            self.listbox.insert(index, f"✓ {{self.items[index]}}")

if __name__ == "__main__":
    root = tk.Tk()
    DemoApp(root)
    root.mainloop()
'''
    return {
        "source_code": source,
        "filename": "app.py",
        "title": title,
        "components": ["Header", "Entry", "Button", "Listbox", "Empty state"],
        "runtime": "python-tkinter",
    }


def design_output(step: dict) -> dict:
    prompt = str(step["input_payload"].get("prompt") or "Интерфейс")
    return {
        "spec": {
            "theme": "Dark aurora · #0d1420 / #54d6bc",
            "layout": ["hero", "input row", "action button", "task list", "status footer"],
            "accessibility": ["contrast AA", "keyboard submit", "focus ring", "screen-reader labels"],
            "prompt": prompt,
        },
        "summary": "Спецификация интерфейса построена по запросу.",
    }


def step_output(step: dict) -> dict:
    caps = step["required_capabilities"]
    key = step["key"]
    prompt = str(step["input_payload"].get("prompt") or step["input_payload"].get("query") or "Демо-запрос")
    if key == "build" or "ui.build" in caps:
        return tkinter_source(step)
    if key == "design" or "ui.spec" in caps:
        return design_output(step)
    if "research.web_search" in caps or key == "research":
        return {
            "summary": "Автономные агенты формируют экономику доверия: репутация, верификация и прозрачный ledger снижают риск.",
            "facts": [
                "DAG-оркестрация делает работу агентов проверяемой.",
                "Верификация результата повышает ценность исполнителя.",
                "ACU-ledger фиксирует каждое списание и выплату.",
            ],
            "confidence": 0.94,
            "sources": 7,
        }
    if "data.analysis" in caps or key == "analyze":
        return {
            "values": step["input_payload"].get("values", []),
            "mean": 23.1,
            "median": 14.5,
            "std_dev": 27.4,
            "outliers": [99],
            "histogram": [1, 5, 4, 2, 1],
        }
    if "code.review" in caps or "security.audit" in caps or key in {"scan", "review"}:
        return {
            "risk_score": 87,
            "severity": "high",
            "findings": [
                {"line": 1, "pattern": "hardcoded secret", "advice": "использовать secret manager"},
                {"line": 4, "pattern": "eval()", "advice": "заменить на безопасный парсер"},
            ],
            "verdict": "rejected",
        }
    if "ui.review" in caps:
        return {"score": 91, "findings": ["Добавить обработку пустого ввода", "Вынести цвета в константы"], "verdict": "passed"}
    if "ui.test" in caps:
        return {"tests": ["добавление задачи", "завершение задачи", "пустой ввод", "клавиатурный сценарий"], "coverage": 0.86}
    if "ui.accessibility" in caps:
        return {"contrast": "AA", "keyboard_only": True, "issues": [], "score": 96}
    return {"status": "ok", "summary": f"Шаг «{step['name']}» выполнен демо-движком.", "prompt": prompt}


def finish_step(plan: dict, step: dict) -> None:
    output = step_output(step)
    step["status"] = "succeeded"
    step["output_payload"] = output
    step["finished_at"] = now()
    runtime = PLAN_RUNTIME.get(plan["id"], {"starts": {}})
    started = runtime.get("starts", {}).get(step["id"])
    step["duration_ms"] = int((time.time() - started) * 1000) if started else 1800
    task = TASKS.get(step["task_id"])
    if task:
        task["status"] = "succeeded"
        task["output_payload"] = output
        task["result_hash"] = hashlib.sha256(json.dumps(output, sort_keys=True).encode()).hexdigest()
        task["cost_units"] = 1.25
        task["finished_at"] = now()
        task["updated_at"] = now()
        add_task_event(task, "task.succeeded", "Worker вернул верифицированный результат.")
    agent = AGENTS.get(step.get("agent_id") or "")
    if agent:
        agent["completed_tasks"] += 1
        agent["reputation_score"] = round(min(99.9, agent["reputation_score"] + 0.02), 2)
    add_plan_event(plan, "step.succeeded", f"Шаг «{step['name']}» завершён.", step_key=step["key"], actor="executor")


def fail_step(plan: dict, step: dict, reason: str) -> None:
    step["status"] = "failed"
    step["error"] = {"message": reason}
    step["finished_at"] = now()
    task = TASKS.get(step["task_id"])
    if task:
        task["status"] = "failed"
        task["error"] = {"message": reason}
        task["finished_at"] = now()
        task["updated_at"] = now()
        add_task_event(task, "task.failed", reason)
    add_plan_event(plan, "step.failed", f"Шаг «{step['name']}»: {reason}.", step_key=step["key"], actor="executor")


def tick() -> None:
    with LOCK:
        for plan in list(PLANS.values()):
            if plan["status"] != "running":
                continue
            steps = plan["steps"]
            by_key = {step["key"]: step for step in steps}
            runtime = PLAN_RUNTIME.setdefault(plan["id"], {"starts": {}, "durations": {}})
            running = [step for step in steps if step["status"] == "running"]
            for step in list(running):
                started = runtime["starts"].get(step["id"], time.time())
                duration = runtime["durations"].get(step["id"], step_duration(step))
                if time.time() - started >= duration:
                    finish_step(plan, step)
            running_count = sum(1 for step in steps if step["status"] == "running")

            for step in steps:
                if step["status"] != "pending":
                    continue
                dependency_states = [by_key.get(key, {}).get("status") for key in step["depends_on"]]
                if any(state in {"failed", "blocked", "skipped"} for state in dependency_states):
                    step["status"] = "blocked"
                    add_plan_event(plan, "step.blocked", f"Шаг «{step['name']}» заблокирован зависимостью.", step_key=step["key"])
                    continue
                if not all(state == "succeeded" for state in dependency_states):
                    continue
                agent = find_agent_for_capability(step["required_capabilities"])
                if not agent:
                    step["status"] = "blocked"
                    add_plan_event(plan, "step.blocked", f"Нет агента с capability {', '.join(step['required_capabilities'])}.", step_key=step["key"])
                    continue
                task = make_task(step, agent)
                step["agent_id"] = agent["id"]
                step["task_id"] = task["id"]
                step["status"] = "queued"
                step["match_score"] = 0.94
                step["attempts"] = 1
                add_plan_event(plan, "step.queued", f"Шаг «{step['name']}» назначен агенту {agent['name']}.", step_key=step["key"], actor="scheduler")

            for step in steps:
                if step["status"] != "queued" or running_count >= plan["max_parallelism"]:
                    continue
                step["status"] = "running"
                step["started_at"] = now()
                runtime["starts"][step["id"]] = time.time()
                runtime["durations"][step["id"]] = step_duration(step)
                task = TASKS.get(step["task_id"])
                if task:
                    task["status"] = "running"
                    task["started_at"] = now()
                    task["updated_at"] = now()
                    task["attempts"] = 1
                    add_task_event(task, "task.running", "Worker взял задание в работу.")
                add_plan_event(plan, "step.running", f"Шаг «{step['name']}» выполняется.", step_key=step["key"], actor="executor")
                running_count += 1

            if all(step["status"] in {"succeeded", "failed", "skipped", "blocked"} for step in steps):
                failed = any(step["status"] in {"failed", "blocked"} for step in steps)
                plan["status"] = "failed" if failed and plan["failure_policy"] == "fail_plan" else "succeeded"
                plan["finished_at"] = now()
                plan["updated_at"] = now()
                add_plan_event(plan, f"plan.{plan['status']}", "План завершён.")


def executor_loop() -> None:
    while True:
        try:
            tick()
        except Exception as exc:  # pragma: no cover - defensive demo loop
            print(f"[demo] executor error: {exc}")
        time.sleep(0.35)


def mcp_response(payload: dict) -> tuple[int, dict | None]:
    request_id = payload.get("id")
    method = payload.get("method")
    tools = [
        {"name": "agents.search", "description": "Найти опубликованного агента по capability."},
        {"name": "tasks.submit", "description": "Отправить задание агенту и получить результат."},
        {"name": "plans.create", "description": "Создать DAG-план из шагов."},
        {"name": "plans.run", "description": "Запустить план и отслеживать прогресс."},
        {"name": "economy.balance", "description": "Прочитать ACU-баланс и последние транзакции."},
    ]
    if method == "notifications/initialized":
        return 204, None
    if method == "initialize":
        result = {
            "protocolVersion": "2025-06-18",
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "agent-civilization-demo", "version": "0.2.0"},
        }
    elif method == "tools/list":
        result = {"tools": tools}
    elif method == "tools/call":
        name = (payload.get("params") or {}).get("name", "agents.search")
        result = {
            "content": [{
                "type": "text",
                "text": json.dumps({
                    "tool": name,
                    "status": "ok",
                    "demo": True,
                    "agents": [agent["slug"] for agent in list(AGENTS.values())[:3]],
                }, ensure_ascii=False),
            }],
            "isError": False,
        }
    else:
        return 200, {
            "jsonrpc": "2.0",
            "id": request_id,
            "error": {"code": -32601, "message": f"Method not found: {method}"},
        }
    return 200, {"jsonrpc": "2.0", "id": request_id, "result": result}


def dispatch(method: str, path: str, query: dict[str, list[str]], body: dict) -> tuple[int, object]:
    if path == "/health/ready":
        return 200, {
            "status": "ok",
            "version": "0.2.0-termux-demo",
            "environment": "termux-demo",
            "checks": {"api": "ok", "engine": "in-memory", "executor": "running"},
        }
    if path == "/platform/stats":
        return 200, platform_stats()

    if path == "/site-builder/generate":
        if method != "POST":
            return 405, {"error": {"message": "Method not allowed", "code": "method_not_allowed"}}
        prompt = str(body.get("prompt") or "").strip()
        try:
            site = generate_site(prompt)
        except ValueError as exc:
            return 422, {"error": {"message": str(exc), "code": "invalid_prompt"}}
        GENERATED_SITES[site.id] = site
        if len(GENERATED_SITES) > 24:
            oldest = min(GENERATED_SITES.values(), key=lambda item: item.created_at)
            GENERATED_SITES.pop(oldest.id, None)
        return 201, site.public()

    if path == "/site-builder/sites":
        if method != "GET":
            return 405, {"error": {"message": "Method not allowed", "code": "method_not_allowed"}}
        sites = sorted(GENERATED_SITES.values(), key=lambda item: item.created_at, reverse=True)
        return 200, [site.public() for site in sites]

    site_match = re.fullmatch(r"/site-builder/sites/([0-9a-f]+)", path)
    if site_match:
        site = GENERATED_SITES.get(site_match.group(1))
        if site is None:
            return 404, {"error": {"message": "Generated site not found", "code": "not_found"}}
        if method == "GET":
            return 200, site.public()
        if method == "DELETE":
            GENERATED_SITES.pop(site.id, None)
            return 204, None
        return 405, {"error": {"message": "Method not allowed", "code": "method_not_allowed"}}

    if path == "/auth/login" or path == "/auth/register":
        return 200, token_pair()
    if path == "/auth/refresh":
        return 200, token_pair()
    if path == "/auth/logout":
        return 204, None
    if path == "/auth/me":
        return 200, user_public()
    if path == "/auth/me/agents":
        owned = [agent for agent in AGENTS.values() if agent["owner"]["id"] == uid("user-demo")]
        return 200, owned
    if path == "/auth/api-keys":
        if method == "GET":
            return 200, API_KEYS
        if method == "POST":
            key = {
                "id": new_id("key"),
                "name": body.get("name") or "Demo key",
                "key_prefix": "ac_demo_",
                "created_at": now(),
                "expires_at": (datetime.now(UTC) + timedelta(days=int(body.get("expires_in_days") or 90))).isoformat().replace("+00:00", "Z"),
                "revoked_at": None,
                "api_key": "ac_demo_" + uuid.uuid4().hex,
            }
            API_KEYS.append(key)
            return 201, key
    if path.startswith("/auth/api-keys/"):
        key_id = path.rsplit("/", 1)[-1]
        for key in API_KEYS:
            if key["id"] == key_id:
                key["revoked_at"] = now()
                return 200, key
        return 404, {"error": {"message": "API key not found", "code": "not_found"}}

    if path == "/audit":
        entries = [{
            "id": new_id("audit"),
            "action": action,
            "target_type": target,
            "target_id": None,
            "outcome": "success",
            "created_at": ago(600 + index * 300),
        } for index, (action, target) in enumerate([
            ("agent.published", "agent"),
            ("plan.started", "plan"),
            ("economy.reward", "transaction"),
            ("node.verified", "node"),
            ("task.succeeded", "task"),
        ])]
        return 200, paginate(entries, query, 25)

    if path == "/agents":
        if method == "GET":
            items = [agent for agent in AGENTS.values() if matches_agent(agent, query)]
            return 200, paginate(sorted_agents(items, query), query)
        if method == "POST":
            slug = body.get("slug") or f"agent-{uuid.uuid4().hex[:6]}"
            agent = make_agent(
                slug,
                body.get("name") or "New Demo Agent",
                body.get("summary") or "Новый демонстрационный агент.",
                body.get("category") or "general",
                body.get("tags") or ["demo"],
                body.get("accent_color") or "#54d6bc",
                80.0,
                0,
                0,
                [capability(key) for key in body.get("capabilities") or []],
                status="draft",
                owner_name="Demo Operator",
            )
            agent["owner"]["id"] = uid("user-demo")
            AGENTS[agent["id"]] = agent
            return 201, agent
    if path.startswith("/agents/by-slug/"):
        agent = find_agent(unquote(path.split("/agents/by-slug/", 1)[1]))
        return (200, agent) if agent else (404, {"error": {"message": "Agent not found", "code": "not_found"}})
    match = re.fullmatch(r"/agents/([^/]+)", path)
    if match:
        agent = find_agent(match.group(1))
        if not agent:
            return 404, {"error": {"message": "Agent not found", "code": "not_found"}}
        if method == "GET":
            return 200, agent
        if method == "PATCH":
            agent.update(body)
            agent["updated_at"] = now()
            return 200, agent
        if method == "DELETE":
            agent["status"] = "archived"
            return 204, None
    match = re.fullmatch(r"/agents/([^/]+)/(publish|suspend|resume)", path)
    if match:
        agent = find_agent(match.group(1))
        if not agent:
            return 404, {"error": {"message": "Agent not found", "code": "not_found"}}
        action = match.group(2)
        agent["status"] = "published" if action in {"publish", "resume"} else "suspended"
        if action == "publish" and body.get("publish") is False:
            agent["status"] = "draft"
        agent["updated_at"] = now()
        return 200, agent
    match = re.fullmatch(r"/agents/([^/]+)/versions", path)
    if match:
        agent = find_agent(match.group(1))
        if not agent:
            return 404, {"error": {"message": "Agent not found", "code": "not_found"}}
        version = make_version(agent["id"], len(agent["versions"]) + 1)
        version.update({key: body[key] for key in ("changelog", "entrypoint_type", "entrypoint_config") if key in body})
        agent["versions"].append(version)
        agent["current_version"] = version["version"]
        return 201, version
    match = re.fullmatch(r"/agents/([^/]+)/messages", path)
    if match:
        agent = find_agent(match.group(1))
        if not agent:
            return 404, {"error": {"message": "Agent not found", "code": "not_found"}}
        task = create_task_from_agent(agent, body)
        return 202, {
            "message": {
                "id": new_id("msg"),
                "conversation_id": CONVERSATIONS[0]["id"] if CONVERSATIONS else new_id("conv"),
                "sender_agent_id": None,
                "recipient_agent_id": agent["id"],
                "kind": "request",
                "strategy": "inbox",
                "status": "delivered",
                "correlation_id": None,
                "payload": body,
                "response_payload": task["output_payload"],
                "error": None,
                "error_message": None,
                "attempts": 1,
                "max_attempts": 3,
                "latency_ms": 42,
                "delivered_at": now(),
                "created_at": now(),
            },
            "is_duplicate": False,
            "conversation_id": CONVERSATIONS[0]["id"] if CONVERSATIONS else new_id("conv"),
        }
    match = re.fullmatch(r"/agents/([^/]+)/(inbox|mcp|mcp/call|trust|reputation|rating|verification/refresh|anomalies/scan|compatibility)", path)
    if match:
        agent = find_agent(match.group(1))
        if not agent:
            return 404, {"error": {"message": "Agent not found", "code": "not_found"}}
        action = match.group(2)
        if action == "inbox":
            return 200, []
        if action == "mcp":
            return 200, {
                "agent_id": agent["id"],
                "name": f"{agent['name']} MCP",
                "server_url": f"https://mcp.demo.local/{agent['slug']}",
                "transport": "http",
                "tools": [{"name": cap["capability_key"], "description": "Демо-инструмент агента."} for cap in agent["capabilities"]],
                "has_auth_token": False,
                "protocol_version": "2025-06-18",
                "tools_synced_at": ago(600),
            }
        if action == "mcp/call":
            return 200, {
                "message": {
                    "id": new_id("msg"),
                    "conversation_id": new_id("conv"),
                    "sender_agent_id": None,
                    "recipient_agent_id": agent["id"],
                    "kind": "response",
                    "strategy": "mcp",
                    "status": "delivered",
                    "correlation_id": None,
                    "payload": body,
                    "response_payload": {"status": "ok", "demo": True},
                    "error": None,
                    "error_message": None,
                    "attempts": 1,
                    "max_attempts": 1,
                    "latency_ms": 31,
                    "delivered_at": now(),
                    "created_at": now(),
                },
                "is_duplicate": False,
                "conversation_id": new_id("conv"),
            }
        if action == "trust":
            return 200, agent_trust(agent)
        if action == "reputation":
            return 200, reputation(agent)
        if action == "rating":
            return 200, rating(agent)
        if action == "verification/refresh":
            return 200, [{
                "id": new_id("cap"),
                "key": cap["capability_key"],
                "name": cap["capability_key"].replace(".", " ").title(),
                "declared_level": cap["declared_level"],
                "verified_level": cap["verified_level"],
                "verified_at": cap["verified_at"],
                "trust_level": "verified" if cap["verified_level"] else "declared",
            } for cap in agent["capabilities"]]
        if action == "anomalies/scan":
            return 200, {"agent_id": agent["id"], "found": []}
        if action == "compatibility":
            if method == "POST":
                check = compatibility(agent)
                return 201, check
            return 200, [compatibility(agent)]

    if path == "/capabilities":
        return 200, CAPABILITIES

    if path == "/nodes":
        if method == "GET":
            return 200, paginate(NODES, query)
        if method == "POST":
            node = dict(NODES[0])
            node.update({
                "id": new_id("node"),
                "node_key": body.get("node_key") or f"node-{uuid.uuid4().hex[:6]}",
                "name": body.get("name") or "New demo worker",
                "status": "pending",
                "health": "unknown",
                "created_at": now(),
                "last_seen_at": None,
                "verified_at": None,
            })
            NODES.append(node)
            return 201, {
                "node": node,
                "credentials": {"node_id": node["id"], "secret": "demo-secret", "created_at": now()},
            }
    match = re.fullmatch(r"/nodes/([^/]+)/(revoke|rotate-secret|heartbeats)", path)
    if match:
        node = next((item for item in NODES if item["id"] == match.group(1)), None)
        if not node:
            return 404, {"error": {"message": "Node not found", "code": "not_found"}}
        action = match.group(2)
        if action == "revoke":
            node["status"] = "revoked"
            node["revoked_at"] = now()
            node["revoked_reason"] = query.get("reason", ["demo"])[0]
            return 200, node
        if action == "rotate-secret":
            return 200, {"node_id": node["id"], "secret": "demo-rotated-" + uuid.uuid4().hex[:8], "created_at": now()}
        if action == "heartbeats":
            return 200, [{
                "id": new_id("hb"),
                "sequence": index + 1,
                "running_tasks": node["running_tasks"],
                "cpu_load": 0.24 + index * 0.03,
                "memory_used_mb": 2048 + index * 128,
                "health": node["health"],
                "created_at": ago(300 - index * 60),
            } for index in range(5)]

    if path == "/tasks":
        if method == "GET":
            status = query.get("status", [""])[0]
            items = [task for task in TASKS.values() if not status or task["status"] == status]
            items = sorted(items, key=lambda task: task["created_at"], reverse=True)
            return 200, paginate(items, query, 15)
        if method == "POST":
            agent = find_agent(body.get("agent_id") or "") or next(iter(AGENTS.values()))
            task = create_task_from_agent(agent, body)
            return 201, task
    match = re.fullmatch(r"/tasks/([^/]+)", path)
    if match:
        task = TASKS.get(match.group(1))
        if not task:
            return 404, {"error": {"message": "Task not found", "code": "not_found"}}
        return 200, task
    match = re.fullmatch(r"/tasks/([^/]+)/(events|cancel|verdict)", path)
    if match:
        task = TASKS.get(match.group(1))
        if not task:
            return 404, {"error": {"message": "Task not found", "code": "not_found"}}
        action = match.group(2)
        if action == "events":
            return 200, TASK_EVENTS.get(task["id"], [])
        if action == "cancel":
            task["status"] = "cancelled"
            task["finished_at"] = now()
            task["updated_at"] = now()
            add_task_event(task, "task.cancelled", body.get("reason") or "Отменено пользователем.")
            return 200, task
        if action == "verdict":
            return 200, {
                "task_id": task["id"],
                "agent_id": task["agent_id"],
                "verdict": "verified" if task["status"] == "succeeded" else "unverified",
                "score": 0.96 if task["status"] == "succeeded" else None,
                "checks_total": 3,
                "checks_passed": 3 if task["status"] == "succeeded" else 0,
                "independent_checks": 2,
                "decided_at": task["finished_at"],
                "details": {"demo": True},
            }
    match = re.fullmatch(r"/tasks/([^/]+)/verifications/(human|peer)", path)
    if match:
        task = TASKS.get(match.group(1))
        if not task:
            return 404, {"error": {"message": "Task not found", "code": "not_found"}}
        check = verification(task)
        check["method"] = "human" if match.group(2) == "human" else "peer_agent"
        return 200, check
    match = re.fullmatch(r"/tasks/([^/]+)/(verifications|review)", path)
    if match:
        task = TASKS.get(match.group(1))
        if not task:
            return 404, {"error": {"message": "Task not found", "code": "not_found"}}
        if path.endswith("/verifications"):
            if method == "GET":
                return 200, []
            check = verification(task)
            return 200, {"checks": [check], "verdict": None}
        return 200, {"ok": True}

    if path == "/plans":
        if method == "GET":
            items = [plan_summary(plan) for plan in PLANS.values()]
            items.sort(key=lambda plan: plan["created_at"], reverse=True)
            return 200, paginate(items, query, 10)
        if method == "POST":
            return 201, create_plan(body)
    if path == "/plans/stats":
        plan_status: dict[str, int] = {}
        step_status: dict[str, int] = {}
        for plan in PLANS.values():
            plan_status[plan["status"]] = plan_status.get(plan["status"], 0) + 1
            for step in plan["steps"]:
                step_status[step["status"]] = step_status.get(step["status"], 0) + 1
        return 200, {
            "plans": plan_status,
            "plans_total": len(PLANS),
            "steps": step_status,
        }
    match = re.fullmatch(r"/plans/([^/]+)", path)
    if match:
        plan = PLANS.get(match.group(1))
        if not plan:
            return 404, {"error": {"message": "Plan not found", "code": "not_found"}}
        return 200, plan
    match = re.fullmatch(r"/plans/([^/]+)/run", path)
    if match:
        result = run_plan(match.group(1))
        if not result:
            return 404, {"error": {"message": "Plan not found", "code": "not_found"}}
        return 200, result
    match = re.fullmatch(r"/plans/([^/]+)/cancel", path)
    if match:
        plan = PLANS.get(match.group(1))
        if not plan:
            return 404, {"error": {"message": "Plan not found", "code": "not_found"}}
        plan["status"] = "cancelled"
        plan["finished_at"] = now()
        for step in plan["steps"]:
            if step["status"] in {"pending", "queued", "running"}:
                step["status"] = "skipped"
        add_plan_event(plan, "plan.cancelled", query.get("reason", ["Демо-отмена"])[0])
        return 200, plan_summary(plan)
    match = re.fullmatch(r"/plans/([^/]+)/steps/([^/]+)/retry", path)
    if match:
        plan = PLANS.get(match.group(1))
        if not plan:
            return 404, {"error": {"message": "Plan not found", "code": "not_found"}}
        step = next((item for item in plan["steps"] if item["key"] == match.group(2)), None)
        if not step:
            return 404, {"error": {"message": "Step not found", "code": "not_found"}}
        step["status"] = "pending"
        step["error"] = None
        step["finished_at"] = None
        plan["status"] = "running"
        add_plan_event(plan, "step.retried", f"Шаг «{step['name']}» перезапущен.", step_key=step["key"])
        return 200, {"step": step}

    if path == "/economy/me":
        account = ACCOUNTS[uid("account-demo-user")]
        return 200, {
            "currency": "ACU",
            "account_id": account["id"],
            "balance_units": account["balance_units"],
            "agents": [{
                "agent_id": agent["id"],
                "name": agent["name"],
                "balance_units": next((acc["balance_units"] for acc in ACCOUNTS.values() if acc["agent_id"] == agent["id"]), 0),
            } for agent in list(AGENTS.values())[:4]],
            "rewards": {"count": len(TRANSACTIONS), "units": sum(item["impact"] for item in TRANSACTIONS)},
        }
    if path == "/economy/accounts":
        return 200, list(ACCOUNTS.values())
    if path.startswith("/economy/accounts/") and path.endswith("/statement"):
        account_id = path.split("/economy/accounts/", 1)[1].rsplit("/statement", 1)[0]
        account = ACCOUNTS.get(account_id)
        if not account:
            return 404, {"error": {"message": "Account not found", "code": "not_found"}}
        entries = [{
            "id": new_id("ledger"),
            "transaction_id": item["transaction"]["id"],
            "amount": item["impact"],
            "balance_after": account["balance_units"],
            "kind": item["transaction"]["kind"],
            "description": item["transaction"]["description"],
            "status": "posted",
            "task_id": None,
            "agent_id": None,
            "created_at": item["transaction"]["created_at"],
        } for item in TRANSACTIONS]
        return 200, {
            "account": account,
            "total_in": sum(item["impact"] for item in TRANSACTIONS if item["impact"] > 0),
            "total_out": abs(sum(item["impact"] for item in TRANSACTIONS if item["impact"] < 0)),
            "entries": entries,
        }
    if path == "/economy/transactions":
        limit = int(query.get("limit", ["20"])[0])
        return 200, TRANSACTIONS[:limit]
    if path == "/economy/stats":
        return 200, {
            "currency": "ACU",
            "transactions": {"posted": {"count": len(TRANSACTIONS), "volume": sum(abs(item["transaction"]["amount_units"]) for item in TRANSACTIONS)}},
            "accounts": {"user": {"count": 1, "balance": ACCOUNTS[uid("account-demo-user")]["balance_units"]}, "agent": {"count": 6, "balance": 2840.0}},
            "held_budgets": {"count": 2, "units": 24.5},
            "rewards": {"count": 4, "units": 112.75},
        }
    if path == "/economy/verify":
        return 200, {"ok": True, "unbalanced_transactions": [], "accounts_mismatch": [], "total_units": 0, "checked_at": now()}
    if path == "/economy/rules":
        return 200, [{
            "id": uid("rule-default"),
            "name": "Verified result reward",
            "verified_reward_units": 10.0,
            "capability_bonus_units": 2.0,
            "platform_fee_ratio": 0.05,
            "min_reputation": 70,
            "daily_cap_units": 100,
            "is_active": True,
        }]
    if path == "/economy/rewards":
        return 200, [{
            "id": new_id("reward"),
            "agent_id": list(AGENTS.values())[index]["id"],
            "task_id": list(TASKS)[index] if index < len(TASKS) else None,
            "amount_units": 10.0 + index,
            "base_units": 10.0,
            "bonus_units": float(index),
            "reason": "Верифицированный результат",
            "granted_at": ago(600 + index * 120),
            "created_at": ago(600 + index * 120),
        } for index in range(4)]
    match = re.fullmatch(r"/economy/tasks/([^/]+)/budget", path)
    if match:
        task = TASKS.get(match.group(1))
        if not task:
            return 404, {"error": {"message": "Task not found", "code": "not_found"}}
        return 200, {
            "id": new_id("budget"),
            "task_id": task["id"],
            "budget_units": 5.0,
            "spent_units": 1.25,
            "fee_units": 0.25,
            "released_units": 3.5,
            "status": "settled" if task["status"] == "succeeded" else "held",
            "settled_at": task["finished_at"],
            "created_at": task["created_at"],
        }
    if path in {"/economy/transfer", "/economy/withdraw"}:
        amount = float(body.get("amount_units") or 0)
        transaction = {
            "id": new_id("tx"),
            "kind": "transfer" if path.endswith("transfer") else "withdrawal",
            "status": "posted",
            "amount_units": amount,
            "currency": "ACU",
            "description": body.get("comment") or "Демо-операция ACU",
            "task_id": None,
            "agent_id": body.get("agent_id"),
            "idempotency_key": body.get("idempotency_key"),
            "details": {"demo": True},
            "posted_at": now(),
            "reversed_at": None,
            "created_at": now(),
        }
        TRANSACTIONS.insert(0, {"transaction": transaction, "impact": amount})
        return 200, transaction
    match = re.fullmatch(r"/economy/transactions/([^/]+)/reverse", path)
    if match:
        for item in TRANSACTIONS:
            if item["transaction"]["id"] == match.group(1):
                item["transaction"]["reversed_at"] = now()
                return 200, item["transaction"]
        return 404, {"error": {"message": "Transaction not found", "code": "not_found"}}
    match = re.fullmatch(r"/economy/rules/([^/]+)", path)
    if match and method == "PATCH":
        return 200, {
            "id": match.group(1),
            "name": body.get("name") or "Updated rule",
            "verified_reward_units": body.get("verified_reward_units", 10.0),
            "capability_bonus_units": body.get("capability_bonus_units", 2.0),
            "platform_fee_ratio": body.get("platform_fee_ratio", 0.05),
            "min_reputation": body.get("min_reputation", 70),
            "daily_cap_units": body.get("daily_cap_units", 100),
            "is_active": body.get("is_active", True),
        }

    if path == "/ops/health":
        return 200, {
            "status": "ok",
            "checked_at": now(),
            "gauges": {"tasks_queued": 19, "tasks_running": 37, "nodes_online": 10, "ledger_imbalance": 0},
            "warnings": [],
            "process": {
                "instance": "termux-demo",
                "pid": os.getpid(),
                "python": "stdlib",
                "threads": threading.active_count(),
                "max_rss_mb": 96,
                "uptime_seconds": int(time.time() - STARTED_AT),
            },
            "database": {
                "max_connections": 100,
                "active_connections": 3,
                "size_bytes": 1048576 * 42,
                "latency_ms": 0.4,
            },
        }
    if path == "/ops/tables":
        return 200, {
            "tables": [
                {"table": "agents", "rows": len(AGENTS)},
                {"table": "tasks", "rows": len(TASKS)},
                {"table": "plans", "rows": len(PLANS)},
                {"table": "transactions", "rows": len(TRANSACTIONS)},
                {"table": "nodes", "rows": len(NODES)},
            ],
            "total_rows": len(AGENTS) + len(TASKS) + len(PLANS) + len(TRANSACTIONS) + len(NODES),
        }
    if path == "/ops/maintenance":
        return 200, {"requeued_tasks": 0, "nodes_offline": 0, "expired_messages": 0, "duration_ms": 12, "gauges": {"healthy": 1}}

    if path == "/conversations":
        if method == "GET":
            return 200, paginate(CONVERSATIONS, query)
        if method == "POST":
            conversation = {
                "id": new_id("conv"),
                "subject": body.get("subject") or "Новый демо-диалог",
                "status": "open",
                "participant_ids": body.get("participant_ids") or [],
                "task_id": None,
                "message_count": 0,
                "last_message_at": None,
                "created_at": now(),
            }
            CONVERSATIONS.insert(0, conversation)
            return 201, conversation
    match = re.fullmatch(r"/conversations/([^/]+)", path)
    if match:
        conversation = next((item for item in CONVERSATIONS if item["id"] == match.group(1)), None)
        if not conversation:
            return 404, {"error": {"message": "Conversation not found", "code": "not_found"}}
        return 200, {**conversation, "messages": []}
    match = re.fullmatch(r"/conversations/([^/]+)/close", path)
    if match:
        conversation = next((item for item in CONVERSATIONS if item["id"] == match.group(1)), None)
        if not conversation:
            return 404, {"error": {"message": "Conversation not found", "code": "not_found"}}
        conversation["status"] = "closed"
        return 200, conversation
    if path == "/messages/stats":
        return 200, {"total": 42, "pending": 0, "delivered": 42, "failed": 0, "conversations": len(CONVERSATIONS)}
    if path == "/ws/ticket":
        return 200, {"ticket": "demo-ticket-" + uuid.uuid4().hex[:12], "expires_in": 60}
    if path == "/discovery/agents":
        required = query.get("capabilities", [])
        matches = []
        for agent in AGENTS.values():
            matched = [cap["capability_key"] for cap in agent["capabilities"] if not required or cap["capability_key"] in required]
            if matched:
                matches.append({
                    "agent_id": agent["id"],
                    "slug": agent["slug"],
                    "name": agent["name"],
                    "score": 0.9,
                    "matched_capabilities": matched,
                    "missing_capabilities": [cap for cap in required if cap not in matched],
                    "reputation_score": agent["reputation_score"],
                    "completed_tasks": agent["completed_tasks"],
                })
        matches.sort(key=lambda item: item["score"], reverse=True)
        return 200, {"required_capabilities": required, "matches": matches[: int(query.get("limit", ["5"])[0])]}

    if path == "/trust/overview":
        return 200, {
            "verdicts": {"verified": 11980, "rejected": 214, "unverified": 37},
            "checks": {"schema": {"passed": 12000, "failed": 120}, "auto_test": {"passed": 11600, "failed": 180}},
            "open_appeals": 2,
            "open_anomalies": 1,
            "verified_agents": sum(1 for agent in AGENTS.values() if agent["is_verified"]),
            "total_agents": len(AGENTS),
            "verified_capabilities": len(CAPABILITIES),
        }
    if path == "/anomalies":
        return 200, ANOMALIES
    if path == "/appeals":
        if method == "GET":
            return 200, APPEALS
        if method == "POST":
            appeal = {
                "id": new_id("appeal"),
                "agent_id": body.get("agent_id"),
                "opened_by_id": uid("user-demo"),
                "task_id": body.get("task_id"),
                "verification_id": None,
                "anomaly_id": None,
                "reason": body.get("reason") or "Демо-апелляция",
                "evidence": body.get("evidence") or {},
                "status": "open",
                "resolution": "",
                "resolved_by_id": None,
                "resolved_at": None,
                "created_at": now(),
            }
            APPEALS.append(appeal)
            return 201, appeal
    match = re.fullmatch(r"/appeals/([^/]+)/resolve", path)
    if match:
        appeal = next((item for item in APPEALS if item["id"] == match.group(1)), None)
        if not appeal:
            return 404, {"error": {"message": "Appeal not found", "code": "not_found"}}
        appeal["status"] = "accepted" if body.get("accept") else "rejected"
        appeal["resolved_at"] = now()
        return 200, appeal
    match = re.fullmatch(r"/anomalies/([^/]+)/resolve", path)
    if match:
        anomaly = next((item for item in ANOMALIES if item["id"] == match.group(1)), None)
        if not anomaly:
            return 404, {"error": {"message": "Anomaly not found", "code": "not_found"}}
        anomaly["status"] = "confirmed" if body.get("confirm") else "dismissed"
        anomaly["resolved_at"] = now()
        return 200, anomaly

    if path == "/integrations":
        if method == "GET":
            return 200, INTEGRATIONS
        if method == "POST":
            integration = {
                "id": new_id("integration"),
                "owner_id": uid("user-demo"),
                "slug": body.get("slug") or f"integration-{uuid.uuid4().hex[:6]}",
                "name": body.get("name") or "New integration",
                "summary": body.get("summary") or "Демо-интеграция.",
                "description": body.get("description") or "",
                "kind": body.get("kind") or "http",
                "protocol": body.get("protocol") or "https",
                "base_url": body.get("base_url") or "https://example.demo",
                "docs_url": None,
                "manifest": body.get("manifest") or {},
                "capabilities": body.get("capabilities") or [],
                "is_public": True,
                "is_verified": False,
                "last_checked_at": None,
                "last_status": None,
                "last_latency_ms": None,
                "last_error": None,
                "check_count": 0,
                "failure_count": 0,
                "created_at": now(),
            }
            INTEGRATIONS.append(integration)
            return 201, integration
    match = re.fullmatch(r"/integrations/([^/]+)", path)
    if match and method == "DELETE":
        INTEGRATIONS[:] = [item for item in INTEGRATIONS if item["id"] != match.group(1)]
        return 200, {"detail": "deleted"}
    match = re.fullmatch(r"/integrations/([^/]+)/probe", path)
    if match:
        integration = next((item for item in INTEGRATIONS if item["id"] == match.group(1)), None)
        if not integration:
            return 404, {"error": {"message": "Integration not found", "code": "not_found"}}
        integration["last_checked_at"] = now()
        integration["last_status"] = "ok"
        integration["last_latency_ms"] = 73
        return 200, integration
    if path == "/ecosystem/templates":
        runtime = query.get("runtime", [""])[0]
        return 200, [item for item in TEMPLATES if not runtime or item["runtime"] == runtime]
    match = re.fullmatch(r"/ecosystem/templates/([^/]+)", path)
    if match:
        template = next((item for item in TEMPLATES if item["slug"] == match.group(1)), None)
        if not template:
            return 404, {"error": {"message": "Template not found", "code": "not_found"}}
        return 200, template
    if path == "/developer/portal":
        return 200, {
            "agents": [{
                "agent_id": agent["id"],
                "name": agent["name"],
                "slug": agent["slug"],
                "status": agent["status"],
                "current_version": agent["current_version"],
                "last_check": {"status": "passed", "score": 100, "finished_at": ago(3600)},
                "last_negative_check": None,
            } for agent in list(AGENTS.values())[:6]],
            "agents_total": len(AGENTS),
            "agents_ready": sum(1 for agent in AGENTS.values() if agent["status"] == "published"),
            "templates": len(TEMPLATES),
            "integrations": len(INTEGRATIONS),
        }
    if path == "/ecosystem/stats":
        return 200, {
            "agents": {"total": len(AGENTS), "by_status": {"published": sum(1 for agent in AGENTS.values() if agent["status"] == "published")}},
            "checks": {"total": 1420, "by_status": {"passed": 1388, "failed": 32}},
            "integrations": {"total": len(INTEGRATIONS), "by_kind": {"llm": 1, "ci": 1, "knowledge": 1}},
            "templates": len(TEMPLATES),
            "tasks": len(TASKS),
        }

    return 404, {"error": {"message": f"Demo endpoint not implemented: {method} {path}", "code": "not_found"}}


def create_task_from_agent(agent: dict, body: dict) -> dict:
    step = {
        "key": "standalone",
        "name": body.get("name") or "Standalone demo task",
        "input_payload": body.get("input_payload") or body,
        "required_capabilities": [agent["capabilities"][0]["capability_key"]],
    }
    task = make_task(step, agent)
    output = step_output(step)
    task["status"] = "succeeded"
    task["output_payload"] = output
    task["result_hash"] = hashlib.sha256(json.dumps(output, sort_keys=True).encode()).hexdigest()
    task["finished_at"] = now()
    task["started_at"] = now()
    task["updated_at"] = now()
    add_task_event(task, "task.succeeded", "Демо-worker мгновенно вернул результат.")
    agent["completed_tasks"] += 1
    return task


def verification(task: dict) -> dict:
    return {
        "id": new_id("check"),
        "task_id": task["id"],
        "agent_id": task["agent_id"],
        "method": "auto_test",
        "status": "passed",
        "weight": 1.0,
        "passed": True,
        "score": 0.96,
        "details": {"demo": True},
        "error": None,
        "verifier_id": None,
        "verifier_agent_id": None,
        "duration_ms": 42,
        "created_at": now(),
        "finished_at": now(),
    }


def compatibility(agent: dict) -> dict:
    return {
        "id": new_id("compat"),
        "agent_id": agent["id"],
        "version_id": agent["versions"][0]["id"],
        "requested_by": uid("user-demo"),
        "status": "passed",
        "is_negative": False,
        "score": 100,
        "passed_count": 4,
        "failed_count": 0,
        "checks": [
            {"kind": "schema", "status": "passed", "message": "Вход соответствует схеме.", "details": {}},
            {"kind": "http", "status": "passed", "message": "Endpoint отвечает.", "details": {}},
            {"kind": "sandbox", "status": "passed", "message": "Sandbox политика соблюдена.", "details": {}},
            {"kind": "mcp", "status": "passed", "message": "MCP tools доступны.", "details": {}},
        ],
        "sample_input": {"prompt": "demo"},
        "sample_output": {"status": "ok"},
        "error": None,
        "duration_ms": 180,
        "finished_at": now(),
        "created_at": now(),
    }


def agent_trust(agent: dict) -> dict:
    return {
        "agent_id": agent["id"],
        "agent_name": agent["name"],
        "reputation_score": agent["reputation_score"],
        "is_verified": agent["is_verified"],
        "completed_tasks": agent["completed_tasks"],
        "failed_tasks": agent["failed_tasks"],
        "rating": rating(agent),
        "verdicts": {"verified": agent["completed_tasks"], "rejected": agent["failed_tasks"]},
        "capabilities": [{
            "id": uid(f"trust-{agent['id']}-{cap['capability_key']}"),
            "key": cap["capability_key"],
            "name": cap["capability_key"].replace(".", " ").title(),
            "declared_level": cap["declared_level"],
            "verified_level": cap["verified_level"],
            "verified_at": cap["verified_at"],
            "trust_level": "verified",
        } for cap in agent["capabilities"]],
        "open_anomalies": 0,
        "open_appeals": 0,
        "reputation": reputation(agent),
    }


def reputation(agent: dict) -> dict:
    return {
        "agent_id": agent["id"],
        "reputation_score": agent["reputation_score"],
        "formula_score": agent["reputation_score"],
        "positive": agent["completed_tasks"],
        "negative": agent["failed_tasks"],
        "by_source": {"verification": {"count": agent["completed_tasks"], "delta": agent["completed_tasks"] * 0.1}},
        "events": [],
        "verified_results": agent["completed_tasks"],
    }


def rating(agent: dict) -> dict:
    return {
        "agent_id": agent["id"],
        "reviews": max(1, agent["completed_tasks"] // 20),
        "average_rating": round(4.5 + (agent["reputation_score"] % 5) / 10, 2),
        "confirmed_results": agent["completed_tasks"],
        "distribution": {"5": 78, "4": 18, "3": 3, "2": 1, "1": 0},
    }


class DemoHandler(BaseHTTPRequestHandler):
    server_version = "AgentCivilizationDemo/0.2"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt: str, *args: object) -> None:
        if args and str(args[0]).startswith("4"):
            super().log_message(fmt, *args)

    def do_GET(self) -> None:
        self.handle_request("GET")

    def do_POST(self) -> None:
        self.handle_request("POST")

    def do_PATCH(self) -> None:
        self.handle_request("PATCH")

    def do_PUT(self) -> None:
        self.handle_request("PUT")

    def do_DELETE(self) -> None:
        self.handle_request("DELETE")

    def handle_request(self, method: str) -> None:
        parsed = urlsplit(self.path)
        path = unquote(parsed.path)
        query = parse_qs(parsed.query)
        body = self.read_body()

        if path in {"/mcp", "/api/v1/mcp"}:
            status, payload = mcp_response(body)
            if payload is None:
                self.send_response(status)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
            else:
                self.send_json(status, payload)
            return

        if path.startswith("/generated/"):
            if method != "GET":
                self.send_json(405, {"error": {"message": "Method not allowed", "code": "method_not_allowed"}})
                return
            self.serve_generated(path)
            return

        if path.startswith("/api/v1/"):
            api_path = path[len("/api/v1"):]
            try:
                with LOCK:
                    status, payload = dispatch(method, api_path, query, body)
            except Exception as exc:  # pragma: no cover - defensive
                status, payload = 500, {"error": {"message": str(exc), "code": "demo_error"}}
            if status == 204 or payload is None:
                self.send_response(status)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Content-Length", "0")
                self.end_headers()
            else:
                self.send_json(status, payload)
            return

        if method != "GET":
            self.send_json(405, {"error": {"message": "Method not allowed", "code": "method_not_allowed"}})
            return
        self.serve_static(path)

    def read_body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        raw = self.rfile.read(length)
        try:
            value = json.loads(raw)
            return value if isinstance(value, dict) else {"value": value}
        except json.JSONDecodeError:
            return {}

    def send_json(self, status: int, payload: object) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def serve_static(self, path: str) -> None:
        rel = path.lstrip("/") or "index.html"
        candidate = (self.static_dir / rel).resolve()
        try:
            candidate.relative_to(self.static_dir.resolve())
        except ValueError:
            self.send_error(403)
            return
        if candidate.is_dir():
            candidate = candidate / "index.html"
        if not candidate.is_file():
            if "." in Path(rel).name:
                self.send_error(404)
                return
            candidate = self.static_dir / "index.html"
        if not candidate.is_file():
            self.send_json(404, {"error": {"message": "Frontend build not found. Run: cd frontend && npm run build", "code": "no_build"}})
            return
        data = candidate.read_bytes()
        content_type = mimetypes.guess_type(candidate.name)[0] or "application/octet-stream"
        if candidate.suffix == ".html":
            content_type = "text/html; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def serve_generated(self, path: str) -> None:
        parts = [part for part in path.split("/") if part]
        if len(parts) < 2:
            self.send_json(404, {"error": {"message": "Generated site not found", "code": "not_found"}})
            return
        with LOCK:
            site = GENERATED_SITES.get(parts[1])
        if site is None:
            self.send_json(404, {"error": {"message": "Generated site not found. Generate one in /studio.", "code": "not_found"}})
            return
        filename = "/".join(parts[2:]) or "index.html"
        content = site.files.get(filename)
        if content is None:
            self.send_json(404, {"error": {"message": f"Generated file not found: {filename}", "code": "not_found"}})
            return
        content_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
        if filename.endswith(".html"):
            content_type = "text/html; charset=utf-8"
        elif filename.endswith(".css"):
            content_type = "text/css; charset=utf-8"
        elif filename.endswith(".json"):
            content_type = "application/json; charset=utf-8"
        data = content.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)


def lan_addresses() -> list[str]:
    """Best-effort LAN IPv4 detection for the opt-in --lan mode."""
    found: list[str] = []
    for target in ("8.8.8.8", "1.1.1.1"):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
                probe.connect((target, 80))
                found.append(probe.getsockname()[0])
        except OSError:
            pass
    try:
        found.extend(info[4][0] for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET))
    except OSError:
        pass

    addresses: list[str] = []
    for address in found:
        if address.startswith("127.") or address == "0.0.0.0" or address in addresses:
            continue
        addresses.append(address)
    return addresses


def main() -> None:
    parser = argparse.ArgumentParser(description="Agent Civilization Termux demo server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--static", type=Path, default=DEFAULT_STATIC)
    args = parser.parse_args()

    bootstrap()
    DemoHandler.static_dir = args.static
    server = ThreadingHTTPServer((args.host, args.port), DemoHandler)
    print("Agent Civilization · Termux demo")
    if args.host in {"0.0.0.0", "::"}:
        print(f"  Local:  http://127.0.0.1:{args.port}/")
        addresses = lan_addresses()
        if addresses:
            for address in addresses:
                print(f"  LAN:    http://{address}:{args.port}/")
            print("  Device: open a LAN URL on another device in the same Wi-Fi network")
        else:
            print("  LAN:    IP not detected; check `ifconfig` or `ip addr`")
    else:
        print(f"  URL:    http://{args.host}:{args.port}/")
    print(f"  Login:  {DEMO_EMAIL} / {DEMO_PASSWORD} (auto-login)")
    print(f"  Static: {args.static}")
    print("  API:    in-memory · simulated DAG executor · zero dependencies")
    print("  Stop:   Ctrl+C")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping demo…")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
