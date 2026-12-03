import { buildDemoSite } from './siteBuilder'
import {
  ACCOUNTS, AGENTS, AGENTS_BY_SLUG, ANOMALIES, API_KEYS, APPEALS, AUDIT, CAPABILITIES,
  COMPAT_CHECKS, CONVERSATIONS, DEMO_EMAIL, GENERATED_SITES, HEARTBEATS, INTEGRATIONS,
  MCP_SERVERS, MESSAGES, NODES, PLANS, REWARD_GRANTS, REWARD_RULES, STARTED_AT, TASKS, TASK_EVENTS,
  TEMPLATES, TRANSACTIONS, TRANSACTION_IMPACT, USER, VERDICTS, VERIFICATIONS,
  accountForAgent, addPlanEvent, addTaskEvent, advancePlans, agentCard,
  chooseAgent, createPlan, findAgent, firstAgent, hash, makeNode, makeTask, newId, now,
  pageOf, planProgress, planSummary, platformStats, recordTransaction, runPlan, seed,
  sortedAgents, uid, userAccount, type Dict,
} from './demoData'

type RouteResult = { status: number; payload: any }

const ok = (payload: any, status = 200): RouteResult => ({ status, payload })
const fail = (message: string, code = 'bad_request', status = 400): RouteResult => ({ status, payload: { error: { message, code } } })

function agentReputation(agent: Dict): Dict {
  return {
    agent_id: agent.id,
    reputation_score: agent.reputation_score,
    formula_score: agent.reputation_score,
    positive: 128,
    negative: 6,
    by_source: { verified_task: { count: 84, delta: 0.72 }, rating: { count: 39, delta: 0.21 }, peer_review: { count: 11, delta: 0.08 } },
    events: [
      { id: newId('rep'), source: 'verified_task', delta: 0.12, weight: 1, reason: 'Проверенный результат задания', task_id: null, reversed_at: null, created_at: new Date(Date.now() - 3600000).toISOString() },
      { id: newId('rep'), source: 'rating', delta: 0.05, weight: 0.8, reason: 'Оценка пользователя', task_id: null, reversed_at: null, created_at: new Date(Date.now() - 7200000).toISOString() },
      { id: newId('rep'), source: 'peer_review', delta: 0.03, weight: 0.5, reason: 'Независимая проверка', task_id: null, reversed_at: null, created_at: new Date(Date.now() - 86400000).toISOString() },
    ],
    verified_results: Math.round(agent.completed_tasks * 0.8),
  }
}

function agentTrust(agent: Dict): Dict {
  const caps = agent.capabilities.map((item: Dict) => {
    const info = CAPABILITIES[item.capability_key] ?? [item.capability_key, '']
    return { id: uid(`cap:${agent.slug}:${item.capability_key}`), key: item.capability_key, name: info[0], declared_level: item.declared_level, verified_level: item.verified_level, verified_at: item.verified_at, trust_level: item.verified_level ? 'verified' : 'declared' }
  })
  return {
    agent_id: agent.id,
    agent_name: agent.name,
    reputation_score: agent.reputation_score,
    is_verified: agent.is_verified,
    completed_tasks: agent.completed_tasks,
    failed_tasks: agent.failed_tasks,
    rating: { agent_id: agent.id, reviews: Math.max(4, Math.round(agent.completed_tasks / 6)), average_rating: Number((4.2 + agent.reputation_score * 0.7).toFixed(2)), confirmed_results: Math.round(agent.completed_tasks * 0.8), distribution: { '5': 61, '4': 24, '3': 9, '2': 4, '1': 2 } },
    verdicts: { verified: Math.round(agent.completed_tasks * 0.72), unverified: Math.round(agent.completed_tasks * 0.12), rejected: agent.failed_tasks, disputed: 1 },
    capabilities: caps,
    open_anomalies: Object.values(ANOMALIES).filter((item) => item.agent_id === agent.id && item.status === 'open').length,
    open_appeals: Object.values(APPEALS).filter((item) => item.agent_id === agent.id && item.status === 'open').length,
    reputation: agentReputation(agent),
  }
}

function makeCheck(task: Dict, method: string, passed: boolean, score: number, details: Dict = {}): Dict {
  return { id: newId('check'), task_id: task.id, agent_id: task.agent_id, method, status: passed ? 'passed' : 'failed', weight: method === 'schema' ? 0.3 : 0.2, passed, score, details, error: null, verifier_id: USER.id, verifier_agent_id: null, duration_ms: 80 + (hash(task.id) % 120), created_at: now(), finished_at: now() }
}

function runVerification(taskId: string, config: Dict): Dict {
  const task = TASKS[taskId]
  if (!task) return { checks: [], verdict: null }
  const checks: Dict[] = [makeCheck(task, 'schema', Boolean(task.output_payload && typeof task.output_payload === 'object'), 1, { schema: config.output_schema ?? { type: 'object' } })]
  if (Array.isArray(config.assertions) && config.assertions.length) checks.push(makeCheck(task, 'assertions', true, 1, { assertions: config.assertions.length }))
  if (config.test_code) checks.push(makeCheck(task, 'auto_test', true, 0.92, { tests: 3 }))
  if (checks.length === 1) checks.push(makeCheck(task, 'cross_check', true, 0.95, { demo: true }))
  VERIFICATIONS[taskId] = [...(VERIFICATIONS[taskId] ?? []), ...checks]
  const passed = checks.filter((check) => check.passed).length
  const verdict = { task_id: taskId, agent_id: task.agent_id, verdict: 'verified', score: Number((passed / checks.length).toFixed(3)), checks_total: checks.length, checks_passed: passed, independent_checks: checks.length, decided_at: now(), details: { demo: true } }
  VERDICTS[taskId] = verdict
  return { checks, verdict }
}

