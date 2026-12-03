"""Deterministic, dependency-free site generator for the Agent Civilization demo.

The generator turns a short brief into a real static site (HTML + CSS + build
manifest).  It is intentionally template-based: no network, no model calls, no
third-party packages.  The manifest is consumed by ``public/site-builder/swarm-player.js``
to animate the build over the finished page.
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any


def _esc(value: str) -> str:
    return html.escape(str(value), quote=True)


def _rgba(hex_color: str, alpha: float) -> str:
    value = hex_color.lstrip("#")
    if len(value) == 3:
        value = "".join(ch * 2 for ch in value)
    r, g, b = (int(value[i : i + 2], 16) for i in (0, 2, 4))
    return f"rgba({r}, {g}, {b}, {alpha:.2f})"


THEMES: list[dict[str, str]] = [
    {
        "name": "Emerald Circuit",
        "bg": "#05070d",
        "surface": "#0c1522",
        "surface2": "#101d2e",
        "text": "#e8eefc",
        "muted": "#9fb1c8",
        "dim": "#6f8198",
        "accent": "#6ee7b7",
        "accent2": "#60a5fa",
        "warm": "#fbbf24",
        "line": "rgba(148, 163, 184, 0.17)",
        "ink": "#04111b",
        "scheme": "dark",
    },
    {
        "name": "Amber Atelier",
        "bg": "#f5f0e6",
        "surface": "#fffdf8",
        "surface2": "#efe7d8",
        "text": "#1c1a16",
        "muted": "#6f6658",
        "dim": "#8d8272",
        "accent": "#b45309",
        "accent2": "#0f766e",
        "warm": "#d97706",
        "line": "rgba(28, 26, 22, 0.13)",
        "ink": "#fffdf8",
        "scheme": "light",
    },
    {
        "name": "Indigo Relay",
        "bg": "#070816",
        "surface": "#11122a",
        "surface2": "#181a38",
        "text": "#f0edff",
        "muted": "#aaa4d0",
        "dim": "#7c77a6",
        "accent": "#a78bfa",
        "accent2": "#22d3ee",
        "warm": "#f9a8d4",
        "line": "rgba(167, 139, 250, 0.18)",
        "ink": "#100a2a",
        "scheme": "dark",
    },
    {
        "name": "Porcelain Mint",
        "bg": "#edf5f1",
        "surface": "#ffffff",
        "surface2": "#dfeee7",
        "text": "#12221c",
        "muted": "#587067",
        "dim": "#7c9288",
        "accent": "#0f766e",
        "accent2": "#0369a1",
        "warm": "#b45309",
        "line": "rgba(18, 34, 28, 0.12)",
        "ink": "#ffffff",
        "scheme": "light",
    },
    {
        "name": "Coral Signal",
        "bg": "#0d0809",
        "surface": "#1a1113",
        "surface2": "#25161a",
        "text": "#ffeef0",
        "muted": "#c8a3a9",
        "dim": "#947177",
        "accent": "#fb7185",
        "accent2": "#fbbf24",
        "warm": "#f97316",
        "line": "rgba(251, 113, 133, 0.18)",
        "ink": "#27070d",
        "scheme": "dark",
    },
]


INDUSTRIES: dict[str, dict[str, Any]] = {
    "saas": {
        "brand": {"ru": "Nova", "en": "Nova"},
        "label": {"ru": "SaaS-платформа", "en": "SaaS platform"},
        "kicker": {"ru": "ОПЕРАЦИОННАЯ СИСТЕМА ДЛЯ КОМАНД", "en": "THE OPERATING SYSTEM FOR MODERN TEAMS"},
        "title": {"ru": "Меньше шума.\nБольше результата.", "en": "Less noise.\nMore momentum."},
        "lede": {
            "ru": "Один спокойный рабочий стол для задач, данных и решений. Меньше рутины — больше движения вперёд.",
            "en": "One calm workspace for tasks, data and decisions. Less busywork, more momentum.",
        },
        "stats": {
            "ru": [("12k+", "команд"), ("4.9/5", "рейтинг"), ("99.98%", "uptime")],
            "en": [("12k+", "teams"), ("4.9/5", "rating"), ("99.98%", "uptime")],
        },
        "features": {
            "ru": [
                ("Умная маршрутизация", "Задачи сами находят нужного человека, а не наоборот."),
                ("Живые метрики", "Один экран вместо десяти вкладок и утренних созвонов."),
                ("Спокойные интеграции", "Подключение за пару минут, без сюрпризов в проде."),
            ],
            "en": [
                ("Smart routing", "Work finds the right person instead of the other way around."),
                ("Live metrics", "One screen instead of ten tabs and a morning stand-up."),
                ("Calm integrations", "Connect in minutes, without production surprises."),
            ],
        },
        "quote": {
            "ru": "Мы перестали собирать статусы вручную. Теперь команда просто видит, что происходит.",
            "en": "We stopped collecting status updates by hand. The team just sees what is happening.",
        },
        "quote_by": {"ru": "Майя Чен · VP Engineering, Northstar", "en": "Maya Chen · VP Engineering, Northstar"},
    },
    "ai": {
        "brand": {"ru": "Synapse", "en": "Synapse"},
        "label": {"ru": "AI-оркестрация", "en": "AI orchestration"},
        "kicker": {"ru": "РОЙ АГЕНТОВ ДЛЯ СЛОЖНЫХ ЗАДАЧ", "en": "A SWARM FOR COMPLEX WORK"},
        "title": {"ru": "Рой агентов.\nОдин результат.", "en": "A swarm of agents.\nOne outcome."},
        "lede": {
            "ru": "Планировщик, исследователь, сборщик и ревьюер работают параллельно. Вы видите каждый шаг и итоговый артефакт.",
            "en": "Planner, researcher, builder and reviewer work in parallel. You see every step and the final artifact.",
        },
        "stats": {
            "ru": [("19", "агентов в рое"), ("3.2×", "быстрее"), ("100%", "трассировка")],
            "en": [("19", "agents in swarm"), ("3.2×", "faster"), ("100%", "traceable")],
        },
        "features": {
            "ru": [
                ("План как граф", "Каждая задача раскладывается на проверяемые шаги."),
                ("Параллельные ветки", "Исследование, дизайн и код не ждут друг друга."),
                ("Полный след", "Видно, какой агент что сделал и почему."),
            ],
            "en": [
                ("Plan as a graph", "Every task becomes a set of verifiable steps."),
                ("Parallel branches", "Research, design and code do not wait for each other."),
                ("Full trail", "See which agent did what, and why."),
            ],
        },
        "quote": {
            "ru": "Впервые сложная задача не выглядит как чёрный ящик. Видно каждый шаг роя.",
            "en": "For the first time, complex work is not a black box. You can see every step of the swarm.",
        },
        "quote_by": {"ru": "Илья Воронов · CTO, Fieldline", "en": "Ilya Voronov · CTO, Fieldline"},
    },
    "cafe": {
        "brand": {"ru": "Kissa", "en": "Kissa"},
        "label": {"ru": "Кофейня", "en": "Coffee shop"},
        "kicker": {"ru": "ОБЖАРКА МАЛЫМИ ПАРТИЯМИ · СЕЗОННОЕ МЕНЮ", "en": "SMALL-BATCH ROAST · SEASONAL MENU"},
        "title": {"ru": "Тишина\nв каждой чашке.", "en": "Coffee,\nslowed down."},
        "lede": {
            "ru": "Обжарка малыми партиями, сезонное меню и место, где хочется остаться на второй круг.",
            "en": "Small-batch roasting, a seasonal menu, and a room that makes you want to stay for one more cup.",
        },
        "stats": {
            "ru": [("6", "сортов недели"), ("4.9", "рейтинг гостей"), ("12", "минут до чашки")],
            "en": [("6", "weekly roasts"), ("4.9", "guest rating"), ("12", "minutes to a cup")],
        },
        "features": {
            "ru": [
                ("Сезонное меню", "Меняем зерно и десерты каждые несколько недель."),
                ("Обжарка на месте", "Небольшие партии, свежий аромат и честный вкус."),
                ("Тихий зал", "Мягкий свет, много дерева и никакой спешки."),
            ],
            "en": [
                ("Seasonal menu", "We rotate beans and pastries every few weeks."),
                ("Roasted in-house", "Small batches, fresh aroma, honest flavour."),
                ("A quiet room", "Soft light, warm wood, and no rush."),
            ],
        },
        "quote": {
            "ru": "Здесь не пытаются удивить. Здесь просто очень хорошо делают кофе.",
            "en": "They are not trying to impress you. They are just very good at coffee.",
        },
        "quote_by": {"ru": "Аня Мори · основатель Kissa", "en": "Anya Mori · founder, Kissa"},
    },
    "studio": {
        "brand": {"ru": "Atelier", "en": "Atelier"},
        "label": {"ru": "Креативная студия", "en": "Creative studio"},
        "kicker": {"ru": "СТРАТЕГИЯ · ДИЗАЙН · КОД", "en": "STRATEGY · DESIGN · CODE"},
        "title": {"ru": "Идеи,\nкоторым тесно\nв шаблоне.", "en": "Ideas that\nrefuse the\ntemplate."},
        "lede": {
            "ru": "Небольшая команда, которая собирает сайты и продукты с характером — от первого наброска до продакшена.",
            "en": "A small team building sites and products with a point of view — from first sketch to production.",
        },
        "stats": {
            "ru": [("48", "проектов"), ("9", "лет"), ("3", "человека в ядре")],
            "en": [("48", "projects"), ("9", "years"), ("3", "core people")],
        },
        "features": {
            "ru": [
                ("Стратегия", "Находим угол зрения, который отличает проект от остальных."),
                ("Дизайн", "Типографика, ритм и детали, которые хочется рассматривать."),
                ("Код", "Быстрые интерфейсы без лишних зависимостей и сюрпризов."),
            ],
            "en": [
                ("Strategy", "We find the angle that makes the work feel unlike everything else."),
                ("Design", "Type, rhythm and details you want to look at twice."),
                ("Code", "Fast interfaces without unnecessary dependencies or surprises."),
            ],
        },
        "quote": {
            "ru": "Они не приносят три варианта одного и того же. Они приносят один, но точный.",
            "en": "They do not bring three versions of the same thing. They bring one that is right.",
        },
        "quote_by": {"ru": "Лена Ким · креативный директор", "en": "Lena Kim · creative director"},
    },
    "shop": {
        "brand": {"ru": "Forma", "en": "Forma"},
        "label": {"ru": "Магазин", "en": "Shop"},
        "kicker": {"ru": "ЛИМИТИРОВАННЫЕ СЕРИИ · ЧЕСТНЫЕ МАТЕРИАЛЫ", "en": "LIMITED RUNS · HONEST MATERIALS"},
        "title": {"ru": "Вещи,\nкоторые остаются.", "en": "Things worth\nkeeping."},
        "lede": {
            "ru": "Небольшие серии предметов для дома и себя. Без сезонной гонки, с вниманием к материалу и форме.",
            "en": "Small runs of objects for home and self. No seasonal race, just attention to material and form.",
        },
        "stats": {
            "ru": [("24", "предмета"), ("100%", "натуральные материалы"), ("7", "стран доставки")],
            "en": [("24", "objects"), ("100%", "natural materials"), ("7", "countries shipped")],
        },
        "features": {
            "ru": [
                ("Лимитированные серии", "Каждая вещь выпускается небольшим тиражом."),
                ("Честные материалы", "Дерево, лён, керамика и ничего лишнего."),
                ("Бережная доставка", "Упаковка без пластика и с отслеживанием."),
            ],
            "en": [
                ("Limited runs", "Every object is produced in a small batch."),
                ("Honest materials", "Wood, linen, ceramic — nothing extra."),
                ("Careful delivery", "Plastic-free packaging with tracking."),
            ],
        },
        "quote": {
            "ru": "Купил одну вещь три года назад. Она до сих пор выглядит лучше новой.",
            "en": "I bought one piece three years ago. It still looks better than new.",
        },
        "quote_by": {"ru": "Марк Аслан · постоянный клиент", "en": "Mark Aslan · returning customer"},
    },
    "fitness": {
        "brand": {"ru": "Pulse", "en": "Pulse"},
        "label": {"ru": "Фитнес-студия", "en": "Fitness studio"},
        "kicker": {"ru": "ПЕРСОНАЛЬНЫЙ ПЛАН · ЖИВЫЕ ТРЕНИРОВКИ", "en": "PERSONAL PLAN · LIVE SESSIONS"},
        "title": {"ru": "Сильнее\nкаждый день.", "en": "Stronger,\nevery day."},
        "lede": {
            "ru": "Тренировки, которые подстраиваются под ваш ритм. Без криков, хаоса и одинаковых планов для всех.",
            "en": "Training that adapts to your rhythm. No shouting, no chaos, no one-size-fits-all plans.",
        },
        "stats": {
            "ru": [("8", "тренеров"), ("1:1", "формат"), ("92%", "возвращаются")],
            "en": [("8", "coaches"), ("1:1", "format"), ("92%", "come back")],
        },
        "features": {
            "ru": [
                ("Персональный план", "Собираем программу под цель, график и уровень."),
                ("Живые тренировки", "Небольшие группы, внимание к технике."),
                ("Видимый прогресс", "Понятные метрики без токсичной гонки."),
            ],
            "en": [
                ("A personal plan", "Built around your goal, schedule and level."),
                ("Live sessions", "Small groups, real attention to technique."),
                ("Visible progress", "Clear metrics without the toxic race."),
            ],
        },
        "quote": {
            "ru": "Впервые зал не пугает. Приходишь, делаешь своё, уходишь с ясной головой.",
            "en": "For the first time the gym does not feel intimidating. You come in, do your work, leave clear-headed.",
        },
        "quote_by": {"ru": "Соня Ривера · участница", "en": "Sonia Rivera · member"},
    },
}


PREFERRED_THEMES: dict[str, list[int]] = {
    "saas": [0, 2],
    "ai": [2, 0],
    "cafe": [1, 4],
    "studio": [4, 3],
    "shop": [3, 1],
    "fitness": [0, 4],
}


KEYWORDS: dict[str, tuple[tuple[str, int], ...]] = {
    "saas": (
        ("saas", 3),
        ("platform", 2),
        ("платформ", 2),
        ("dashboard", 3),
        ("дашборд", 3),
        ("analytics", 3),
        ("аналитик", 3),
        ("crm", 3),
        ("workspace", 2),
        ("рабоч", 1),
        ("teams", 1),
        ("команд", 1),
    ),
    "ai": (
        ("ai", 4),
        ("ии", 4),
        ("agent", 3),
        ("агент", 3),
        ("llm", 4),
        ("нейросет", 3),
        ("neural", 3),
        ("automation", 2),
        ("автоматизац", 2),
        ("swarm", 3),
        ("рой", 3),
    ),
    "cafe": (
        ("coffee", 4),
        ("cafe", 4),
        ("кофе", 4),
        ("кафе", 4),
        ("restaurant", 3),
        ("ресторан", 3),
        ("bakery", 3),
        ("пекарн", 3),
        ("bar", 1),
        ("чай", 2),
        ("tea", 2),
    ),
    "studio": (
        ("portfolio", 4),
        ("портфолио", 4),
        ("design", 3),
        ("дизайн", 3),
        ("studio", 1),
        ("студи", 1),
        ("agency", 3),
        ("агентство", 3),
        ("creative", 3),
        ("фотограф", 3),
        ("photograph", 3),
    ),
    "shop": (
        ("shop", 3),
        ("store", 3),
        ("магазин", 4),
        ("boutique", 3),
        ("бутик", 3),
        ("ecommerce", 3),
        ("e-commerce", 3),
        ("товар", 2),
        ("merch", 3),
        ("одежд", 3),
        ("ceramic", 4),
        ("керамик", 4),
    ),
    "fitness": (
        ("fitness", 4),
        ("фитнес", 4),
        ("gym", 4),
        ("зал", 2),
        ("yoga", 4),
        ("йога", 4),
        ("workout", 4),
        ("трениров", 3),
        ("trainer", 3),
        ("тренер", 3),
        ("sport", 3),
        ("спорт", 3),
    ),
}


AGENTS: dict[str, dict[str, str]] = {
    "task-planner": {"name": "Task Planner", "color": "#6ee7b7"},
    "demo-ux-architect": {"name": "Demo UX Architect", "color": "#60a5fa"},
    "polyglot-nexus": {"name": "Polyglot Nexus", "color": "#c084fc"},
    "data-oracle": {"name": "Data Oracle", "color": "#fbbf24"},
    "code-reviewer": {"name": "Code Reviewer", "color": "#fb7185"},
}


COPY: dict[str, dict[str, Any]] = {
    "ru": {
        "nav": ["Возможности", "Как это работает", "Кейсы", "Контакты"],
        "cta": "Начать",
        "cta2": "Смотреть",
        "status": "ОНЛАЙН",
        "features_kicker": "ЧТО ВЫ ПОЛУЧАЕТЕ",
        "features_title": "Всё в одном месте.",
        "workflow_kicker": "КАК ЭТО РАБОТАЕТ",
        "workflow_title": "От первого клика до результата.",
        "showcase_kicker": "ЖИВОЕ ПРЕВЬЮ",
        "showcase_title": "Продукт, который уже хочется трогать.",
        "quote_kicker": "ИЗ ПРАКТИКИ",
        "footer_note": "Сгенерировано роем Agent Civilization по промпту.",
        "steps": [
            ("Опишите цель", "Короткий бриф превращается в понятный план и структуру страницы."),
            ("Агенты собирают план", "Дизайн, контент и интерфейс собираются параллельно и проверяются."),
            ("Получите результат", "Готовая страница, манифест сборки и анимация роя."),
        ],
        "brief_label": "БРИФ",
        "live": "LIVE",
        "run": "СБОРКА",
        "ready": "ГОТОВО",
        "preview": "ПРЕВЬЮ",
        "generated_note": "Сгенерировано из брифа",
        "cta_title": "Соберём ваш сайт?",
        "cta_text": "Опишите идею — остальное соберёт рой. Без макетов, созвонов и долгих согласований.",
    },
    "en": {
        "nav": ["Features", "How it works", "Stories", "Contact"],
        "cta": "Get started",
        "cta2": "See live",
        "status": "LIVE",
        "features_kicker": "WHAT YOU GET",
        "features_title": "Everything in one place.",
        "workflow_kicker": "HOW IT WORKS",
        "workflow_title": "From first click to shipped.",
        "showcase_kicker": "LIVE PREVIEW",
        "showcase_title": "A product that feels finished.",
        "quote_kicker": "FROM THE FIELD",
        "footer_note": "Generated from a prompt by the Agent Civilization swarm.",
        "steps": [
            ("Describe the goal", "A short brief becomes a clear plan and page structure."),
            ("Agents assemble the plan", "Design, content and interface are built in parallel and reviewed."),
            ("Get the result", "A finished page, a build manifest and a swarm animation."),
        ],
        "brief_label": "BRIEF",
        "live": "LIVE",
        "run": "BUILD",
        "ready": "READY",
        "preview": "PREVIEW",
        "generated_note": "Generated from brief",
        "cta_title": "Let's build your site.",
        "cta_text": "Describe the idea — the swarm builds the rest. No mockups, no long approval calls.",
    },
}


LAYOUT_LABELS = {
    "landing": {"ru": "лендинг", "en": "landing"},
    "dashboard": {"ru": "дашборд", "en": "dashboard"},
    "commerce": {"ru": "витрина", "en": "storefront"},
}


def _detect_language(prompt: str) -> str:
    return "ru" if re.search(r"[А-Яа-яЁё]", prompt) else "en"


def _contains_keyword(text: str, word: str) -> bool:
    if not word:
        return False
    cyrillic = bool(re.search(r"[А-Яа-яЁё]", word))
    if len(word) <= (3 if cyrillic else 4):
        pattern = rf"(?<![a-zа-яё0-9]){re.escape(word)}(?![a-zа-яё0-9])"
        return re.search(pattern, text) is not None
    return word in text


def _detect_industry(prompt: str) -> str:
    lowered = prompt.lower()
    best = ("saas", 0)
    for slug, weighted in KEYWORDS.items():
        score = sum(weight for word, weight in weighted if _contains_keyword(lowered, word))
        if score > best[1]:
            best = (slug, score)
    return best[0]


def _detect_layout(prompt: str, industry: str) -> str:
    lowered = prompt.lower()
    if industry == "shop" or any(word in lowered for word in ("storefront", "витрин", "магазин", "shop", "каталог", "catalog")):
        return "commerce"
    if any(
        word in lowered
        for word in (
            "dashboard",
            "дашборд",
            "analytics",
            "аналитик",
            "crm",
            "admin",
            "админ",
            "panel",
            "панель",
            "workspace",
            "рабоч",
        )
    ):
        return "dashboard"
    return "landing"


def _clean_brief(prompt: str) -> str:
    text = re.sub(r"\s+", " ", prompt).strip()
    text = re.sub(
        r"^(?:пожалуйста[,\s]+)?(?:сделай|создай|сгенерируй|сверстай|build|create|make|design|generate)\s+(?:мне\s+)?"
        r"(?:сайт|лендинг|страницу|website|landing page|site|page)?\s*(?:для|for|of|about|про)?\s*",
        "",
        text,
        flags=re.IGNORECASE,
    )
    return text.strip(" .,:;—-") or prompt.strip()


def _brand_from_prompt(prompt: str, industry: str, lang: str) -> str:
    quoted = re.search(r"[\"«“]([^\"»”]{2,28})[\"»”]", prompt)
    if quoted:
        return quoted.group(1).strip()
    return INDUSTRIES[industry]["brand"][lang]


def _theme_for(prompt: str, industry: str) -> dict[str, str]:
    choices = PREFERRED_THEMES.get(industry, list(range(len(THEMES))))
    digest = hashlib.sha256(f"{industry}:{prompt}".encode()).digest()
    return THEMES[choices[digest[0] % len(choices)]]


def _event(
    seq: int,
    agent_slug: str,
    action: str,
    label: str,
    selector: str,
    file: str,
) -> dict[str, Any]:
    agent = AGENTS[agent_slug]
    return {
        "seq": seq,
        "agent": agent_slug,
        "agent_name": agent["name"],
        "color": agent["color"],
        "action": action,
        "label": label,
        "selector": f'[data-build="{selector}"]',
        "file": file,
        "duration": 460 + (seq % 4) * 90,
    }


def _build_manifest(
    site_id: str,
    prompt: str,
    brief: str,
    lang: str,
    industry: str,
    layout: str,
    brand: str,
    title: str,
    theme: dict[str, str],
    files: dict[str, str],
) -> dict[str, Any]:
    events = [
        _event(1, "task-planner", "plan", "Собирает каркас страницы" if lang == "ru" else "Builds the page skeleton", "nav", "index.html"),
        _event(2, "demo-ux-architect", "hero", "Пишет первый экран" if lang == "ru" else "Writes the first screen", "hero", "index.html"),
        _event(3, "polyglot-nexus", "visual", "Рисует интерфейс продукта" if lang == "ru" else "Draws the product interface", "hero-art", "styles.css"),
        _event(4, "data-oracle", "data", "Добавляет живые метрики" if lang == "ru" else "Adds live metrics", "stats", "index.html"),
        _event(5, "demo-ux-architect", "layout", "Раскладывает возможности" if lang == "ru" else "Lays out the features", "features", "styles.css"),
        _event(6, "task-planner", "flow", "Строит сценарий работы" if lang == "ru" else "Builds the workflow", "workflow", "index.html"),
        _event(7, "polyglot-nexus", "panel", "Собирает live-панель" if lang == "ru" else "Assembles the live panel", "showcase", "index.html"),
        _event(8, "code-reviewer", "review", "Проверяет контраст и доступность" if lang == "ru" else "Checks contrast and accessibility", "quote", "review.md"),
        _event(9, "demo-ux-architect", "cta", "Собирает финальный призыв" if lang == "ru" else "Builds the final call to action", "cta", "index.html"),
        _event(10, "code-reviewer", "ship", "Публикует превью" if lang == "ru" else "Ships the preview", "footer", "build.json"),
    ]
    return {
        "version": 1,
        "id": site_id,
        "prompt": prompt,
        "brief": brief,
        "language": lang,
        "industry": industry,
        "industry_label": INDUSTRIES[industry]["label"][lang],
        "layout": layout,
        "brand": brand,
        "title": title,
        "theme": {
            "name": theme["name"],
            "bg": theme["bg"],
            "surface": theme["surface"],
            "text": theme["text"],
            "accent": theme["accent"],
            "accent2": theme["accent2"],
        },
        "files": [{"path": path, "bytes": len(content.encode("utf-8"))} for path, content in files.items()],
        "events": events,
        "preview": f"/generated/{site_id}/",
        "created_at": datetime.now(UTC).isoformat(),
    }


def _theme_root(theme: dict[str, str]) -> str:
    return f""":root{{
  color-scheme: {theme['scheme']};
  --bg: {theme['bg']};
  --surface: {theme['surface']};
  --surface-2: {theme['surface2']};
  --text: {theme['text']};
  --muted: {theme['muted']};
  --dim: {theme['dim']};
  --accent: {theme['accent']};
  --accent-2: {theme['accent2']};
  --warm: {theme['warm']};
  --line: {theme['line']};
  --ink: {theme['ink']};
  --accent-soft: {_rgba(theme['accent'], 0.13)};
  --accent-2-soft: {_rgba(theme['accent2'], 0.13)};
  --nav-bg: {_rgba(theme['bg'], 0.86)};
  --font: "Avenir Next", "Segoe UI", Inter, system-ui, -apple-system, sans-serif;
  --mono: "SFMono-Regular", "JetBrains Mono", "Cascadia Code", ui-monospace, monospace;
  --max: 1180px;
}}"""


STATIC_CSS = r"""
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{
  margin:0;
  background:
    radial-gradient(900px 620px at 8% -8%, var(--accent-soft), transparent 64%),
    radial-gradient(760px 520px at 94% 4%, var(--accent-2-soft), transparent 62%),
    var(--bg);
  color:var(--text);
  font:15px/1.6 var(--font);
  -webkit-font-smoothing:antialiased;
  overflow-x:hidden;
}
a{color:inherit;text-decoration:none}
button{font:inherit}
::selection{background:var(--accent);color:var(--ink)}
.site{position:relative;z-index:1;width:min(var(--max),100%);margin:0 auto;padding:0 28px 28px}
.site-nav{
  position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:22px;
  padding:15px 0;border-bottom:1px solid var(--line);background:var(--nav-bg);
  backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:-.03em;font-size:17px;flex:none}
