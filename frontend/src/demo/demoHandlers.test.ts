import { describe, expect, it } from 'vitest'
import { handleApi, mcpJsonRpc } from './demoHandlers'

const query = new URLSearchParams()

describe('static demo API', () => {
  it('logs in with demo credentials', () => {
    const result = handleApi('POST', '/auth/login', query, { email: 'demo@agent-civilization.local', password: 'demo' })
    expect(result.status).toBe(200)
    expect(result.payload.access_token).toBe('demo-access-token')
  })

  it('rejects other demo passwords', () => {
    const result = handleApi('POST', '/auth/login', query, { email: 'demo@agent-civilization.local', password: 'wrong' })
    expect(result.status).toBe(401)
  })

  it('lists agents and platform stats', () => {
    const agents = handleApi('GET', '/agents', new URLSearchParams('page_size=5'), {})
    const stats = handleApi('GET', '/platform/stats', query, {})
    expect(agents.payload.items).toHaveLength(5)
    expect(stats.payload.agents.total).toBeGreaterThan(5)
  })

  it('creates and runs a plan', () => {
    const plan = handleApi('POST', '/plans', query, {
      title: 'Demo plan',
      steps: [{ key: 'research', name: 'Research', required_capabilities: ['research.web_search'] }],
      auto_start: true,
    })
    expect(plan.status).toBe(201)
    expect(plan.payload.steps[0].task_id).toBeTruthy()
    const run = handleApi('POST', `/plans/${plan.payload.id}/run`, query, {})
    expect([200, 201]).toContain(run.status)
    expect(run.payload.progress.total).toBe(1)
  })

  it('generates a site with browser-only preview URLs', () => {
    const result = handleApi('POST', '/site-builder/generate', query, { prompt: 'Сайт для студии дизайна с портфолио' })
    expect(result.status).toBe(201)
    expect(result.payload.preview_url).toMatch(/^blob:/)
    expect(result.payload.events.length).toBeGreaterThan(5)
  })

  it('answers MCP JSON-RPC and reports unsupported WebSocket', () => {
    expect(mcpJsonRpc({ id: 1, method: 'initialize' }).result.serverInfo.name).toContain('static-demo')
    expect(handleApi('POST', '/ws/ticket', query, {}).status).toBe(501)
  })
})
