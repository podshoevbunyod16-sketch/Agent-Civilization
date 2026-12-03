import { handleApi, mcpJsonRpc } from './demoHandlers'
import { seed } from './demoData'

type DemoWindow = Window & { __AC_STATIC_DEMO__?: boolean }

const jsonResponse = (payload: unknown, status = 200): Response =>
  new Response(status === 204 ? null : JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

function parseBody(init?: RequestInit): Record<string, any> {
  const body = init?.body
  if (!body) return {}
  if (typeof body === 'string') {
    try {
      return JSON.parse(body)
    } catch {
      return {}
    }
  }
  return {}
}

export function installDemoApi(): void {
  if (typeof window === 'undefined') return
  const demoWindow = window as DemoWindow
  if (demoWindow.__AC_STATIC_DEMO__) return
  demoWindow.__AC_STATIC_DEMO__ = true
  seed()

  const originalFetch = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const requestUrl = new URL(raw, window.location.origin)
    const pathname = requestUrl.pathname

    if (pathname === '/mcp' || pathname === '/api/v1/mcp') {
      const payload = parseBody(init)
      const isBatch = Array.isArray(payload)
      const result = isBatch ? payload.map((item) => mcpJsonRpc(item)) : mcpJsonRpc(payload)
      return jsonResponse(result)
    }

    const marker = '/api/v1'
    const index = pathname.indexOf(marker)
    if (index < 0) return originalFetch(input, init)

    let apiPath = pathname.slice(index + marker.length) || '/'
    if (apiPath.length > 1 && apiPath.endsWith('/')) apiPath = apiPath.slice(0, -1)
    const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase()

    try {
      const result = handleApi(method, apiPath, requestUrl.searchParams, parseBody(init))
      return jsonResponse(result.payload, result.status)
    } catch (error) {
      console.error('[static-demo] API handler failed', method, apiPath, error)
      return jsonResponse({ error: { message: 'Внутренняя ошибка статической демонстрации', code: 'demo_handler_error' } }, 500)
    }
  }

  window.addEventListener('online', () => seed())
}