.brand-dot{width:11px;height:11px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 5px var(--accent-soft)}
.nav-links{display:flex;align-items:center;gap:20px;margin-left:10px;color:var(--muted);font-size:13px}
.nav-links a{transition:color .2s}
.nav-links a:hover{color:var(--text)}
.nav-actions{display:flex;align-items:center;gap:10px;margin-left:auto}
.nav-status{display:inline-flex;align-items:center;gap:6px;color:var(--muted);font:10px/1 var(--mono);letter-spacing:.12em}
.nav-status i{width:6px;height:6px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);animation:sb-pulse 2.4s ease-in-out infinite}
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;
  border:1px solid var(--accent);border-radius:999px;background:var(--accent);color:var(--ink);
  font-size:12px;font-weight:750;letter-spacing:.01em;transition:transform .2s,filter .2s;
}
.btn:hover{filter:brightness(1.06);transform:translateY(-1px)}
.btn.ghost{background:transparent;color:var(--text);border-color:var(--line)}
.btn.ghost:hover{border-color:var(--accent);color:var(--accent)}
.btn.big{min-height:46px;padding:0 22px;font-size:13px}
.kicker{
  display:inline-flex;align-items:center;gap:8px;color:var(--accent);
  font:10px/1.4 var(--mono);letter-spacing:.16em;text-transform:uppercase;
}
.pulse{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.hero{
  display:grid;grid-template-columns:1.02fr .98fr;gap:44px;align-items:center;
  padding:68px 0 54px;border-bottom:1px solid var(--line);
  background:radial-gradient(760px 420px at 8% -10%,var(--accent-soft),transparent 62%),var(--bg);
}
.hero-copy h1{
  margin:18px 0 18px;font-size:clamp(42px,5.4vw,72px);line-height:.98;letter-spacing:-.055em;
  font-weight:850;max-width:12ch;
}
.hero-copy .lede{max-width:52ch;margin:0 0 26px;color:var(--muted);font-size:16px;line-height:1.65}
.hero-actions{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px}
.brief{display:flex;align-items:flex-start;gap:12px;padding-top:18px;border-top:1px solid var(--line);max-width:54ch}
.brief span{flex:none;color:var(--dim);font:10px/1.4 var(--mono);letter-spacing:.15em;padding-top:2px}
.brief p{margin:0;color:var(--muted);font-size:12px;line-height:1.55}
.hero-art{position:relative;min-height:420px;perspective:900px}
.art-window{
  position:relative;overflow:hidden;border:1px solid var(--line);border-radius:22px;background:var(--surface);
  box-shadow:0 30px 80px -36px rgba(0,0,0,.8),0 0 0 1px var(--accent-soft) inset;
  transform:rotateY(-5deg) rotateX(2deg);transform-origin:left center;
}
.art-bar{display:flex;align-items:center;gap:6px;padding:11px 13px;border-bottom:1px solid var(--line);background:var(--surface2)}
.art-bar i{width:8px;height:8px;border-radius:50%;background:var(--line)}
.art-bar i:nth-child(1){background:var(--accent)}
.art-bar i:nth-child(2){background:var(--warm)}
.art-bar span{margin-left:8px;color:var(--dim);font:9px/1 var(--mono);letter-spacing:.14em}
.art-body{display:grid;grid-template-columns:58px 1fr;min-height:342px}
.art-side{display:flex;flex-direction:column;gap:12px;padding:14px 11px;border-right:1px solid var(--line);background:var(--surface2)}
.art-side .art-logo{width:22px;height:22px;border-radius:7px;background:var(--accent);box-shadow:0 0 0 4px var(--accent-soft);margin-bottom:8px}
.art-side i{display:block;height:7px;border-radius:4px;background:var(--line)}
.art-side i:nth-child(3){width:22px;background:var(--accent);opacity:.7}
.art-side i:nth-child(4){width:15px}
.art-side i:nth-child(5){width:19px}
.art-main{padding:14px 16px}
.art-top{display:flex;align-items:center;gap:8px;margin-bottom:18px}
.art-search{flex:1;height:22px;border-radius:6px;background:var(--surface2);border:1px solid var(--line)}
.art-pill{padding:4px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);font:8px/1 var(--mono);letter-spacing:.12em}
.art-hero{margin-bottom:16px}
.art-line{display:block;height:9px;border-radius:5px;background:var(--line);margin-bottom:7px}
.art-line.wide{width:72%;height:14px;background:var(--text);opacity:.85}
.art-line.half{width:46%}
.art-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px}
.art-cards div{height:62px;border-radius:10px;border:1px solid var(--line);background:linear-gradient(180deg,var(--surface2),transparent)}
.art-cards div:nth-child(1){border-color:var(--accent);background:linear-gradient(180deg,var(--accent-soft),transparent)}
.art-chart{display:flex;align-items:flex-end;gap:6px;height:74px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--surface2)}
.art-chart span{flex:1;border-radius:4px 4px 0 0;background:var(--accent);opacity:.65;height:38%}
.art-chart span:nth-child(2){height:60%;opacity:.8}
.art-chart span:nth-child(3){height:46%}
.art-chart span:nth-child(4){height:78%;opacity:.9}
.art-chart span:nth-child(5){height:56%}
.art-chart span:nth-child(6){height:88%;background:var(--warm)}
.art-float{
  position:absolute;display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--line);
  border-radius:12px;background:var(--surface);box-shadow:0 18px 40px -24px rgba(0,0,0,.9);
}
.art-float b{font-size:15px;letter-spacing:-.03em}
.art-float small{color:var(--dim);font:8px/1 var(--mono);letter-spacing:.1em;text-transform:uppercase}
.art-float.f1{right:-14px;top:32px}
.art-float.f2{left:-18px;bottom:28px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid var(--line);background:var(--bg)}
.stat{padding:26px 0;display:flex;flex-direction:column;gap:2px}
.stat + .stat{padding-left:28px;border-left:1px solid var(--line)}
.stat b{font-size:clamp(26px,3vw,38px);line-height:1;letter-spacing:-.05em;font-weight:820}
.stat span{color:var(--dim);font:9px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase}
.section{padding:64px 0;border-bottom:1px solid var(--line);background:var(--bg)}
.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:30px;margin-bottom:30px}
.section-head h2{margin:12px 0 0;font-size:clamp(28px,3.6vw,44px);line-height:1.04;letter-spacing:-.045em;font-weight:800;max-width:15ch}
.feature-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.feature{padding:20px;border:1px solid var(--line);border-radius:16px;background:linear-gradient(180deg,var(--surface),transparent)}
.feature .num{display:inline-flex;width:24px;height:24px;align-items:center;justify-content:center;border-radius:50%;background:var(--accent-soft);color:var(--accent);font:10px/1 var(--mono);margin-bottom:26px}
.feature h3{margin:0 0 8px;font-size:17px;letter-spacing:-.02em}
.feature p{margin:0;color:var(--muted);font-size:13px;line-height:1.6}
.workflow{padding-top:64px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:0;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:var(--surface)}
.step{padding:24px;position:relative}
.step + .step{border-left:1px solid var(--line)}
.step .step-n{display:flex;align-items:center;gap:8px;color:var(--accent);font:10px/1 var(--mono);letter-spacing:.14em;margin-bottom:22px}
.step .step-n i{width:20px;height:1px;background:var(--accent);opacity:.5}
.step h3{margin:0 0 8px;font-size:16px;letter-spacing:-.02em}
.step p{margin:0;color:var(--muted);font-size:13px;line-height:1.6}
.showcase{padding:64px 0;border-bottom:1px solid var(--line);background:var(--bg)}
.showcase-panel{
  position:relative;overflow:hidden;border:1px solid var(--line);border-radius:22px;
  background:linear-gradient(135deg,var(--surface),var(--surface2));box-shadow:0 30px 80px -46px rgba(0,0,0,.9);
}
.showcase-top{display:flex;justify-content:space-between;align-items:center;padding:13px 18px;border-bottom:1px solid var(--line);color:var(--dim);font:9px/1 var(--mono);letter-spacing:.16em}
.showcase-top span:last-child{color:var(--accent)}
.showcase-inner{display:grid;grid-template-columns:150px 1fr;min-height:300px}
.showcase-side{padding:18px;border-right:1px solid var(--line);background:var(--surface)}
.showcase-side b{display:block;margin-bottom:16px;font-size:13px}
.showcase-side i{display:block;height:7px;border-radius:4px;background:var(--line);margin-bottom:10px}
.showcase-side i:nth-child(2){width:70%;background:var(--accent);opacity:.75}
.showcase-side i:nth-child(3){width:86%}
.showcase-side i:nth-child(4){width:54%}
.showcase-side i:nth-child(5){width:64%}
.showcase-main{padding:20px}
.showcase-hero{display:flex;justify-content:space-between;gap:18px;align-items:flex-start;margin-bottom:20px}
.showcase-hero b{font-size:22px;letter-spacing:-.04em;line-height:1.05;max-width:16ch}
.showcase-hero span{padding:5px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent);font:8px/1 var(--mono);letter-spacing:.12em;white-space:nowrap}
.showcase-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:18px}
.showcase-cards div{height:54px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}
.showcase-cards div:first-child{border-color:var(--accent);background:linear-gradient(180deg,var(--accent-soft),var(--surface))}
.showcase-rows{display:grid;gap:6px}
.showcase-row{display:grid;grid-template-columns:1fr 76px 54px;gap:10px;align-items:center;padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--dim);font:9px/1 var(--mono)}
.showcase-row i{height:6px;border-radius:4px;background:var(--line)}
.showcase-row em{height:6px;border-radius:4px;background:var(--accent);opacity:.65;font-style:normal}
.quote{padding:64px 0;border-bottom:1px solid var(--line);background:var(--bg)}
.quote blockquote{margin:16px 0 18px;max-width:22ch;font-size:clamp(26px,3.2vw,40px);line-height:1.12;letter-spacing:-.04em;font-weight:760}
.quote-by{color:var(--muted);font:10px/1.4 var(--mono);letter-spacing:.12em;text-transform:uppercase}
.cta-wrap{padding:54px 0 0;background:var(--bg)}
.cta{
  position:relative;overflow:hidden;margin:0;padding:46px 40px;border:1px solid var(--line);
  border-radius:22px;background:
    radial-gradient(500px 220px at 10% 0%,var(--accent-soft),transparent 70%),
    radial-gradient(440px 220px at 96% 100%,var(--accent-2-soft),transparent 70%),
    var(--surface);
}
.cta h2{margin:0 0 10px;font-size:clamp(28px,3.4vw,42px);line-height:1.05;letter-spacing:-.045em;max-width:16ch}
.cta p{max-width:56ch;margin:0 0 22px;color:var(--muted);font-size:14px}
.site-footer{display:flex;align-items:flex-start;justify-content:space-between;gap:28px;padding:24px 0 4px;color:var(--dim);font-size:11px;background:var(--bg)}
.site-footer b{color:var(--text);font-size:12px}
.footer-note{max-width:52ch;text-align:right;line-height:1.55}
.footer-note span{color:var(--muted)}
.layout-dashboard .hero{grid-template-columns:.76fr 1.24fr}
.layout-commerce .art-window{transform:rotateY(-3deg) rotateX(1deg)}
@media (max-width:900px){
  .hero{grid-template-columns:1fr;padding-top:46px}
  .hero-art{min-height:0;max-width:640px;margin:0 auto;width:100%}
  .art-window{transform:none}
  .nav-links{display:none}
  .feature-grid,.steps{grid-template-columns:1fr}
  .step + .step{border-left:0;border-top:1px solid var(--line)}
  .showcase-inner{grid-template-columns:1fr}
  .showcase-side{display:none}
  .section-head{align-items:flex-start;flex-direction:column;gap:10px}
}
@media (max-width:620px){
  .site{padding:0 18px 22px}
  .site-nav{gap:10px}
  .nav-status,.nav-actions .ghost{display:none}
  .hero-copy h1{font-size:clamp(38px,12vw,54px)}
  .stats{grid-template-columns:1fr}
  .stat + .stat{padding-left:0;border-left:0;border-top:1px solid var(--line)}
  .art-body{grid-template-columns:1fr}
  .art-side{display:none}
  .art-float{display:none}
  .hero-actions .btn{flex:1}
  .quote blockquote{font-size:30px}
  .cta{padding:32px 22px}
  .showcase-cards{grid-template-columns:1fr}
  .showcase-hero{flex-direction:column;gap:10px}
  .site-footer{flex-direction:column}
  .footer-note{text-align:left}
}
@keyframes sb-pulse{0%,100%{opacity:1}50%{opacity:.35}}
"""


def _render_html(
    *,
    site_id: str,
    lang: str,
    brand: str,
    hero_title: str,
    lede: str,
    kicker: str,
    brief: str,
    industry_label: str,
    layout: str,
    stats: list[tuple[str, str]],
    features: list[tuple[str, str]],
    steps: list[tuple[str, str]],
    quote: str,
    quote_by: str,
    theme: dict[str, str],
    manifest: dict[str, Any],
) -> str:
    c = COPY[lang]
    nav_links = "".join(
        f'<a href="#{anchor}">{_esc(label)}</a>'
        for anchor, label in zip(
            ("features", "workflow", "showcase", "contact"), c["nav"], strict=False
        )
    )
    stats_html = "".join(
        f'<div class="stat"><b>{_esc(value)}</b><span>{_esc(label)}</span></div>' for value, label in stats
    )
    features_html = "".join(
        f'<article class="feature"><span class="num">{i:02d}</span><h3>{_esc(title)}</h3><p>{_esc(text)}</p></article>'
        for i, (title, text) in enumerate(features, 1)
    )
    steps_html = "".join(
        f'<div class="step"><div class="step-n"><span>{i:02d}</span><i></i></div><h3>{_esc(title)}</h3><p>{_esc(text)}</p></div>'
        for i, (title, text) in enumerate(steps, 1)
    )
    title_html = "<br>".join(_esc(part) for part in hero_title.split("\n"))
    manifest_json = json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    status = c["status"]
    live = c["live"]
    art_stat_1, art_stat_2 = stats[0], stats[1]
    return f"""<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{_esc(brand)} — {_esc(industry_label)}</title>
  <meta name="description" content="{_esc(lede)}">
  <link rel="stylesheet" href="/generated/{site_id}/styles.css">
  <style>html.sb-boot [data-build]{{opacity:0;transform:translateY(12px)}}</style>
  <script>
    window.__SITE_BUILD__ = {manifest_json};
    document.documentElement.classList.add('sb-boot');
    window.setTimeout(function () {{
      if (window.__SITE_PLAYER_READY__) return;
      document.documentElement.classList.remove('sb-boot');
      var stage = document.getElementById('sb-stage');
      var back = document.getElementById('sb-stage-back');
      if (stage) stage.style.display = 'none';
      if (back) back.style.display = 'none';
    }}, 4200);
  </script>
  <script src="/site-builder/swarm-player.js" defer></script>
