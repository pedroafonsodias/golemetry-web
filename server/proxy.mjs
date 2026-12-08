#!/usr/bin/env node
/**
 * Golemetry web API proxy (BFF).
 *
 * The browser only ever talks to this site's /api/* path. The shared upstream
 * API key lives in this process (EnvironmentFile, root-only), never in the
 * bundle or in localStorage. The proxy also allowlists the read-only endpoints
 * and applies a per-IP rate limit and a tiny response cache.
 */
import http from 'node:http'
import https from 'node:https'

const PORT = Number(process.env.PORT || 8097)
const HOST = process.env.HOST || '127.0.0.1'
const API_BASE = (process.env.GOLEMETRY_API_BASE || 'https://golemetry.nexumbra.eu').replace(/\/+$/, '')
const API_KEY = process.env.GOLEMETRY_API_KEY || ''

const ALLOWED = new Set([
  '/predictions',
  '/predictions/top',
  '/leagues',
  '/metadata',
  '/countries',
  '/teams',
  '/team-strengths',
])

const RATE_WINDOW_MS = 60_000
const RATE_MAX = 120
const CACHE_TTL_MS = 30_000
const CACHE_MAX = 300
const UPSTREAM_TIMEOUT_MS = 20_000
const MAX_BODY_BYTES = 5_000_000

if (!API_KEY) {
  console.error('GOLEMETRY_API_KEY is required')
  process.exit(1)
}

const upstreamClient = API_BASE.startsWith('https:') ? https : http
const buckets = new Map()
const cache = new Map()

function clientIp(req) {
  const remote = req.socket.remoteAddress || 'unknown'
  if (remote === '127.0.0.1' || remote === '::1') {
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    if (forwarded) return forwarded
  }
  return remote
}

function rateLimited(ip) {
  const now = Date.now()
  const bucket = buckets.get(ip)
  if (!bucket || bucket.reset <= now) {
    buckets.set(ip, { count: 1, reset: now + RATE_WINDOW_MS })
    return false
  }
  bucket.count += 1
  return bucket.count > RATE_MAX
}

function send(res, status, contentType, body, cacheControl, method = 'GET') {
  const headers = {
    'content-type': contentType || 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  }
  if (cacheControl) headers['cache-control'] = cacheControl
  res.writeHead(status, headers)
  if (method === 'HEAD') res.end()
  else res.end(body)
}

function json(res, status, payload, method = 'GET') {
  send(res, status, 'application/json; charset=utf-8', JSON.stringify(payload), 'no-store', method)
}

const server = http.createServer((req, res) => {
  const method = req.method || 'GET'
  if (method !== 'GET' && method !== 'HEAD') {
    return json(res, 405, { error: 'method_not_allowed' }, method)
  }

  let url
  try {
    url = new URL(req.url || '/', 'http://localhost')
  } catch {
    return json(res, 400, { error: 'bad_request' }, method)
  }

  if (!ALLOWED.has(url.pathname)) {
    return json(res, 404, { error: 'not_found' }, method)
  }

  const ip = clientIp(req)
  if (rateLimited(ip)) {
    res.writeHead(429, {
      'content-type': 'application/json; charset=utf-8',
      'retry-after': '60',
      'cache-control': 'no-store',
    })
    return res.end(JSON.stringify({ error: 'rate_limited' }))
  }

  const target = `${API_BASE}${url.pathname}${url.search}`
  const cached = cache.get(target)
  if (cached && cached.expires > Date.now()) {
    return send(res, cached.status, cached.contentType, cached.body, cached.cacheControl, method)
  }

  const started = Date.now()
  const upstream = upstreamClient.request(
    target,
    {
      method,
      headers: {
        accept: 'application/json',
        'user-agent': 'golemetry-web-proxy/1.0',
        'x-api-key': API_KEY,
      },
      timeout: UPSTREAM_TIMEOUT_MS,
    },
    (upstreamRes) => {
      const chunks = []
      let size = 0
      let aborted = false

      upstreamRes.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          aborted = true
          upstream.destroy()
          return
        }
        chunks.push(chunk)
      })

      upstreamRes.on('end', () => {
        if (aborted) return
        const body = Buffer.concat(chunks)
        const contentType = upstreamRes.headers['content-type'] || 'application/json; charset=utf-8'
        const cacheControl = upstreamRes.headers['cache-control']
        const status = upstreamRes.statusCode || 502

        if (status === 200 && method === 'GET') {
          cache.set(target, {
            expires: Date.now() + CACHE_TTL_MS,
            status,
            contentType,
            body,
            cacheControl,
          })
          if (cache.size > CACHE_MAX) {
            const oldest = cache.keys().next().value
            if (oldest) cache.delete(oldest)
          }
        }

        console.log(`${method} ${url.pathname}${url.search} -> ${status} (${Date.now() - started}ms)`)
        send(res, status, contentType, body, cacheControl, method)
      })
    },
  )

  upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
  upstream.on('error', (error) => {
    console.error(`upstream error: ${error.message}`)
    if (!res.headersSent) json(res, 502, { error: 'upstream_unavailable' }, method)
    else res.end()
  })
  upstream.end()
})

setInterval(() => {
  const now = Date.now()
  for (const [ip, bucket] of buckets) {
    if (bucket.reset <= now) buckets.delete(ip)
  }
}, 60_000).unref()

server.listen(PORT, HOST, () => {
  console.log(`golemetry web proxy listening on ${HOST}:${PORT} -> ${API_BASE}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