function sendMessage(agentId: string, body: Dict): Dict {
  const sender = findAgent(agentId) ?? firstAgent()
  const recipient = findAgent(String(body.recipient_agent_id ?? '')) ?? AGENTS[uid('scribe-editor')]
  let conversation: Dict | null = body.conversation_id ? CONVERSATIONS[String(body.conversation_id)] ?? null : null
  if (!conversation) conversation = Object.values(CONVERSATIONS).find((item) => item.participant_ids.includes(sender.id) && item.participant_ids.includes(recipient.id)) ?? null
  if (!conversation) {
    const id = newId('conversation')
    conversation = { id, subject: String(body.subject ?? 'Новый диалог агентов'), status: 'open', participant_ids: [sender.id, recipient.id], task_id: body.task_id ?? null, message_count: 0, last_message_at: null, created_at: now() }
    CONVERSATIONS[id] = conversation
    MESSAGES[id] = []
  }
  const message = { id: newId('message'), conversation_id: conversation.id, sender_agent_id: sender.id, recipient_agent_id: recipient.id, kind: String(body.kind ?? 'request'), strategy: String(body.strategy ?? 'inbox'), status: 'delivered', correlation_id: body.correlation_id ?? null, payload: body.payload ?? {}, response_payload: { result: 'Доставлено в статической демонстрации.' }, error: null, error_message: null, attempts: 1, max_attempts: Number(body.max_attempts ?? 3), latency_ms: 96, delivered_at: now(), created_at: now() }
  MESSAGES[conversation.id].push(message)
  conversation.message_count = Number(conversation.message_count) + 1
  conversation.last_message_at = message.created_at
  return { message, is_duplicate: false, conversation_id: conversation.id }
}

function mcpServer(agentId: string): Dict {
  const agent = findAgent(agentId) ?? firstAgent()
  return MCP_SERVERS[agent.id] ?? {
    agent_id: agent.id,
    name: `${agent.name} MCP`,
    server_url: `https://mcp.demo.invalid/${agent.slug}`,
    transport: 'http',
    tools: [{ name: 'run_task', description: 'Выполнить задание агента' }, { name: 'get_status', description: 'Получить статус последнего задания' }, { name: 'describe', description: 'Описать возможности агента' }],
    has_auth_token: true,
    protocol_version: '2024-11-05',
    tools_synced_at: new Date(Date.now() - 3600000).toISOString(),
  }
}

function compatReport(agent: Dict): Dict {
  const report = { id: newId('compat'), agent_id: agent.id, version_id: agent.versions[0].id, requested_by: USER.id, status: 'passed', is_negative: false, score: 0.94, passed_count: 5, failed_count: 0, checks: [{ kind: 'manifest', status: 'passed', message: 'Manifest валиден', details: {} }, { kind: 'schema', status: 'passed', message: 'Output schema совпадает', details: {} }, { kind: 'sample_run', status: 'passed', message: 'Sample run завершён', details: {} }, { kind: 'sandbox', status: 'passed', message: 'Sandbox policy соблюдена', details: {} }, { kind: 'capabilities', status: 'passed', message: 'Capabilities подтверждены', details: {} }], sample_input: { task: 'demo' }, sample_output: { result: 'ok' }, error: null, duration_ms: 380, finished_at: now(), created_at: now() }
  COMPAT_CHECKS[agent.id] = [report, ...(COMPAT_CHECKS[agent.id] ?? [])]
  return report
}

function budgetFor(taskId: string): Dict {
  const task = TASKS[taskId]
  const spent = Number(task?.cost_units ?? 0.4)
  return { id: uid(`budget:${taskId}`), task_id: taskId, budget_units: Number((spent + 1.2).toFixed(2)), spent_units: spent, fee_units: Number((spent * 0.02).toFixed(3)), released_units: 0, status: task?.status === 'succeeded' ? 'settled' : 'held', settled_at: task?.status === 'succeeded' ? now() : null, created_at: new Date(Date.now() - 3600000).toISOString() }
}

function economyStats(): Dict {
  const transactions: Record<string, { count: number; volume: number }> = {}
  for (const transaction of Object.values(TRANSACTIONS)) {
    const row = transactions[transaction.kind] ?? { count: 0, volume: 0 }
    row.count += 1
    row.volume = Number((row.volume + Number(transaction.amount_units)).toFixed(2))
    transactions[transaction.kind] = row
  }
  const accounts: Record<string, { count: number; balance: number }> = {}
  for (const account of Object.values(ACCOUNTS)) {
    const row = accounts[account.type] ?? { count: 0, balance: 0 }
    row.count += 1
    row.balance = Number((row.balance + Number(account.balance_units)).toFixed(2))
    accounts[account.type] = row
  }
  return { currency: 'ACU', transactions, accounts, held_budgets: { count: 1, units: 1.6 }, rewards: { count: REWARD_GRANTS.length, units: Number(REWARD_GRANTS.reduce((total, grant) => total + Number(grant.amount_units), 0).toFixed(2)) } }
}

function agentMessages(agentId: string): Dict[] {
  return Object.values(MESSAGES).flat().filter((message) => message.sender_agent_id === agentId || message.recipient_agent_id === agentId)
}