</head>
<body class="layout-{layout}">
  <div class="sb-stage-back" id="sb-stage-back" aria-hidden="true"><div class="sb-stage-grid"></div></div>
  <div class="sb-back-stage" id="sb-stage" aria-hidden="true">
    <div class="sb-back-grid"></div>
    <div class="sb-back-cursor" id="sb-cursor-0"></div>
    <div class="sb-back-cursor" id="sb-cursor-1"></div>
    <div class="sb-back-cursor" id="sb-cursor-2"></div>
    <div class="sb-back-cursor" id="sb-cursor-3"></div>
    <div class="sb-back-cursor" id="sb-cursor-4"></div>
    <div class="sb-hud">
      <div class="sb-hud-top"><span>AGENT CIVILIZATION / SITE SWARM</span><b id="sb-live">{live}</b></div>
      <div class="sb-big-label" id="sb-agent-label">task-planner</div>
      <div class="sb-provider" id="sb-agent-action">{c['run']} 01 / 10</div>
      <div class="sb-roll" id="sb-roll"><i>task-planner</i><i>demo-ux-architect</i><i>polyglot-nexus</i><i>data-oracle</i><i>code-reviewer</i></div>
      <div class="sb-wave" id="sb-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="sb-progress"><span id="sb-bar"></span></div>
      <div class="sb-files" id="sb-files"></div>
    </div>
  </div>
  <div class="site">
    <header class="site-nav" data-build="nav">
      <a class="brand" href="#top"><span class="brand-dot"></span><span>{_esc(brand)}</span></a>
      <nav class="nav-links">{nav_links}</nav>
      <div class="nav-actions">
        <span class="nav-status"><i></i>{_esc(status)}</span>
        <a class="btn ghost" href="#features">{_esc(c['cta2'])}</a>
        <a class="btn" href="#contact">{_esc(c['cta'])}</a>
      </div>
    </header>
    <main id="top">
      <section class="hero" data-build="hero">
        <div class="hero-copy">
          <div class="kicker"><span class="pulse"></span>{_esc(kicker)}</div>
          <h1>{title_html}</h1>
          <p class="lede">{_esc(lede)}</p>
          <div class="hero-actions">
            <a class="btn big" href="#contact">{_esc(c['cta'])} →</a>
            <a class="btn ghost big" href="#showcase">{_esc(c['cta2'])}</a>
          </div>
          <div class="brief"><span>{_esc(c['brief_label'])}</span><p>{_esc(brief)}</p></div>
        </div>
        <div class="hero-art" data-build="hero-art">
          <div class="art-window">
            <div class="art-bar"><i></i><i></i><i></i><span>{_esc(brand)} · {live}</span></div>
            <div class="art-body">
              <aside class="art-side"><span class="art-logo"></span><i></i><i></i><i></i><i></i></aside>
              <div class="art-main">
                <div class="art-top"><span class="art-search"></span><span class="art-pill">{live}</span></div>
                <div class="art-hero"><span class="art-line wide"></span><span class="art-line"></span><span class="art-line half"></span></div>
                <div class="art-cards"><div></div><div></div><div></div></div>
                <div class="art-chart"><span></span><span></span><span></span><span></span><span></span><span></span></div>
              </div>
            </div>
          </div>
          <div class="art-float f1"><b>{_esc(art_stat_1[0])}</b><small>{_esc(art_stat_1[1])}</small></div>
          <div class="art-float f2"><b>{_esc(art_stat_2[0])}</b><small>{_esc(art_stat_2[1])}</small></div>
        </div>
      </section>
      <section class="stats" data-build="stats">{stats_html}</section>
      <section class="section" id="features" data-build="features">
        <div class="section-head"><div><div class="kicker">{_esc(c['features_kicker'])}</div><h2>{_esc(c['features_title'])}</h2></div></div>
        <div class="feature-grid">{features_html}</div>
      </section>
      <section class="section workflow" id="workflow" data-build="workflow">
        <div class="section-head"><div><div class="kicker">{_esc(c['workflow_kicker'])}</div><h2>{_esc(c['workflow_title'])}</h2></div></div>
        <div class="steps">{steps_html}</div>
      </section>
      <section class="showcase" id="showcase" data-build="showcase">
        <div class="section-head"><div><div class="kicker">{_esc(c['showcase_kicker'])}</div><h2>{_esc(c['showcase_title'])}</h2></div></div>
        <div class="showcase-panel">
          <div class="showcase-top"><span>ORCHESTRATION · {live}</span><span>{c['ready']}</span></div>
          <div class="showcase-inner">
            <aside class="showcase-side"><b>{_esc(brand)}</b><i></i><i></i><i></i><i></i><i></i></aside>
            <div class="showcase-main">
              <div class="showcase-hero"><b>{_esc(brand)} workspace</b><span>{c['preview']}</span></div>
              <div class="showcase-cards"><div></div><div></div><div></div></div>
              <div class="showcase-rows">
                <div class="showcase-row"><i></i><em></em><span>01</span></div>
                <div class="showcase-row"><i></i><em></em><span>02</span></div>
                <div class="showcase-row"><i></i><em></em><span>03</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section class="quote" data-build="quote">
        <div class="kicker">{_esc(c['quote_kicker'])}</div>
        <blockquote>“{_esc(quote)}”</blockquote>
        <div class="quote-by">{_esc(quote_by)}</div>
      </section>
      <section class="cta-wrap" id="contact" data-build="cta">
        <div class="cta">
          <h2>{_esc(c['cta_title'])}</h2>
          <p>{_esc(c['cta_text'])}</p>
          <a class="btn big" href="#top">{_esc(c['cta'])} →</a>
        </div>
      </section>
    </main>
    <footer class="site-footer" data-build="footer">
      <div><b>{_esc(brand)}</b><br>{_esc(industry_label)} · {_esc(theme['name'])}</div>
      <div class="footer-note">{_esc(c['footer_note'])}<br><span>{_esc(c['generated_note'])}: «{_esc(brief)}»</span></div>
    </footer>
  </div>
