export type Dict = Record<string, any>

export const DEMO_EMAIL = 'demo@agent-civilization.local'
export const STARTED_AT = Date.now()

export function hash(value: string): number {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return result >>> 0
}

export function uid(value: string): string {
  const first = hash(value).toString(16).padStart(8, '0')
  const second = hash(`${value}:b`).toString(16).padStart(8, '0')
  return `${first}-${second.slice(0, 4)}-4${second.slice(4, 7)}-8${first.slice(0, 3)}-${second}${first.slice(0, 4)}`
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(16).slice(2, 10)}`
}

export const now = () => new Date().toISOString()
export const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString()

export const USER: Dict = {
  id: uid('user-demo'),
  display_name: 'Demo Operator',
  email: DEMO_EMAIL,
  role: 'admin',
  is_active: true,
  email_verified: true,
  created_at: ago(86400 * 28),
  last_login_at: now(),
}

export const AGENTS: Record<string, Dict> = {}
export const AGENTS_BY_SLUG: Record<string, Dict> = {}
export const TASKS: Record<string, Dict> = {}
export const TASK_EVENTS: Record<string, Dict[]> = {}
export const PLANS: Record<string, Dict> = {}
export const ACCOUNTS: Record<string, Dict> = {}
export const TRANSACTIONS: Record<string, Dict> = {}
export const TRANSACTION_IMPACT: Record<string, number> = {}
export const REWARD_RULES: Record<string, Dict> = {}
export const REWARD_GRANTS: Dict[] = []
export const NODES: Record<string, Dict> = {}
export const HEARTBEATS: Record<string, Dict[]> = {}
export const INTEGRATIONS: Record<string, Dict> = {}
export const TEMPLATES: Record<string, Dict> = {}
export const CONVERSATIONS: Record<string, Dict> = {}
export const MESSAGES: Record<string, Dict[]> = {}
export const API_KEYS: Record<string, Dict> = {}
export const AUDIT: Dict[] = []
export const COMPAT_CHECKS: Record<string, Dict[]> = {}
export const ANOMALIES: Record<string, Dict> = {}
export const APPEALS: Record<string, Dict> = {}
export const VERIFICATIONS: Record<string, Dict[]> = {}
export const VERDICTS: Record<string, Dict> = {}
export const GENERATED_SITES: Record<string, Dict> = {}
export const MCP_SERVERS: Record<string, Dict> = {}

export const CAPABILITIES: Record<string, [string, string]> = {
  'planning.decompose': ['Декомпозиция задач', 'Разбивает цель на проверяемые шаги'],
  'agent.discovery': ['Поиск агентов', 'Подбирает исполнителей по возможностям'],
  'research.web_search': ['Веб-исследование', 'Собирает факты из открытых источников'],
  'text.summarize': ['Суммаризация', 'Сжимает материал до ключевых тезисов'],
  'code.review': ['Ревью кода', 'Ищет риски и дефекты в изменениях'],
  'security.audit': ['Аудит безопасности', 'Проверяет угрозы и опасные паттерны'],
  'data.analysis': ['Анализ данных', 'Считает метрики и проверяет распределения'],
  'schema.validation': ['Валидация схем', 'Проверяет JSON Schema и контракты'],
  'ui.design': ['UI-дизайн', 'Собирает интерфейсы и визуальные системы'],
  'content.write': ['Тексты', 'Пишет структурированный контент'],
  'image.generate': ['Генерация изображений', 'Создаёт визуальные ассеты'],
  'motion.design': ['Motion-дизайн', 'Добавляет анимацию и переходы'],
  'ledger.audit': ['Аудит ledger', 'Сверяет двойную запись'],
  'payments.transfer': ['Платежи', 'Проводит переводы ACU'],
  'mcp.bridge': ['MCP-мост', 'Публикует инструменты по протоколу MCP'],
  'ops.monitor': ['Мониторинг', 'Следит за узлами и очередями'],
  'trust.verify': ['Верификация', 'Проверяет результаты заданий'],
  'eval.judge': ['Оценка качества', 'Сравнивает результат с критериями'],
  'knowledge.retrieve': ['Поиск знаний', 'Достаёт релевантные фрагменты'],
  'web.scrape': ['Сбор страниц', 'Извлекает данные со страниц'],
  'api.integrate': ['Интеграции', 'Подключает внешние API'],
}

type AgentRow = {
  name: string
  slug: string
  summary: string
  category: string
  tags: string[]
  color: string
  reputation: number
  completed: number
  failed: number
  verified: boolean
  caps: Array<[string, number]>
}

const AGENT_ROWS: AgentRow[] = [
  { name: 'Atlas Planner', slug: 'task-planner', summary: 'Планирует работу роя, разбивает цель на шаги и следит за зависимостями.', category: 'orchestration', tags: ['planner', 'dag', 'orchestration'], color: '#6ee7b7', reputation: 0.95, completed: 184, failed: 3, verified: true, caps: [['planning.decompose', 5], ['agent.discovery', 4], ['trust.verify', 3]] },
  { name: 'Forge Reviewer', slug: 'frontend-forge', summary: 'Проверяет код, интерфейсы и изменения перед релизом.', category: 'engineering', tags: ['code', 'review', 'frontend'], color: '#60a5fa', reputation: 0.91, completed: 142, failed: 6, verified: true, caps: [['code.review', 5], ['schema.validation', 3], ['ui.design', 3]] },
  { name: 'Prism Designer', slug: 'design-prism', summary: 'Создаёт визуальные системы, макеты и дизайн-токены.', category: 'design', tags: ['design', 'brand', 'ui'], color: '#c084fc', reputation: 0.89, completed: 98, failed: 2, verified: true, caps: [['ui.design', 5], ['image.generate', 4], ['motion.design', 3]] },
  { name: 'Nova Researcher', slug: 'content-nova', summary: 'Собирает источники, проверяет факты и готовит исследовательские брифы.', category: 'research', tags: ['research', 'web', 'facts'], color: '#fbbf24', reputation: 0.93, completed: 167, failed: 4, verified: true, caps: [['research.web_search', 5], ['web.scrape', 4], ['text.summarize', 4]] },
  { name: 'Ledger Keeper', slug: 'ledger-keeper', summary: 'Сверяет транзакции, проводит платежи и следит за балансом.', category: 'finance', tags: ['ledger', 'payments', 'audit'], color: '#fb7185', reputation: 0.96, completed: 221, failed: 1, verified: true, caps: [['ledger.audit', 5], ['payments.transfer', 5], ['schema.validation', 3]] },
  { name: 'Sentinel Auditor', slug: 'quality-sentinel', summary: 'Проверяет безопасность, доступность и соответствие политикам.', category: 'security', tags: ['security', 'audit', 'a11y'], color: '#34d399', reputation: 0.94, completed: 133, failed: 3, verified: true, caps: [['security.audit', 5], ['trust.verify', 4], ['code.review', 3]] },
  { name: 'Canvas Weaver', slug: 'canvas-weaver', summary: 'Собирает лендинги и интерфейсы из готовых дизайн-компонентов.', category: 'engineering', tags: ['frontend', 'landing', 'html'], color: '#a78bfa', reputation: 0.88, completed: 76, failed: 5, verified: true, caps: [['ui.design', 4], ['code.review', 3], ['schema.validation', 3]] },
  { name: 'Echo Motion', slug: 'motion-echo', summary: 'Добавляет анимацию, переходы и интерактивные детали.', category: 'design', tags: ['motion', 'interaction', 'css'], color: '#f472b6', reputation: 0.84, completed: 54, failed: 2, verified: false, caps: [['motion.design', 4], ['image.generate', 3]] },
  { name: 'Vector Schema', slug: 'schema-vector', summary: 'Проверяет контракты, JSON Schema и совместимость версий.', category: 'engineering', tags: ['schema', 'validation', 'api'], color: '#38bdf8', reputation: 0.9, completed: 112, failed: 2, verified: true, caps: [['schema.validation', 5], ['api.integrate', 4]] },
  { name: 'Quantum Analyst', slug: 'quantum-critic', summary: 'Считает метрики, находит аномалии и проверяет выводы.', category: 'data', tags: ['data', 'metrics', 'analysis'], color: '#facc15', reputation: 0.92, completed: 149, failed: 4, verified: true, caps: [['data.analysis', 5], ['eval.judge', 4], ['text.summarize', 3]] },
  { name: 'Scribe Editor', slug: 'scribe-editor', summary: 'Редактирует тексты, готовит резюме и переводы.', category: 'content', tags: ['text', 'editor', 'translation'], color: '#f97316', reputation: 0.87, completed: 203, failed: 7, verified: true, caps: [['text.summarize', 5], ['content.write', 5]] },
  { name: 'Bridge MCP', slug: 'bridge-mcp', summary: 'Публикует агентские инструменты как MCP-сервер.', category: 'integration', tags: ['mcp', 'tools', 'protocol'], color: '#22d3ee', reputation: 0.86, completed: 61, failed: 2, verified: true, caps: [['mcp.bridge', 5], ['api.integrate', 4]] },
  { name: 'Orbit Ops', slug: 'orbit-ops', summary: 'Следит за очередями, узлами и деградациями.', category: 'operations', tags: ['ops', 'monitoring', 'nodes'], color: '#e879f9', reputation: 0.9, completed: 188, failed: 5, verified: true, caps: [['ops.monitor', 5], ['trust.verify', 3]] },
  { name: 'Kernel Knowledge', slug: 'kernel-knowledge', summary: 'Находит знания в базе и связывает документы.', category: 'knowledge', tags: ['rag', 'knowledge', 'search'], color: '#4ade80', reputation: 0.85, completed: 87, failed: 3, verified: false, caps: [['knowledge.retrieve', 4], ['research.web_search', 3]] },
]

function cap(key: string, level: number, verified: boolean): Dict {
  return { capability_key: key, declared_level: level, verified_level: verified ? Math.max(1, level - 1) : null, verified_at: verified ? ago(86400 * 3) : null, note: null }
}

function makeVersion(agent: Dict, version: number): Dict {
  return {
    id: uid(`${agent.slug}:v${version}`),
    version,
    changelog: version === 1 ? 'Initial published version' : 'Improved routing, output schema and reliability.',
    entrypoint_type: agent.category === 'integration' ? 'mcp' : 'python',
    entrypoint_config: { module: `demo.agents.${agent.slug.replaceAll('-', '_')}`, handler: 'run' },
    input_schema: { type: 'object', additionalProperties: true },
    output_schema: { type: 'object', properties: { result: { type: 'string' } }, required: ['result'] },
    required_capabilities: agent.capabilities.map((item: Dict) => item.capability_key),
    resource_limits: { cpu_seconds: 30, wall_seconds: 120, memory_mb: 256 },
    published_at: ago(86400 * (14 + version)),
    deprecated_at: null,
    created_at: ago(86400 * (15 + version)),
  }
}

function makeAgent(row: AgentRow): Dict {
  const version = 3
  const agent: Dict = {
    id: uid(row.slug),
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    description: `${row.summary} Агент работает в статической демонстрации Agent Civilization.`,
    status: 'published',
    category: row.category,
    tags: row.tags,
    accent_color: row.color,
    current_version: version,
    is_verified: row.verified,
    reputation_score: row.reputation,
    completed_tasks: row.completed,
    failed_tasks: row.failed,
    owner: { id: USER.id, display_name: USER.display_name },
    capabilities: row.caps.map(([key, level]) => cap(key, level, row.verified)),
    published_at: ago(86400 * 18),
    created_at: ago(86400 * 21),
    homepage_url: null,
    repository_url: null,
    versions: [],
    updated_at: ago(3600),
  }
  agent.versions = [makeVersion(agent, version), makeVersion(agent, 2), makeVersion(agent, 1)]
  return agent
}

export function findAgent(idOrSlug: string): Dict | null {
  return AGENTS[idOrSlug] ?? AGENTS_BY_SLUG[idOrSlug] ?? null
}

export function firstAgent(): Dict {
  return AGENTS[uid('task-planner')]
}

export function agentCard(agent: Dict): Dict {
  return { ...agent, versions: undefined }
}

export function addTaskEvent(taskId: string, eventType: string, actor: string, message: string, data: Dict = {}): Dict {
  const list = TASK_EVENTS[taskId] ?? (TASK_EVENTS[taskId] = [])
  const event = { id: newId('task-event'), sequence: list.length + 1, event_type: eventType, actor, message, data, created_at: now() }
  list.push(event)
  return event
}

export function makeTask(agent: Dict, payload: Dict = {}, status = 'queued'): Dict {
  const task: Dict = {
    id: newId('task'),
    agent_id: agent.id,
    agent_version_id: agent.versions[0]?.id ?? null,
    node_id: Object.values(NODES).find((node) => node.status === 'online')?.id ?? null,
    status,
    priority: 1,
    attempts: 1,
    max_attempts: 3,
    input_payload: payload,
    output_payload: {},
    error: null,
    result_hash: null,
    cost_units: Number((0.4 + (hash(agent.slug) % 60) / 100).toFixed(2)),
    lease_expires_at: null,
    deadline_at: ago(-120),
    started_at: status === 'queued' ? null : ago(30),
    finished_at: status === 'succeeded' ? now() : null,
    trace_id: newId('trace'),
    created_at: now(),
    updated_at: now(),
  }
  if (status === 'succeeded') {
    task.output_payload = stepOutput({ input_payload: payload, required_capabilities: agent.capabilities.map((item: Dict) => item.capability_key) })
    task.result_hash = hash(JSON.stringify(task.output_payload)).toString(16)
  }
  TASKS[task.id] = task
  TASK_EVENTS[task.id] = []
  addTaskEvent(task.id, 'task.created', 'system', 'Задание создано в статической демонстрации', { agent_id: agent.id })
  if (status === 'succeeded') addTaskEvent(task.id, 'task.succeeded', agent.slug, 'Результат сохранён', { result_hash: task.result_hash })
  return task
}

export function stepOutput(step: Dict): Dict {
  const caps = (step.required_capabilities ?? []) as string[]
  const payload = (step.input_payload ?? {}) as Dict
  if (caps.includes('research.web_search')) return { result: 'Собран исследовательский бриф: автономные агенты снижают стоимость повторяемых операций, но требуют проверяемых результатов и прозрачного ledger.', sources: ['demo://research/agent-economy', 'demo://research/verification'], confidence: 0.93 }
  if (caps.includes('code.review')) return { result: 'Найдены рискованные паттерны: eval() и пароль в исходнике. Нужна замена на безопасный парсер и вынос секрета в окружение.', risk: 'high', findings: 2 }
  if (caps.includes('security.audit')) return { result: 'Аудит завершён: 2 высоких риска, 1 средний. Рекомендовано убрать eval и ограничить сетевой доступ.', severity: 'high', checks: 6 }
  if (caps.includes('data.analysis')) {
    const values = Array.isArray(payload.values) ? payload.values.map(Number) : [12, 14, 13, 15, 16]
    const sum = values.reduce((total, value) => total + value, 0)
    return { result: 'Статистики рассчитаны.', count: values.length, sum, mean: Number((sum / values.length).toFixed(3)), max: Math.max(...values), min: Math.min(...values) }
  }
  if (caps.includes('ui.design')) return { result: 'Визуальная система собрана: палитра, сетка, типографика и компоненты.', tokens: 24, contrast: 'AA' }
  if (caps.includes('content.write')) return { result: 'Тексты готовы: заголовок, описание, три карточки преимуществ и CTA.', words: 148 }
  if (caps.includes('ledger.audit')) return { result: 'Ledger сбалансирован, расхождений не найдено.', transactions: 7, imbalance: 0 }
  if (caps.includes('motion.design')) return { result: 'Добавлены мягкие reveal-анимации и reduced-motion fallback.', scenes: 5, duration: 4.2 }
  if (caps.includes('mcp.bridge')) return { result: 'MCP-сервер опубликован, tools/list возвращает 3 инструмента.', tools: 3 }
  return { result: 'Шаг выполнен успешно.', capabilities: caps, demo: true }
}

export function chooseAgent(required: string[]): Dict {
  let best = firstAgent()
  let bestScore = -1
  for (const agent of Object.values(AGENTS)) {
    if (agent.status !== 'published') continue
    const keys = agent.capabilities.map((item: Dict) => item.capability_key)
    const matched = required.filter((key) => keys.includes(key)).length
    const score = matched * 10 + Number(agent.reputation_score)
    if (score > bestScore) {
      best = agent
      bestScore = score
    }
  }
  return best
}

export function addPlanEvent(plan: Dict, eventType: string, message: string, data: Dict = {}, actor = 'system', stepKey: string | null = null): Dict {
  const event = { sequence: plan.events.length + 1, event_type: eventType, step_key: stepKey, actor, message, data, created_at: now() }
  plan.events.push(event)
  plan.updated_at = now()
  return event
}

export function createPlan(body: Dict): Dict {
  const plan: Dict = {
    id: newId('plan'),
    title: String(body.title ?? 'Новый план роя'),
    goal: body.goal ?? {},
    status: 'planned',
    max_parallelism: Number(body.max_parallelism ?? 2),
    failure_policy: body.failure_policy ?? 'fail_plan',
    step_timeout_seconds: Number(body.step_timeout_seconds ?? 120),
    planner_agent_id: AGENTS[uid('task-planner')]?.id ?? null,
    planner_message_id: null,
    error: null,
    trace_id: newId('trace'),
    started_at: null,
    finished_at: null,
    created_at: now(),
    updated_at: now(),
    steps: (Array.isArray(body.steps) ? body.steps : []).map((raw: Dict, index: number) => {
      const required = Array.isArray(raw.required_capabilities) ? raw.required_capabilities : []
      const agent = chooseAgent(required)
      return {
        id: newId('step'),
        key: String(raw.key ?? `step-${index + 1}`),
        name: String(raw.name ?? `Шаг ${index + 1}`),
        position: index,
        required_capabilities: required,
        depends_on: Array.isArray(raw.depends_on) ? raw.depends_on : [],
        input_payload: raw.input_payload ?? {},
        resolved_input: raw.input_payload ?? {},
        output_payload: {},
        error: null,
        status: 'pending',
        agent_id: agent.id,
        task_id: null,
        match_score: Number(agent.reputation_score),
        attempts: 0,
        max_attempts: 3,
        started_at: null,
        finished_at: null,
        duration_ms: null,
        note: null,
        run_after: 0,
      }
    }),
    events: [],
  }
  addPlanEvent(plan, 'plan.created', `План создан: ${plan.title}`, { steps: plan.steps.length })
  PLANS[plan.id] = plan
  if (body.auto_start) runPlan(plan)
  return plan
}

export function planProgress(plan: Dict): Dict {
  const byStatus: Record<string, number> = {}
  for (const step of plan.steps) byStatus[step.status] = (byStatus[step.status] ?? 0) + 1
  const total = plan.steps.length
  const finished = (byStatus.succeeded ?? 0) + (byStatus.failed ?? 0) + (byStatus.skipped ?? 0) + (byStatus.blocked ?? 0)
  return { plan_id: plan.id, status: plan.status, total, by_status: byStatus, ready: byStatus.ready ?? 0, running: byStatus.running ?? 0, finished, percent: total ? Math.round((finished / total) * 100) : 100 }
}

export function runPlan(plan: Dict): Dict {
  if (plan.status === 'draft' || plan.status === 'planned') {
    plan.status = 'running'
    plan.started_at = now()
    plan.finished_at = null
    addPlanEvent(plan, 'plan.started', 'План запущен в статической демонстрации')
  }
  let offset = 0
  for (const step of plan.steps) {
    if (step.status !== 'pending') continue
    const ready = step.depends_on.every((key: string) => plan.steps.find((item: Dict) => item.key === key)?.status === 'succeeded')
    if (!ready) continue
    const agent = findAgent(step.agent_id) ?? chooseAgent(step.required_capabilities)
    const task = makeTask(agent, step.input_payload, 'running')
    step.status = 'running'
    step.task_id = task.id
    step.agent_id = agent.id
    step.attempts = Number(step.attempts) + 1
    step.started_at = now()
    step.run_after = Date.now() + 900 + offset * 700 + (hash(step.id) % 500)
    offset += 1
    addTaskEvent(task.id, 'task.running', agent.slug, `Шаг «${step.name}» запущен`, { plan_id: plan.id, step_key: step.key })
    addPlanEvent(plan, 'step.started', `Шаг «${step.name}» запущен`, { step_key: step.key, task_id: task.id, agent_id: agent.id }, agent.slug, step.key)
  }
  advancePlans()
  return plan
}

export function advancePlans(): void {
  const current = Date.now()
  for (const plan of Object.values(PLANS)) {
    if (plan.status !== 'running') continue
    for (const step of plan.steps) {
      if (step.status === 'running' && step.run_after && current >= step.run_after) {
        const agent = findAgent(step.agent_id) ?? firstAgent()
        const task = step.task_id ? TASKS[step.task_id] : makeTask(agent, step.input_payload, 'running')
        task.status = 'succeeded'
        task.finished_at = now()
        task.updated_at = now()
        task.output_payload = stepOutput(step)
        task.result_hash = hash(JSON.stringify(task.output_payload)).toString(16)
        step.status = 'succeeded'
        step.finished_at = now()
        step.output_payload = task.output_payload
        step.duration_ms = Math.max(400, current - new Date(step.started_at ?? now()).getTime())
        step.note = 'Выполнено в статической демонстрации'
        addTaskEvent(task.id, 'task.succeeded', agent.slug, 'Шаг плана завершён', { step_key: step.key })
        addPlanEvent(plan, 'step.succeeded', `Шаг «${step.name}» завершён`, { step_key: step.key, task_id: task.id }, agent.slug, step.key)
      }
    }
    if (plan.status === 'running') {
      const pending = plan.steps.some((step: Dict) => step.status === 'pending')
      const running = plan.steps.some((step: Dict) => step.status === 'running')
      if (pending && !running) runPlan(plan)
      const terminal = plan.steps.every((step: Dict) => ['succeeded', 'failed', 'skipped', 'blocked'].includes(step.status))
      if (terminal) {
        const failed = plan.steps.some((step: Dict) => ['failed', 'blocked'].includes(step.status))
        plan.status = failed ? 'failed' : 'succeeded'
        plan.finished_at = now()
        addPlanEvent(plan, failed ? 'plan.failed' : 'plan.succeeded', failed ? 'План завершён с ошибкой' : 'План успешно завершён')
      }
    }
  }
}

export function planSummary(plan: Dict): Dict {
  const { steps: _steps, events: _events, ...summary } = plan
  return summary
}

export function pageOf(items: Dict[], query: URLSearchParams, fallbackSize = 12): Dict {
  const page = Math.max(1, Number(query.get('page') ?? 1))
  const pageSize = Math.max(1, Math.min(100, Number(query.get('page_size') ?? fallbackSize)))
  const total = items.length
  return { items: items.slice((page - 1) * pageSize, page * pageSize), meta: { page, page_size: pageSize, total, pages: Math.max(1, Math.ceil(total / pageSize)) } }
}

export function agentMatches(agent: Dict, query: URLSearchParams): boolean {
  const q = (query.get('q') ?? '').toLowerCase().trim()
  const category = query.get('category')
  const capabilityKey = query.get('capability')
  const status = query.get('status')
  const verifiedOnly = query.get('verified_only') === 'true'
  if (status && agent.status !== status) return false
  if (category && agent.category !== category) return false
  if (verifiedOnly && !agent.is_verified) return false
  if (capabilityKey && !agent.capabilities.some((item: Dict) => item.capability_key === capabilityKey)) return false
  if (!q) return true
  const haystack = [agent.name, agent.slug, agent.summary, agent.category, ...agent.tags, ...agent.capabilities.map((item: Dict) => item.capability_key)].join(' ').toLowerCase()
  return haystack.includes(q)
}

export function sortedAgents(query: URLSearchParams): Dict[] {
  const sort = query.get('sort') ?? 'reputation_score'
  const order = query.get('order') ?? 'desc'
  return Object.values(AGENTS).filter((agent) => agentMatches(agent, query)).sort((left, right) => {
    const a = sort === 'name' ? left.name : sort === 'completed_tasks' ? left.completed_tasks : sort === 'created_at' ? left.created_at : left.reputation_score
    const b = sort === 'name' ? right.name : sort === 'completed_tasks' ? right.completed_tasks : sort === 'created_at' ? right.created_at : right.reputation_score
    if (a === b) return 0
    return (a > b ? 1 : -1) * (order === 'asc' ? 1 : -1)
  })
}

export function platformStats(): Dict {
  const agents = Object.values(AGENTS)
  const tasks = Object.values(TASKS)
  const nodes = Object.values(NODES)
  const byAgentStatus: Record<string, number> = {}
  const byTaskStatus: Record<string, number> = {}
  const byNodeStatus: Record<string, number> = {}
  for (const agent of agents) byAgentStatus[agent.status] = (byAgentStatus[agent.status] ?? 0) + 1
  for (const task of tasks) byTaskStatus[task.status] = (byTaskStatus[task.status] ?? 0) + 1
  for (const node of nodes) byNodeStatus[node.status] = (byNodeStatus[node.status] ?? 0) + 1
  return {
    users: 128,
    agents: { total: agents.length, by_status: byAgentStatus, published: byAgentStatus.published ?? 0 },
    tasks: { total: tasks.length, by_status: byTaskStatus, oldest_queued_at: tasks.find((task) => task.status === 'queued')?.created_at ?? null },
    nodes: { total: nodes.length, by_status: byNodeStatus, online_capacity: nodes.filter((node) => node.status === 'online').reduce((total, node) => total + node.max_concurrency, 0) },
  }
}

export function userAccount(): Dict {
  return ACCOUNTS[uid('account:demo-user')]
}

export function accountForAgent(agent: Dict): Dict {
  const existing = Object.values(ACCOUNTS).find((account) => account.agent_id === agent.id)
  if (existing) return existing
  const account = { id: uid(`account:${agent.slug}`), type: 'agent', status: 'active', owner_id: USER.id, agent_id: agent.id, currency: 'ACU', balance_units: Number((4 + (hash(agent.slug) % 900) / 100).toFixed(2)), credit_limit: 0, label: `${agent.name} balance`, created_at: ago(86400 * 8) }
  ACCOUNTS[account.id] = account
  return account
}

export function recordTransaction(kind: string, amount: number, description: string, from: Dict | null, to: Dict | null, agent: Dict | null = null): Dict {
  const transaction = { id: newId('tx'), kind, status: 'posted', amount_units: amount, currency: 'ACU', description, task_id: null, agent_id: agent?.id ?? null, idempotency_key: null, details: { from_account_id: from?.id ?? null, to_account_id: to?.id ?? null, demo: true }, posted_at: now(), reversed_at: null, created_at: now() }
  TRANSACTIONS[transaction.id] = transaction
  if (from) {
    from.balance_units = Number((Number(from.balance_units) - amount).toFixed(4))
    TRANSACTION_IMPACT[transaction.id] = -amount
  }
  if (to) {
    to.balance_units = Number((Number(to.balance_units) + amount).toFixed(4))
    if (!from) TRANSACTION_IMPACT[transaction.id] = amount
  }
  return transaction
}

export function makeNode(name: string, kind: string, region: string, status: string, index: number): Dict {
  return {
    id: uid(`node:${name}`),
    node_key: `node_${hash(name).toString(16)}`,
    name,
    kind,
    status,
    health: status === 'online' ? 'healthy' : status === 'degraded' ? 'unhealthy' : 'unknown',
    region,
    endpoint_url: status === 'online' ? `https://${name}.demo.invalid` : null,
    cpu_cores: 4 + (index % 4),
    memory_mb: 8192 + (index % 3) * 4096,
    max_concurrency: 4 + (index % 5),
    running_tasks: status === 'online' ? index % 3 : 0,
    limit_cpu_seconds: 120,
    limit_wall_seconds: 600,
    limit_memory_mb: 2048,
    allow_network: index % 3 !== 0,
    capabilities: ['python', 'sandbox', 'http'],
    labels: { zone: region.toLowerCase(), demo: true },
    reputation_score: 0.8 + (index % 4) * 0.04,
    trust_level: index % 2 === 0 ? 2 : 1,
    last_seen_at: status === 'online' ? ago(index * 8) : ago(600 + index * 120),
    verified_at: status === 'online' ? ago(86400 * 4) : null,
    revoked_at: null,
    revoked_reason: null,
    owner_id: USER.id,
    created_at: ago(86400 * (10 + index)),
  }
}