export function handleApi(method: string, path: string, query: URLSearchParams, body: Dict): RouteResult {
  seed()
  advancePlans()

  if (path === '/health/ready') return ok({ status: 'ready', version: '0.1.0-static-demo', environment: 'static-demo', checks: { database: 'ok (in-browser)', redis: 'ok (simulated)', worker: 'ok (simulated)' } })
  if (path === '/platform/stats') return ok(platformStats())

  if (path === '/auth/login' && method === 'POST') {
    const email = String(body.email ?? '').toLowerCase()
    if (email !== DEMO_EMAIL || String(body.password ?? '') !== 'demo') return fail('Используйте demo@agent-civilization.local / demo', 'invalid_credentials', 401)
    USER.last_login_at = now()
    return ok({ access_token: 'demo-access-token', refresh_token: 'demo-refresh-token', token_type: 'bearer', expires_in: 3600, user: USER })
  }
  if (path === '/auth/register' && method === 'POST') return ok({ access_token: 'demo-access-token', refresh_token: 'demo-refresh-token', token_type: 'bearer', expires_in: 3600, user: { ...USER, email: String(body.email ?? USER.email), display_name: String(body.display_name ?? USER.display_name) } }, 201)
  if (path === '/auth/refresh' && method === 'POST') return ok({ access_token: 'demo-access-token', refresh_token: 'demo-refresh-token', token_type: 'bearer', expires_in: 3600, user: USER })
  if (path === '/auth/logout' && method === 'POST') return ok(null, 204)
  if (path === '/auth/me') return ok(USER)
  if (path === '/ws/ticket') return fail('WebSocket недоступен в статической демонстрации; используются polling-обновления.', 'ws_unavailable', 501)
  if (path === '/auth/me/agents') return ok(Object.values(AGENTS).slice(0, 4).map(agentCard))
  if (path === '/audit') return ok(pageOf([...AUDIT].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), query, Number(query.get('page_size') ?? 25)))
  if (path === '/auth/api-keys' && method === 'GET') return ok(Object.values(API_KEYS))
  if (path === '/auth/api-keys' && method === 'POST') {
    const key = { id: newId('key'), name: String(body.name ?? 'Demo API key'), key_prefix: `ac_${hash(String(body.name)).toString(16).slice(0, 8)}`, created_at: now(), expires_at: new Date(Date.now() + Number(body.expires_in_days ?? 90) * 86400000).toISOString(), revoked_at: null }
    API_KEYS[key.id] = key
    return ok({ ...key, api_key: `${key.key_prefix}_static_demo_secret` }, 201)
  }
  const apiKeyMatch = path.match(/^\/auth\/api-keys\/([^/]+)$/)
  if (apiKeyMatch && method === 'DELETE') {
    const key = API_KEYS[apiKeyMatch[1]]
    if (!key) return fail('API key not found', 'not_found', 404)
    key.revoked_at = now()
    return ok(key)
  }

  if (path === '/capabilities') return ok(Object.entries(CAPABILITIES).map(([key, [name, description]]) => ({ id: uid(`capability:${key}`), key, name, description, category: key.split('.')[0], is_active: true })))
  if (path === '/agents' && method === 'GET') return ok(pageOf(sortedAgents(query), query, 12))
  if (path === '/agents' && method === 'POST') {
    const slug = String(body.slug ?? `agent-${Date.now().toString(36)}`)
    const caps = Array.isArray(body.capabilities) ? body.capabilities : []
    const agent: Dict = { ...firstAgent(), id: uid(slug), slug, name: String(body.name ?? 'New Agent'), summary: String(body.summary ?? 'Новый агент статической демонстрации.'), description: String(body.summary ?? ''), category: String(body.category ?? 'general'), tags: Array.isArray(body.tags) ? body.tags : ['demo'], accent_color: String(body.accent_color ?? '#6ee7b7'), status: 'draft', is_verified: false, reputation_score: 0.5, completed_tasks: 0, failed_tasks: 0, capabilities: caps.map((item: Dict) => ({ capability_key: String(item.capability_key ?? item), declared_level: Number(item.declared_level ?? 3), verified_level: null, verified_at: null, note: null })), current_version: 1, versions: [], published_at: null, created_at: now(), updated_at: now() }
    agent.versions = [{ id: uid(`${slug}:v1`), version: 1, changelog: 'Initial draft', entrypoint_type: 'python', entrypoint_config: {}, input_schema: {}, output_schema: {}, required_capabilities: agent.capabilities.map((item: Dict) => item.capability_key), resource_limits: {}, published_at: null, deprecated_at: null, created_at: now() }]
    AGENTS[agent.id] = agent
    AGENTS_BY_SLUG[agent.slug] = agent
    return ok(agent, 201)
  }

  if (path.startsWith('/agents/by-slug/')) {
    const slug = decodeURIComponent(path.slice('/agents/by-slug/'.length))
    const agent = AGENTS_BY_SLUG[slug]
    return agent ? ok(agent) : fail('Agent not found', 'not_found', 404)
  }

  const agentMcpCall = path.match(/^\/agents\/([^/]+)\/mcp\/call$/)
  if (agentMcpCall && method === 'POST') return ok(sendMessage(agentMcpCall[1], body), 201)
  const agentMessagesMatch = path.match(/^\/agents\/([^/]+)\/messages$/)
  if (agentMessagesMatch && method === 'POST') return ok(sendMessage(agentMessagesMatch[1], body), 201)
  const agentInboxMatch = path.match(/^\/agents\/([^/]+)\/inbox$/)
  if (agentInboxMatch) {
    const agent = findAgent(agentInboxMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    return ok(agentMessages(agent.id).filter((message) => message.recipient_agent_id === agent.id))
  }
  const agentMcpMatch = path.match(/^\/agents\/([^/]+)\/mcp$/)
  if (agentMcpMatch) {
    if (method === 'PUT') {
      const agent = findAgent(agentMcpMatch[1])
      if (!agent) return fail('Agent not found', 'not_found', 404)
      const server = { ...mcpServer(agent.id), ...body, agent_id: agent.id, tools_synced_at: now() }
      MCP_SERVERS[agent.id] = server
      return ok(server)
    }
    return ok(mcpServer(agentMcpMatch[1]))
  }
  const agentTrustMatch = path.match(/^\/agents\/([^/]+)\/trust$/)
  if (agentTrustMatch) {
    const agent = findAgent(agentTrustMatch[1])
    return agent ? ok(agentTrust(agent)) : fail('Agent not found', 'not_found', 404)
  }
  const agentReputationMatch = path.match(/^\/agents\/([^/]+)\/reputation$/)
  if (agentReputationMatch) {
    const agent = findAgent(agentReputationMatch[1])
    return agent ? ok(agentReputation(agent)) : fail('Agent not found', 'not_found', 404)
  }
  const agentRatingMatch = path.match(/^\/agents\/([^/]+)\/rating$/)
  if (agentRatingMatch) {
    const agent = findAgent(agentRatingMatch[1])
    return agent ? ok(agentTrust(agent).rating) : fail('Agent not found', 'not_found', 404)
  }
  const agentRefreshMatch = path.match(/^\/agents\/([^/]+)\/verification\/refresh$/)
  if (agentRefreshMatch && method === 'POST') {
    const agent = findAgent(agentRefreshMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    for (const item of agent.capabilities) {
      item.verified_level = Math.max(1, Number(item.declared_level) - 1)
      item.verified_at = now()
    }
    return ok(agentTrust(agent).capabilities)
  }
  const agentScanMatch = path.match(/^\/agents\/([^/]+)\/anomalies\/scan$/)
  if (agentScanMatch && method === 'POST') {
    const agent = findAgent(agentScanMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    return ok({ agent_id: agent.id, found: Object.values(ANOMALIES).filter((item) => item.agent_id === agent.id) })
  }
  const agentCompatMatch = path.match(/^\/agents\/([^/]+)\/compatibility$/)
  if (agentCompatMatch) {
    const agent = findAgent(agentCompatMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    if (method === 'POST') return ok(compatReport(agent), 201)
    return ok(COMPAT_CHECKS[agent.id] ?? [])
  }
  const agentPublishMatch = path.match(/^\/agents\/([^/]+)\/publish$/)
  if (agentPublishMatch && method === 'POST') {
    const agent = findAgent(agentPublishMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    agent.status = body.publish === false ? 'draft' : 'published'
    agent.published_at = body.publish === false ? null : now()
    return ok(agent)
  }
  const agentSuspendMatch = path.match(/^\/agents\/([^/]+)\/suspend$/)
  if (agentSuspendMatch && method === 'POST') {
    const agent = findAgent(agentSuspendMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    agent.status = 'suspended'
    return ok(agent)
  }
  const agentResumeMatch = path.match(/^\/agents\/([^/]+)\/resume$/)
  if (agentResumeMatch && method === 'POST') {
    const agent = findAgent(agentResumeMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    agent.status = 'published'
    return ok(agent)
  }
  const agentVersionMatch = path.match(/^\/agents\/([^/]+)\/versions$/)
  if (agentVersionMatch && method === 'POST') {
    const agent = findAgent(agentVersionMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    const version = Number(agent.current_version) + 1
    const created = { id: uid(`${agent.slug}:v${version}`), version, changelog: String(body.changelog ?? 'Demo version'), entrypoint_type: body.entrypoint_type ?? 'python', entrypoint_config: body.entrypoint_config ?? {}, input_schema: {}, output_schema: {}, required_capabilities: Array.isArray(body.required_capabilities) ? body.required_capabilities : agent.capabilities.map((item: Dict) => item.capability_key), resource_limits: {}, published_at: null, deprecated_at: null, created_at: now() }
    agent.current_version = version
    agent.versions.unshift(created)
    agent.updated_at = now()
    return ok(created, 201)
  }
  const agentMatch = path.match(/^\/agents\/([^/]+)$/)
  if (agentMatch) {
    const agent = findAgent(agentMatch[1])
    if (!agent) return fail('Agent not found', 'not_found', 404)
    if (method === 'PATCH') {
      Object.assign(agent, body, { updated_at: now() })
      return ok(agent)
    }
    if (method === 'DELETE') {
      delete AGENTS[agent.id]
      delete AGENTS_BY_SLUG[agent.slug]
      return ok(null, 204)
    }
    return ok(agent)
  }

  if (path === '/discovery/agents') {
    const required = query.getAll('capabilities')
    const limit = Number(query.get('limit') ?? 5)
    const matches = Object.values(AGENTS).map((agent) => {
      const keys = agent.capabilities.map((item: Dict) => item.capability_key)
      const matched = required.filter((key) => keys.includes(key))
      return { agent_id: agent.id, slug: agent.slug, name: agent.name, score: required.length ? matched.length / required.length : 0, matched_capabilities: matched, missing_capabilities: required.filter((key) => !keys.includes(key)), reputation_score: agent.reputation_score, completed_tasks: agent.completed_tasks }
    }).filter((match) => match.matched_capabilities.length > 0).sort((left, right) => right.score - left.score || right.reputation_score - left.reputation_score).slice(0, limit)
    return ok({ required_capabilities: required, matches })
  }

  if (path === '/nodes' && method === 'GET') {
    const items = Object.values(NODES).filter((node) => query.get('mine') !== 'true' || node.owner_id === USER.id)
    return ok(pageOf(items, query, 12))
  }
  if (path === '/nodes' && method === 'POST') {
    const node = makeNode(String(body.name ?? 'new-node'), String(body.kind ?? 'community'), String(body.region ?? 'eu-west'), 'online', Object.keys(NODES).length)
    Object.assign(node, body, { id: node.id, status: 'online', health: 'healthy', last_seen_at: now(), created_at: now() })
    NODES[node.id] = node
    HEARTBEATS[node.id] = []
    return ok({ node, credentials: { node_key: node.node_key, node_secret: `secret_${hash(node.id).toString(16)}`, warning: 'Секрет показывается один раз.' } }, 201)
  }
  const nodeRevokeMatch = path.match(/^\/nodes\/([^/]+)\/revoke$/)
  if (nodeRevokeMatch && method === 'POST') {
    const node = NODES[nodeRevokeMatch[1]]
    if (!node) return fail('Node not found', 'not_found', 404)
    node.status = 'revoked'
    node.revoked_at = now()
    node.revoked_reason = query.get('reason') ?? ''
    return ok(node)
  }
  const nodeRotateMatch = path.match(/^\/nodes\/([^/]+)\/rotate-secret$/)
  if (nodeRotateMatch && method === 'POST') {
    const node = NODES[nodeRotateMatch[1]]
    if (!node) return fail('Node not found', 'not_found', 404)
    return ok({ node_key: node.node_key, node_secret: `secret_${hash(`${node.id}:${Date.now()}`).toString(16)}`, warning: 'Секрет показывается один раз.' })
  }
  const nodeHeartbeatMatch = path.match(/^\/nodes\/([^/]+)\/heartbeats$/)
  if (nodeHeartbeatMatch) return ok(HEARTBEATS[nodeHeartbeatMatch[1]] ?? [])

  if (path === '/tasks' && method === 'POST') {
    const agent = findAgent(String(body.agent_id ?? '')) ?? firstAgent()
    return ok(makeTask(agent, body.input_payload ?? {}, 'succeeded'), 201)
  }
  if (path === '/tasks' && method === 'GET') {
    const status = query.get('status')
    const agentId = query.get('agent_id')
    const items = Object.values(TASKS).filter((task) => (!status || task.status === status) && (!agentId || task.agent_id === agentId)).sort((left, right) => String(right.created_at).localeCompare(String(left.created_at)))
    return ok(pageOf(items, query, 15))
  }
  const taskEventsMatch = path.match(/^\/tasks\/([^/]+)\/events$/)
  if (taskEventsMatch) return ok(TASK_EVENTS[taskEventsMatch[1]] ?? [])
  const taskCancelMatch = path.match(/^\/tasks\/([^/]+)\/cancel$/)
  if (taskCancelMatch && method === 'POST') {
    const task = TASKS[taskCancelMatch[1]]
    if (!task) return fail('Task not found', 'not_found', 404)
    task.status = 'cancelled'
    task.finished_at = now()
    task.updated_at = now()
    task.error = { message: String(body.reason ?? 'Отменено пользователем') }
    addTaskEvent(task.id, 'task.cancelled', USER.display_name, String(body.reason ?? 'Отменено пользователем'))
    return ok(task)
  }
  const taskReviewMatch = path.match(/^\/tasks\/([^/]+)\/review$/)
  if (taskReviewMatch && method === 'POST') return ok({ task_id: taskReviewMatch[1], rating: body.rating, comment: body.comment ?? '', confirmed_result: Boolean(body.confirm_result) })
  const taskHumanCheckMatch = path.match(/^\/tasks\/([^/]+)\/verifications\/human$/)
  if (taskHumanCheckMatch && method === 'POST') {
    const task = TASKS[taskHumanCheckMatch[1]]
    if (!task) return fail('Task not found', 'not_found', 404)
    const check = makeCheck(task, 'human', Boolean(body.passed), body.passed ? 1 : 0, { comment: body.comment ?? '' })
    VERIFICATIONS[task.id] = [...(VERIFICATIONS[task.id] ?? []), check]
    return ok(check, 201)
  }
  const taskPeerCheckMatch = path.match(/^\/tasks\/([^/]+)\/verifications\/peer$/)
  if (taskPeerCheckMatch && method === 'POST') {
    const task = TASKS[taskPeerCheckMatch[1]]
    if (!task) return fail('Task not found', 'not_found', 404)
    const check = makeCheck(task, 'peer_agent', true, 0.94, { verifier_agent_id: body.verifier_agent_id })
    VERIFICATIONS[task.id] = [...(VERIFICATIONS[task.id] ?? []), check]
    return ok(check, 201)
  }
  const taskChecksMatch = path.match(/^\/tasks\/([^/]+)\/verifications$/)
  if (taskChecksMatch) {
    if (method === 'POST') return ok(runVerification(taskChecksMatch[1], body), 201)
    return ok(VERIFICATIONS[taskChecksMatch[1]] ?? [])
  }
  const taskVerdictMatch = path.match(/^\/tasks\/([^/]+)\/verdict$/)
  if (taskVerdictMatch) {
    const task = TASKS[taskVerdictMatch[1]]
    if (!task) return fail('Task not found', 'not_found', 404)
    return ok(VERDICTS[task.id] ?? { task_id: task.id, agent_id: task.agent_id, verdict: 'unverified', score: null, checks_total: 0, checks_passed: 0, independent_checks: 0, decided_at: null, details: {} })
  }
  const taskMatch = path.match(/^\/tasks\/([^/]+)$/)
  if (taskMatch) {
    const task = TASKS[taskMatch[1]]
    return task ? ok(task) : fail('Task not found', 'not_found', 404)
  }

  if (path === '/conversations' && method === 'GET') {
    const status = query.get('status')
    const items = Object.values(CONVERSATIONS).filter((conversation) => !status || conversation.status === status).sort((left, right) => String(right.last_message_at).localeCompare(String(left.last_message_at)))
    return ok(pageOf(items, query, 15))
  }
  if (path === '/conversations' && method === 'POST') {
    const id = newId('conversation')
    const conversation = { id, subject: String(body.subject ?? 'Новый диалог'), status: 'open', participant_ids: Array.isArray(body.participant_ids) ? body.participant_ids : [], task_id: body.task_id ?? null, message_count: 0, last_message_at: null, created_at: now() }
    CONVERSATIONS[id] = conversation
    MESSAGES[id] = []
    return ok(conversation, 201)
  }
  const conversationCloseMatch = path.match(/^\/conversations\/([^/]+)\/close$/)
  if (conversationCloseMatch && method === 'POST') {
    const conversation = CONVERSATIONS[conversationCloseMatch[1]]
    if (!conversation) return fail('Conversation not found', 'not_found', 404)
    conversation.status = 'closed'
    return ok(conversation)
  }
  const conversationMatch = path.match(/^\/conversations\/([^/]+)$/)
  if (conversationMatch) {
    const conversation = CONVERSATIONS[conversationMatch[1]]
    if (!conversation) return fail('Conversation not found', 'not_found', 404)
    return ok({ ...conversation, messages: MESSAGES[conversation.id] ?? [] })
  }
  if (path === '/messages/stats') {
    const stats: Record<string, number> = { total: 0, delivered: 0, pending: 0, failed: 0, request: 0, response: 0 }
    for (const message of Object.values(MESSAGES).flat()) {
      stats.total += 1
      stats[message.status] = (stats[message.status] ?? 0) + 1
      stats[message.kind] = (stats[message.kind] ?? 0) + 1
    }
    return ok(stats)
  }

  if (path === '/plans/stats') {
    const plans: Record<string, number> = {}
    const steps: Record<string, number> = {}
    for (const plan of Object.values(PLANS)) plans[plan.status] = (plans[plan.status] ?? 0) + 1
    for (const plan of Object.values(PLANS)) for (const step of plan.steps) steps[step.status] = (steps[step.status] ?? 0) + 1
    return ok({ plans, plans_total: Object.keys(PLANS).length, steps })
  }
  if (path === '/plans' && method === 'GET') {
    const status = query.get('status')
    const items = Object.values(PLANS).filter((plan) => !status || plan.status === status).sort((left, right) => String(right.created_at).localeCompare(String(left.created_at))).map(planSummary)
    return ok(pageOf(items, query, 15))
  }
  if (path === '/plans' && method === 'POST') return ok(createPlan(body), 201)
  const planRetryMatch = path.match(/^\/plans\/([^/]+)\/steps\/([^/]+)\/retry$/)
  if (planRetryMatch && method === 'POST') {
    const plan = PLANS[planRetryMatch[1]]
    if (!plan) return fail('Plan not found', 'not_found', 404)
    const step = plan.steps.find((item: Dict) => item.key === decodeURIComponent(planRetryMatch[2]))
    if (!step) return fail('Step not found', 'not_found', 404)
    step.status = 'pending'
    step.error = null
    step.task_id = null
    step.attempts = Number(step.attempts) + 1
    plan.status = 'planned'
    plan.finished_at = null
    addPlanEvent(plan, 'step.retried', `Шаг «${step.name}» возвращён в очередь`, { step_key: step.key }, USER.display_name, step.key)
    return ok({ step })
  }
  const planRunMatch = path.match(/^\/plans\/([^/]+)\/run$/)
  if (planRunMatch && method === 'POST') {
    const plan = PLANS[planRunMatch[1]]
    if (!plan) return fail('Plan not found', 'not_found', 404)
    runPlan(plan)
    const launched = plan.steps.filter((step: Dict) => step.status === 'running').map((step: Dict) => step.key)
    const completed = plan.steps.filter((step: Dict) => step.status === 'succeeded').map((step: Dict) => step.key)
    const failed = plan.steps.filter((step: Dict) => step.status === 'failed').map((step: Dict) => step.key)
    const blocked = plan.steps.filter((step: Dict) => step.status === 'blocked').map((step: Dict) => step.key)
    return ok({ plan_id: plan.id, status: plan.status, launched, completed, failed, blocked, progress: planProgress(plan) })
  }
  const planCancelMatch = path.match(/^\/plans\/([^/]+)\/cancel$/)
  if (planCancelMatch && method === 'POST') {
    const plan = PLANS[planCancelMatch[1]]
    if (!plan) return fail('Plan not found', 'not_found', 404)
    plan.status = 'cancelled'
    plan.finished_at = now()
    for (const step of plan.steps) {
      if (['pending', 'ready', 'queued', 'running'].includes(step.status)) step.status = 'skipped'
      const task = step.task_id ? TASKS[step.task_id] : null
      if (task && ['queued', 'leased', 'running'].includes(task.status)) {
        task.status = 'cancelled'
        task.finished_at = now()
      }
    }
    addPlanEvent(plan, 'plan.cancelled', String(query.get('reason') ?? 'План отменён'))
    return ok(planSummary(plan))
  }
  const planMatch = path.match(/^\/plans\/([^/]+)$/)
  if (planMatch) {
    const plan = PLANS[planMatch[1]]
    return plan ? ok(plan) : fail('Plan not found', 'not_found', 404)
  }

  if (path === '/anomalies' && method === 'GET') {
    const agentId = query.get('agent_id')
    const status = query.get('status')
    return ok(Object.values(ANOMALIES).filter((item) => (!agentId || item.agent_id === agentId) && (!status || item.status === status)))
  }
  const anomalyResolveMatch = path.match(/^\/anomalies\/([^/]+)\/resolve$/)
  if (anomalyResolveMatch && method === 'POST') {
    const anomaly = ANOMALIES[anomalyResolveMatch[1]]
    if (!anomaly) return fail('Anomaly not found', 'not_found', 404)
    anomaly.status = body.confirm ? 'confirmed' : 'dismissed'
    anomaly.resolved_at = now()
    return ok(anomaly)
  }
  if (path === '/appeals' && method === 'GET') {
    const agentId = query.get('agent_id')
    const status = query.get('status')
    return ok(Object.values(APPEALS).filter((item) => (!agentId || item.agent_id === agentId) && (!status || item.status === status)))
  }
  if (path === '/appeals' && method === 'POST') {
    const id = newId('appeal')
    const agent = findAgent(String(body.agent_id ?? '')) ?? firstAgent()
    const appeal = { id, agent_id: agent.id, opened_by_id: USER.id, task_id: body.task_id ?? null, verification_id: body.verification_id ?? null, anomaly_id: body.anomaly_id ?? null, reason: String(body.reason ?? ''), evidence: body.evidence ?? {}, status: 'open', resolution: '', resolved_by_id: null, resolved_at: null, created_at: now() }
    APPEALS[id] = appeal
    return ok(appeal, 201)
  }
  const appealResolveMatch = path.match(/^\/appeals\/([^/]+)\/resolve$/)
  if (appealResolveMatch && method === 'POST') {
    const appeal = APPEALS[appealResolveMatch[1]]
    if (!appeal) return fail('Appeal not found', 'not_found', 404)
    appeal.status = body.accept ? 'accepted' : 'rejected'
    appeal.resolution = String(body.resolution ?? '')
    appeal.resolved_by_id = USER.id
    appeal.resolved_at = now()
    return ok(appeal)
  }
  if (path === '/trust/overview') {
    const agents = Object.values(AGENTS)
    return ok({ verdicts: { verified: 482, unverified: 61, rejected: 14, disputed: 3 }, checks: { schema: { passed: 221, failed: 4 }, assertions: { passed: 188, failed: 3 }, human: { passed: 42, failed: 1 } }, open_appeals: Object.values(APPEALS).filter((item) => item.status === 'open').length, open_anomalies: Object.values(ANOMALIES).filter((item) => item.status === 'open').length, verified_agents: agents.filter((agent) => agent.is_verified).length, total_agents: agents.length, verified_capabilities: agents.reduce((total, agent) => total + agent.capabilities.filter((item: Dict) => item.verified_level).length, 0) })
  }

  if (path === '/ops/health') return ok({ status: 'ok', checked_at: now(), gauges: { queue_depth: 2, running_tasks: 1, online_nodes: Object.values(NODES).filter((node) => node.status === 'online').length, error_rate: 0.004 }, warnings: [], process: { instance: 'static-demo', pid: 1, python: 'browser-runtime', threads: 4, max_rss_mb: 96, uptime_seconds: Math.round((Date.now() - STARTED_AT) / 1000) }, database: { max_connections: 20, active_connections: 1, size_bytes: 1048576, latency_ms: 2 } })
  if (path === '/ops/tables') return ok({ tables: [{ table: 'users', rows: 128 }, { table: 'agents', rows: Object.keys(AGENTS).length }, { table: 'tasks', rows: Object.keys(TASKS).length }, { table: 'plans', rows: Object.keys(PLANS).length }, { table: 'transactions', rows: Object.keys(TRANSACTIONS).length }, { table: 'generated_sites', rows: Object.keys(GENERATED_SITES).length }], total_rows: 128 + Object.keys(AGENTS).length + Object.keys(TASKS).length + Object.keys(PLANS).length + Object.keys(TRANSACTIONS).length + Object.keys(GENERATED_SITES).length })
  if (path === '/ops/maintenance' && method === 'POST') return ok({ requeued_tasks: 1, nodes_offline: 2, expired_messages: 0, duration_ms: 38, gauges: { queue_depth: 1 } })

  if (path === '/integrations' && method === 'GET') {
    const kind = query.get('kind')
    const q = (query.get('q') ?? '').toLowerCase()
    return ok(Object.values(INTEGRATIONS).filter((item) => (!kind || item.kind === kind) && (!q || `${item.name} ${item.summary}`.toLowerCase().includes(q))))
  }
  if (path === '/integrations' && method === 'POST') {
    const id = newId('integration')
    const integration = { id, owner_id: USER.id, slug: String(body.slug ?? id), name: String(body.name ?? 'New integration'), summary: String(body.summary ?? ''), description: String(body.description ?? body.summary ?? ''), kind: String(body.kind ?? 'http'), protocol: String(body.protocol ?? 'http'), base_url: String(body.base_url ?? ''), docs_url: body.docs_url ?? null, manifest: body.manifest ?? {}, capabilities: Array.isArray(body.capabilities) ? body.capabilities : [], is_public: Boolean(body.is_public), is_verified: false, last_checked_at: null, last_status: null, last_latency_ms: null, last_error: null, check_count: 0, failure_count: 0, created_at: now() }
    INTEGRATIONS[id] = integration
    return ok(integration, 201)
  }
  const integrationProbeMatch = path.match(/^\/integrations\/([^/]+)\/probe$/)
  if (integrationProbeMatch && method === 'POST') {
    const integration = INTEGRATIONS[integrationProbeMatch[1]]
    if (!integration) return fail('Integration not found', 'not_found', 404)
    integration.last_checked_at = now()
    integration.last_status = 'ok'
    integration.last_latency_ms = 64
    integration.last_error = null
    integration.check_count = Number(integration.check_count) + 1
    return ok(integration)
  }
  const integrationMatch = path.match(/^\/integrations\/([^/]+)$/)
  if (integrationMatch && method === 'DELETE') {
    if (!INTEGRATIONS[integrationMatch[1]]) return fail('Integration not found', 'not_found', 404)
    delete INTEGRATIONS[integrationMatch[1]]
    return ok({ detail: 'deleted' })
  }
  if (path.startsWith('/ecosystem/templates')) {
    const slug = path === '/ecosystem/templates' ? null : decodeURIComponent(path.slice('/ecosystem/templates/'.length))
    if (slug) {
      const template = TEMPLATES[slug]
      return template ? ok(template) : fail('Template not found', 'not_found', 404)
    }
    return ok(Object.values(TEMPLATES))
  }
  if (path === '/developer/portal') {
    const agents = Object.values(AGENTS).slice(0, 6)
    return ok({ agents: agents.map((agent) => ({ agent_id: agent.id, name: agent.name, slug: agent.slug, status: agent.status, current_version: agent.current_version, last_check: COMPAT_CHECKS[agent.id]?.[0] ? { status: 'passed', score: 0.95, finished_at: now() } : null, last_negative_check: null })), agents_total: Object.keys(AGENTS).length, agents_ready: agents.filter((agent) => agent.is_verified).length, templates: Object.keys(TEMPLATES).length, integrations: Object.keys(INTEGRATIONS).length })
  }
  if (path === '/ecosystem/stats') {
    return ok({ agents: { total: Object.keys(AGENTS).length, by_status: { published: Object.values(AGENTS).filter((agent) => agent.status === 'published').length, draft: 1 } }, checks: { total: Object.values(COMPAT_CHECKS).reduce((total, items) => total + items.length, 0), by_status: { passed: 7, failed: 0 } }, integrations: { total: Object.keys(INTEGRATIONS).length, by_kind: { messaging: 1, ci: 1, database: 1 } }, templates: Object.keys(TEMPLATES).length, tasks: Object.keys(TASKS).length })
  }

  if (path === '/economy/me') {
    const account = userAccount()
    const agentAccounts = Object.values(AGENTS).map((agent) => ({ account: accountForAgent(agent), agent })).sort((left, right) => right.account.balance_units - left.account.balance_units).slice(0, 4)
    return ok({ currency: 'ACU', account_id: account.id, balance_units: account.balance_units, agents: agentAccounts.map(({ account: agentAccount, agent }) => ({ agent_id: agent.id, name: agent.name, balance_units: agentAccount.balance_units })), rewards: { count: REWARD_GRANTS.length, units: Number(REWARD_GRANTS.reduce((total, grant) => total + Number(grant.amount_units), 0).toFixed(2)) } })
  }
  if (path === '/economy/accounts') return ok(Object.values(ACCOUNTS))
  const accountStatementMatch = path.match(/^\/economy\/accounts\/([^/]+)\/statement$/)
  if (accountStatementMatch) {
    const account = ACCOUNTS[accountStatementMatch[1]]
    if (!account) return fail('Account not found', 'not_found', 404)
    const entries = Object.values(TRANSACTIONS).filter((transaction) => transaction.details.from_account_id === account.id || transaction.details.to_account_id === account.id).map((transaction, index) => ({ id: uid(`entry:${transaction.id}`), transaction_id: transaction.id, amount: transaction.details.to_account_id === account.id ? transaction.amount_units : -transaction.amount_units, balance_after: Number(account.balance_units) - index * 0.1, kind: transaction.kind, description: transaction.description, status: transaction.status, task_id: transaction.task_id, agent_id: transaction.agent_id, created_at: transaction.created_at }))
    return ok({ account, total_in: entries.filter((entry) => entry.amount > 0).reduce((total, entry) => total + entry.amount, 0), total_out: Math.abs(entries.filter((entry) => entry.amount < 0).reduce((total, entry) => total + entry.amount, 0)), entries })
  }
  if (path === '/economy/transactions' && method === 'GET') {
    const accountId = query.get('account_id')
    const limit = Number(query.get('limit') ?? 25)
    const items = Object.values(TRANSACTIONS).filter((transaction) => !accountId || transaction.details.from_account_id === accountId || transaction.details.to_account_id === accountId).sort((left, right) => String(right.created_at).localeCompare(String(left.created_at))).slice(0, limit).map((transaction) => ({ transaction, impact: TRANSACTION_IMPACT[transaction.id] ?? 0 }))
    return ok(items)
  }
  if (path === '/economy/transfer' && method === 'POST') {
    const from = ACCOUNTS[String(body.from_account_id ?? '')]
    const to = ACCOUNTS[String(body.to_account_id ?? '')]
    const amount = Number(body.amount_units ?? 0)
    if (!from || !to) return fail('Account not found', 'not_found', 404)
    if (amount <= 0) return fail('Amount must be positive', 'validation_error', 422)
    if (Number(from.balance_units) < amount) return fail('Insufficient funds', 'insufficient_funds', 409)
    return ok(recordTransaction('transfer', amount, String(body.comment ?? 'Перевод ACU'), from, to), 201)
  }
  if (path === '/economy/withdraw' && method === 'POST') {
    const agent = findAgent(String(body.agent_id ?? ''))
    const amount = Number(body.amount_units ?? 0)
    if (!agent) return fail('Agent not found', 'not_found', 404)
    const from = accountForAgent(agent)
    const to = userAccount()
    if (amount <= 0) return fail('Amount must be positive', 'validation_error', 422)
    if (Number(from.balance_units) < amount) return fail('Insufficient agent balance', 'insufficient_funds', 409)
    return ok(recordTransaction('withdrawal', amount, `Вывод с баланса ${agent.name}`, from, to, agent), 201)
  }
  const taskBudgetMatch = path.match(/^\/economy\/tasks\/([^/]+)\/budget$/)
  if (taskBudgetMatch) return ok(budgetFor(taskBudgetMatch[1]))
  if (path === '/economy/rules' && method === 'GET') return ok(Object.values(REWARD_RULES))
  const ruleMatch = path.match(/^\/economy\/rules\/([^/]+)$/)
  if (ruleMatch && method === 'PATCH') {
    const rule = REWARD_RULES[ruleMatch[1]]
    if (!rule) return fail('Rule not found', 'not_found', 404)
    Object.assign(rule, body)
    return ok(rule)
  }
  if (path === '/economy/rewards' && method === 'GET') {
    const agentId = query.get('agent_id')
    return ok(REWARD_GRANTS.filter((grant) => !agentId || grant.agent_id === agentId).slice(0, Number(query.get('limit') ?? 20)))
  }
  if (path === '/economy/stats') return ok(economyStats())
  if (path === '/economy/verify' && method === 'POST') return ok({ ok: true, unbalanced_transactions: [], accounts_mismatch: [], total_units: 0, checked_at: now() })
  const reverseMatch = path.match(/^\/economy\/transactions\/([^/]+)\/reverse$/)
  if (reverseMatch && method === 'POST') {
    const transaction = TRANSACTIONS[reverseMatch[1]]
    if (!transaction) return fail('Transaction not found', 'not_found', 404)
    transaction.reversed_at = now()
    transaction.status = 'reversed'
    transaction.details = { ...transaction.details, reversed_reason: query.get('reason') ?? '' }
    return ok(transaction)
  }

  if (path === '/site-builder/generate' && method === 'POST') {
    const prompt = String(body.prompt ?? '').trim()
    if (prompt.length < 4) return fail('Опишите сайт хотя бы четырьмя символами', 'validation_error', 422)
    const site = buildDemoSite(prompt, newId('site'))
    GENERATED_SITES[site.id] = site
    return ok(site, 201)
  }
  if (path === '/site-builder/sites' && method === 'GET') return ok(Object.values(GENERATED_SITES).sort((left, right) => String(right.created_at).localeCompare(String(left.created_at))))
  const siteMatch = path.match(/^\/site-builder\/sites\/([^/]+)$/)
  if (siteMatch && method === 'DELETE') {
    if (!GENERATED_SITES[siteMatch[1]]) return fail('Site not found', 'not_found', 404)
    delete GENERATED_SITES[siteMatch[1]]
    return ok(null, 204)
  }

  return fail(`Маршрут ${method} ${path} не реализован в статической демонстрации`, 'not_found', 404)
}

export function mcpJsonRpc(body: Dict): Dict {
  const id = body?.id ?? null
  if (body?.method === 'initialize') return { jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'agent-civilization-static-demo', version: '0.1.0' } } }
  if (body?.method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: [{ name: 'list_agents', description: 'List published agents', inputSchema: { type: 'object', properties: {} } }, { name: 'run_plan', description: 'Run a DAG plan', inputSchema: { type: 'object', properties: { plan_id: { type: 'string' } } } }, { name: 'check_ledger', description: 'Verify ACU ledger', inputSchema: { type: 'object', properties: {} } }] } }
  }
  if (body?.method === 'tools/call') return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify({ ok: true, source: 'static-demo', result: 'Инструмент выполнен в браузере.' }) }], isError: false } }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }
}

export function selectedAgentForIntent(required: string[]): Dict {
  return chooseAgent(required)
}