</body>
</html>
"""


@dataclass(frozen=True)
class GeneratedSite:
    id: str
    prompt: str
    brief: str
    lang: str
    industry: str
    layout: str
    brand: str
    title: str
    theme: dict[str, str]
    files: dict[str, str]
    manifest: dict[str, Any]
    created_at: str

    @property
    def preview_url(self) -> str:
        return f"/generated/{self.id}/"

    @property
    def manifest_url(self) -> str:
        return f"/generated/{self.id}/build.json"

    def public(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "prompt": self.prompt,
            "brief": self.brief,
            "language": self.lang,
            "industry": self.industry,
            "industry_label": INDUSTRIES[self.industry]["label"][self.lang],
            "layout": self.layout,
            "brand": self.brand,
            "title": self.title,
            "theme": self.theme["name"],
            "created_at": self.created_at,
            "preview_url": self.preview_url,
            "manifest_url": self.manifest_url,
            "download_url": f"/generated/{self.id}/index.html",
            "files": [{"path": path, "bytes": len(content.encode("utf-8"))} for path, content in self.files.items()],
            "events": self.manifest["events"],
        }


def generate_site(prompt: str) -> GeneratedSite:
    prompt = re.sub(r"\s+", " ", (prompt or "").strip())
    if len(prompt) < 6:
        raise ValueError("Бриф слишком короткий — опишите сайт хотя бы несколькими словами.")

    lang = _detect_language(prompt)
    industry = _detect_industry(prompt)
    layout = _detect_layout(prompt, industry)
    brief = _clean_brief(prompt)
    brand = _brand_from_prompt(prompt, industry, lang)
    theme = _theme_for(prompt, industry)
    meta = INDUSTRIES[industry]
    copy = {key: meta[key][lang] for key in ("title", "lede", "kicker", "stats", "features", "quote", "quote_by")}

    site_id = uuid.uuid4().hex[:12]
    empty_files: dict[str, str] = {}
    manifest = _build_manifest(
        site_id=site_id,
        prompt=prompt,
        brief=brief,
        lang=lang,
        industry=industry,
        layout=layout,
        brand=brand,
        title=copy["title"].replace("\n", " "),
        theme=theme,
        files=empty_files,
    )

    html_doc = _render_html(
        site_id=site_id,
        lang=lang,
        brand=brand,
        hero_title=copy["title"],
        lede=copy["lede"],
        kicker=meta["kicker"][lang],
        brief=brief,
        industry_label=meta["label"][lang],
        layout=layout,
        stats=meta["stats"][lang],
        features=meta["features"][lang],
        steps=COPY[lang]["steps"],
        quote=meta["quote"][lang],
        quote_by=meta["quote_by"][lang],
        theme=theme,
        manifest=manifest,
    )
    css = _theme_root(theme) + STATIC_CSS
    manifest["files"] = [
        {"path": "index.html", "bytes": len(html_doc.encode("utf-8"))},
        {"path": "styles.css", "bytes": len(css.encode("utf-8"))},
        {"path": "build.json", "bytes": 0},
    ]
    build_json = ""
    for _ in range(3):
        build_json = json.dumps(manifest, ensure_ascii=False, indent=2)
        size = len(build_json.encode("utf-8"))
        if manifest["files"][2]["bytes"] == size:
            break
        manifest["files"][2]["bytes"] = size
    files = {
        "index.html": html_doc,
        "styles.css": css,
        "build.json": build_json,
    }

    return GeneratedSite(
        id=site_id,
        prompt=prompt,
        brief=brief,
        lang=lang,
        industry=industry,
        layout=layout,
        brand=brand,
        title=copy["title"].replace("\n", " "),
        theme=theme,
        files=files,
        manifest=manifest,
        created_at=datetime.now(UTC).isoformat(),
    )