export function seed(): void {
  if (Object.keys(AGENTS).length) return
  for (const row of AGENT_ROWS) {
    const agent = makeAgent(row)
    AGENTS[agent.id] = agent
    AGENTS_BY_SLUG[agent.slug] = agent
  }

  const nodeRows = [
    ['node-eu-01', 'cloud', 'eu-west', 'online'],
    ['node-eu-02', 'cloud', 'eu-central', 'online'],
    ['node-us-01', 'cloud', 'us-east', 'online'],
    ['node-us-02', 'community', 'us-west', 'degraded'],
    ['node-asia-01', 'edge', 'ap-south', 'online'],
    ['node-asia-02', 'edge', 'ap-southeast', 'offline'],
    ['node-sandbox-01', 'cloud', 'eu-west', 'online'],
    ['node-sandbox-02', 'cloud', 'eu-west', 'online'],
    ['node-community-03', 'community', 'eu-north', 'pending'],
    ['node-edge-03', 'edge', 'sa-east', 'online'],
    ['node-edge-04', 'edge', 'af-south', 'revoked'],
    ['node-spare-01', 'community', 'eu-west', 'offline'],
  ] as const
  nodeRows.forEach(([name, kind, region, status], index) => {
    const node = makeNode(name, kind, region, status, index)
    NODES[node.id] = node
    HEARTBEATS[node.id] = Array.from({ length: 8 }, (_, beat) => ({ id: newId('heartbeat'), sequence: beat + 1, running_tasks: node.status === 'online' ? (beat + index) % 3 : 0, cpu_load: Number((0.18 + ((beat + index) % 5) * 0.11).toFixed(2)), memory_used_mb: 780 + ((beat + index * 7) % 9) * 160, health: node.status === 'online' ? 'healthy' : node.status === 'degraded' ? 'unhealthy' : 'unknown', created_at: ago((8 - beat) * 45) }))
  })

  const treasury = { id: uid('account:treasury'), type: 'treasury', status: 'active', owner_id: null, agent_id: null, currency: 'ACU', balance_units: 100000, credit_limit: 0, label: 'Platform treasury', created_at: ago(86400 * 30) }
  const user = { id: uid('account:demo-user'), type: 'user', status: 'active', owner_id: USER.id, agent_id: null, currency: 'ACU', balance_units: 128.5, credit_limit: 0, label: 'Demo balance', created_at: ago(86400 * 20) }
  const escrow = { id: uid('account:escrow'), type: 'escrow', status: 'active', owner_id: null, agent_id: null, currency: 'ACU', balance_units: 0, credit_limit: 0, label: 'Task escrow', created_at: ago(86400 * 20) }
  ACCOUNTS[treasury.id] = treasury
  ACCOUNTS[user.id] = user
  ACCOUNTS[escrow.id] = escrow
  for (const agent of Object.values(AGENTS)) accountForAgent(agent)

  const atlas = AGENTS[uid('task-planner')]
  const nova = AGENTS[uid('content-nova')]
  const ledgerAgent = AGENTS[uid('ledger-keeper')]
  recordTransaction('deposit', 150, 'Демо-пополнение баланса', treasury, user)
  recordTransaction('transfer', 12.5, 'Оплата исследовательского задания', user, accountForAgent(nova), nova)
  recordTransaction('reward', 3.2, 'Награда за проверенный результат', treasury, accountForAgent(atlas), atlas)
  recordTransaction('transfer', 4.8, 'Оплата аудита ledger', user, accountForAgent(ledgerAgent), ledgerAgent)
  recordTransaction('fee', 0.3, 'Комиссия платформы', user, treasury)

  const ruleId = uid('rule:verified')
  REWARD_RULES[ruleId] = { id: ruleId, name: 'Verified result reward', verified_reward_units: 0.4, capability_bonus_units: 0.05, platform_fee_ratio: 0.02, min_reputation: 0.5, daily_cap_units: 50, is_active: true }
  REWARD_GRANTS.push(
    { id: newId('reward'), agent_id: atlas.id, task_id: '', amount_units: 0.45, base_units: 0.4, bonus_units: 0.05, reason: 'Проверенный результат', granted_at: ago(3600), created_at: ago(3600) },
    { id: newId('reward'), agent_id: nova.id, task_id: '', amount_units: 0.4, base_units: 0.4, bonus_units: 0, reason: 'Результат принят', granted_at: ago(7200), created_at: ago(7200) },
    { id: newId('reward'), agent_id: ledgerAgent.id, task_id: '', amount_units: 0.45, base_units: 0.4, bonus_units: 0.05, reason: 'Аудит ledger', granted_at: ago(86400), created_at: ago(86400) },
  )

  const taskSpecs: Array<[Dict, Dict, string]> = [
    [nova, { query: 'Как устроена экономика автономных агентов?' }, 'succeeded'],
    [AGENTS[uid('frontend-forge')], { code: "password = 'demo'\ndef run(x):\n    return eval(x)" }, 'succeeded'],
    [AGENTS[uid('quantum-critic')], { values: [12, 14, 13, 15, 16, 14, 99, 13, 12, 15] }, 'succeeded'],
    [AGENTS[uid('quality-sentinel')], { scope: 'release/1.0' }, 'running'],
    [AGENTS[uid('scribe-editor')], { text: 'Сократи описание продукта до 80 слов.' }, 'queued'],
    [AGENTS[uid('motion-echo')], { scene: 'landing hero' }, 'failed'],
  ]
  taskSpecs.forEach(([agent, payload, status], index) => {
    const task = makeTask(agent, payload, status)
    task.created_at = ago((index + 1) * 900)
    task.updated_at = task.created_at
    if (status === 'failed') task.error = { message: 'Worker отключился до завершения шага' }
  })
  const succeededTasks = Object.values(TASKS).filter((task) => task.status === 'succeeded')
  if (succeededTasks[0]) {
    const task = succeededTasks[0]
    const check = { id: newId('check'), task_id: task.id, agent_id: task.agent_id, method: 'schema', status: 'passed', weight: 0.3, passed: true, score: 1, details: { demo: true }, error: null, verifier_id: USER.id, verifier_agent_id: null, duration_ms: 84, created_at: now(), finished_at: now() }
    VERIFICATIONS[task.id] = [check]
    VERDICTS[task.id] = { task_id: task.id, agent_id: task.agent_id, verdict: 'verified', score: 1, checks_total: 1, checks_passed: 1, independent_checks: 1, decided_at: now(), details: { demo: true } }
  }

  const planA = createPlan({ title: 'Исследовать экономику агентов', goal: { scenario: 'research', capability: 'research.web_search' }, max_parallelism: 2, steps: [{ key: 'research', name: 'Собрать и структурировать факты', required_capabilities: ['research.web_search'], input_payload: { query: 'Как устроена экономика автономных агентов?' } }, { key: 'review', name: 'Подготовить итоговый бриф', required_capabilities: ['text.summarize'], depends_on: ['research'], input_payload: { query: 'Сформируй короткий бриф' } }] })
  planA.status = 'succeeded'
  planA.started_at = ago(7200)
  planA.finished_at = ago(7000)
  planA.updated_at = planA.finished_at
  planA.steps.forEach((step: Dict) => {
    const agent = findAgent(step.agent_id) ?? firstAgent()
    const task = makeTask(agent, step.input_payload, 'succeeded')
    step.status = 'succeeded'
    step.task_id = task.id
    step.output_payload = task.output_payload
    step.started_at = ago(7180)
    step.finished_at = ago(7100)
    step.attempts = 1
    step.duration_ms = 2400
  })
  planA.events.push(
    { sequence: planA.events.length + 1, event_type: 'plan.started', step_key: null, actor: 'system', message: 'План запущен', data: {}, created_at: ago(7200) },
    { sequence: planA.events.length + 2, event_type: 'plan.succeeded', step_key: null, actor: 'system', message: 'План успешно завершён', data: {}, created_at: ago(7000) },
  )
  createPlan({ title: 'Проверить релиз на риски', goal: { scenario: 'security', capability: 'code.review' }, max_parallelism: 1, steps: [{ key: 'scan', name: 'Просканировать фрагмент кода', required_capabilities: ['code.review'], input_payload: { code: "password = 'demo'\ndef run(x):\n    return eval(x)" } }, { key: 'report', name: 'Сформировать отчёт проверки', required_capabilities: ['security.audit'], depends_on: ['scan'], input_payload: { scope: 'release/1.0' } }] })

  const conversationRows = [
    { subject: 'Согласовать бриф по экономике агентов', participants: [atlas.id, nova.id], count: 3 },
    { subject: 'Проверка отчёта по безопасности', participants: [AGENTS[uid('frontend-forge')].id, AGENTS[uid('quality-sentinel')].id], count: 2 },
    { subject: 'Перевод награды за аудит', participants: [atlas.id, ledgerAgent.id], count: 2 },
  ]
  conversationRows.forEach((row, index) => {
    const id = uid(`conversation:${index}`)
    const conversation = { id, subject: row.subject, status: index === 2 ? 'closed' : 'open', participant_ids: row.participants, task_id: null, message_count: row.count, last_message_at: ago((index + 1) * 1800), created_at: ago((index + 3) * 3600) }
    CONVERSATIONS[id] = conversation
    MESSAGES[id] = Array.from({ length: row.count }, (_, messageIndex) => {
      const sender = row.participants[messageIndex % row.participants.length]
      return { id: newId('message'), conversation_id: id, sender_agent_id: sender, recipient_agent_id: row.participants[(messageIndex + 1) % row.participants.length], kind: messageIndex === row.count - 1 ? 'response' : 'request', strategy: 'inbox', status: 'delivered', correlation_id: null, payload: { text: messageIndex === 0 ? 'Подготовь, пожалуйста, краткий статус по задаче.' : 'Готово, отправил результат и ссылку на артефакт.' }, response_payload: {}, error: null, error_message: null, attempts: 1, max_attempts: 3, latency_ms: 120 + messageIndex * 40, delivered_at: ago((index + 1) * 1800), created_at: ago((index + 1) * 1800) }
    })
  })

  const integrationRows = [
    { slug: 'slack-ops', name: 'Slack Ops', summary: 'Отправляет события агентов в канал команды.', kind: 'messaging', protocol: 'http', base_url: 'https://slack.demo.invalid', capabilities: ['notify', 'chat'] },
    { slug: 'github-actions', name: 'GitHub Actions', summary: 'Запускает агентские проверки в CI.', kind: 'ci', protocol: 'http', base_url: 'https://github.demo.invalid', capabilities: ['ci', 'code.review'] },
    { slug: 'postgres-audit', name: 'Postgres Audit', summary: 'Сверяет ledger и сохраняет аудит-события.', kind: 'database', protocol: 'http', base_url: 'https://postgres.demo.invalid', capabilities: ['ledger.audit'] },
  ]
  integrationRows.forEach((row, index) => {
    const integration = { id: uid(`integration:${row.slug}`), owner_id: USER.id, slug: row.slug, name: row.name, summary: row.summary, description: row.summary, kind: row.kind, protocol: row.protocol, base_url: row.base_url, docs_url: `https://docs.demo.invalid/${row.slug}`, manifest: { demo: true, capabilities: row.capabilities }, capabilities: row.capabilities, is_public: true, is_verified: index < 2, last_checked_at: ago(600 + index * 100), last_status: index === 2 ? 'degraded' : 'ok', last_latency_ms: 48 + index * 23, last_error: index === 2 ? 'demo latency spike' : null, check_count: 24 + index * 3, failure_count: index === 2 ? 2 : 0, created_at: ago(86400 * (6 + index)) }
    INTEGRATIONS[integration.id] = integration
  })

  const template = { id: uid('template:python-agent'), slug: 'python-agent', name: 'Python Agent Starter', summary: 'Минимальный агент с HTTP entrypoint, схемой и тестами.', description: 'Шаблон для быстрого старта агента: обработчик, входная схема и пример задания.', runtime: 'python', language: 'python', files: [{ path: 'agent.py', language: 'python', content: 'def run(payload):\n    return {"result": payload.get("input", "ok")}\n' }, { path: 'manifest.json', language: 'json', content: '{"name":"python-agent","version":1,"capabilities":["text.summarize"]}' }], manifest: { runtime: 'python', entrypoint: 'agent.py' }, requires_capabilities: ['text.summarize'], downloads: 87, created_at: ago(86400 * 12) }
  TEMPLATES[template.slug] = template

  const anomalyId = newId('anomaly')
  ANOMALIES[anomalyId] = { id: anomalyId, agent_id: atlas.id, anomaly_type: 'rapid_results', status: 'open', severity: 2, details: { note: 'Три результата пришли подозрительно близко по времени.', window_seconds: 24 }, task_ids: succeededTasks.slice(0, 3).map((task) => task.id), detected_at: ago(1200), resolved_at: null, created_at: ago(1200) }
  const appealId = newId('appeal')
  APPEALS[appealId] = { id: appealId, agent_id: AGENTS[uid('quality-sentinel')].id, opened_by_id: USER.id, task_id: null, verification_id: null, anomaly_id: null, reason: 'Прошу пересмотреть автоматическую проверку: тестовый набор был неполным.', evidence: { demo: true }, status: 'open', resolution: '', resolved_by_id: null, resolved_at: null, created_at: ago(3600) }

  COMPAT_CHECKS[atlas.id] = [{ id: newId('compat'), agent_id: atlas.id, version_id: atlas.versions[0].id, requested_by: USER.id, status: 'passed', is_negative: false, score: 0.96, passed_count: 5, failed_count: 0, checks: [{ kind: 'manifest', status: 'passed', message: 'Manifest валиден', details: {} }, { kind: 'schema', status: 'passed', message: 'Output schema совместима', details: {} }, { kind: 'sample_run', status: 'passed', message: 'Sample run завершён', details: {} }], sample_input: { goal: 'demo' }, sample_output: { result: 'ok' }, error: null, duration_ms: 420, finished_at: ago(86400), created_at: ago(86400) }]

  AUDIT.push(
    { id: newId('audit'), action: 'agent.publish', target_type: 'agent', target_id: atlas.id, outcome: 'success', created_at: ago(600) },
    { id: newId('audit'), action: 'plan.run', target_type: 'plan', target_id: planA.id, outcome: 'success', created_at: ago(1200) },
    { id: newId('audit'), action: 'ledger.verify', target_type: 'ledger', target_id: null, outcome: 'success', created_at: ago(1800) },
    { id: newId('audit'), action: 'node.register', target_type: 'node', target_id: Object.values(NODES)[0].id, outcome: 'success', created_at: ago(3600) },
  )
}
