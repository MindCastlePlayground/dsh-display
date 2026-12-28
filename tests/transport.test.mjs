import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import { githubFetch } from '../src/updater/transport.js'

function proxyEnv(t, values = {}) {
  const keys = ['DSP_UPDATE_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'HTTP_PROXY', 'NO_PROXY']
  const saved = Object.fromEntries(keys.flatMap(k => [k, k.toLowerCase()]).map(k => [k, process.env[k]]))
  for (const key of Object.keys(saved)) delete process.env[key]
  Object.assign(process.env, values)
  t.after(() => {
    for (const key of Object.keys(saved)) delete process.env[key]
    for (const [key, value] of Object.entries(saved)) if (value !== undefined) process.env[key] = value
  })
}

function mockRequests(t, handler) {
  t.mock.method(https, 'request', options => {
    const req = new EventEmitter()
    req.destroy = () => {}
    req.end = () => queueMicrotask(() => {
      const response = handler(options)
      if (!response) return
      const stream = new PassThrough()
      stream.statusCode = response.status ?? 200
      stream.headers = response.headers ?? {}
      req.emit('response', stream)
      if (response.body !== undefined) stream.end(response.body)
    })
    return req
  })
}

test('only accepts the four HTTPS hosts without credentials or ports', async () => {
  for (const url of [
    'http://github.com/', 'https://github.com.evil.test/', 'https://user@github.com/',
    'https://github.com:443/', 'https://github.com:8443/', 'https:////github.com:443/',
  ]) await assert.rejects(githubFetch(url), /Invalid GitHub URL/)
})

test('redirects strip authorization across origins and redact traces', async t => {
  proxyEnv(t, { NO_PROXY: '*' })
  const seen = [], traces = []
  mockRequests(t, options => {
    seen.push(options)
    return seen.length === 1
      ? { status: 302, headers: { location: 'https://objects.githubusercontent.com/file?secret=token' } }
      : { body: 'asset' }
  })
  const res = await githubFetch('https://api.github.com/releases?secret=token', {
    headers: { Authorization: 'Bearer secret' }, onTrace: msg => traces.push(msg),
  })
  assert.equal(res.status, 200)
  assert.equal(res.ok, true)
  assert.equal(seen[0].headers.authorization, 'Bearer secret')
  assert.equal(seen[1].headers.authorization, undefined)
  let body = ''
  for await (const chunk of res.body) body += chunk
  assert.equal(body, 'asset')
  assert.doesNotMatch(traces.join(' '), /secret|token|\?/)
})

test('redirect policy rejects disallowed destinations and bounds hops', async t => {
  proxyEnv(t, { NO_PROXY: '*' })
  let target = 'https://example.org/'
  let count = 0
  mockRequests(t, () => { count++; return { status: 302, headers: { location: target } } })
  await assert.rejects(githubFetch('https://github.com/'), /Invalid GitHub URL/)
  const manual = await githubFetch('https://github.com/', { redirect: 'manual' })
  assert.equal(manual.headers.get('location'), target)
  manual.body.cancel()
  await assert.rejects(githubFetch('https://github.com/', { redirect: 'error' }), /Redirect disallowed/)
  target = '/again'
  count = 0
  await assert.rejects(githubFetch('https://github.com/'), /Too many redirects/)
  assert.equal(count, 11)
})

test('abort interrupts an already returned response body', async t => {
  proxyEnv(t, { NO_PROXY: '*' })
  mockRequests(t, () => ({}))
  const controller = new AbortController()
  const res = await githubFetch('https://github.com/', { signal: controller.signal })
  const reading = (async () => { for await (const chunk of res.body) void chunk })()
  controller.abort()
  await assert.rejects(reading, { name: 'AbortError' })
  await assert.rejects(githubFetch('https://github.com/', { signal: controller.signal }), { name: 'AbortError' })
})

test('CONNECT uses proxy credentials only on the tunnel and traces source names', async t => {
  const server = http.createServer()
  let connect
  server.on('connect', (req, socket) => {
    connect = { url: req.url, auth: req.headers['proxy-authorization'] }
    socket.on('error', () => {})
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  proxyEnv(t, { DSP_UPDATE_PROXY: `http://user:pass@127.0.0.1:${server.address().port}` })
  let servername
  t.mock.method(tls, 'connect', options => { servername = options.servername; return options.socket })
  mockRequests(t, options => {
    assert.equal(options.headers.host, 'github.com')
    assert.equal(options.port, 443)
    const socket = options.createConnection()
    socket.destroy()
    return { body: 'ok' }
  })
  const traces = []
  const res = await githubFetch('https://github.com/', { onTrace: msg => traces.push(msg) })
  res.body.destroy()
  assert.equal(connect.url, 'github.com:443')
  assert.equal(connect.auth, 'Basic ' + Buffer.from('user:pass').toString('base64'))
  assert.equal(servername, 'github.com')
  assert.deepEqual(traces, ['DSP_UPDATE_PROXY', 'github.com HTTP 200'])
})

test('NO_PROXY bypasses configured proxies', async t => {
  proxyEnv(t, { DSP_UPDATE_PROXY: 'http://127.0.0.1:1', NO_PROXY: '.github.com:443' })
  mockRequests(t, () => ({ body: 'ok' }))
  const traces = []
  const res = await githubFetch('https://api.github.com/', { onTrace: msg => traces.push(msg) })
  res.body.destroy()
  assert.deepEqual(traces, ['direct', 'api.github.com HTTP 200'])
})

test('a rejected CONNECT tries the next configured proxy', async t => {
  const rejected = http.createServer()
  rejected.on('connect', (_req, socket) => {
    socket.end('HTTP/1.1 407 Proxy Authentication Required\r\n\r\n')
  })
  await new Promise(resolve => rejected.listen(0, '127.0.0.1', resolve))
  t.after(() => rejected.close())
  const accepted = http.createServer()
  accepted.on('connect', (_req, socket) => {
    socket.on('error', () => {})
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
  })
  await new Promise(resolve => accepted.listen(0, '127.0.0.1', resolve))
  t.after(() => accepted.close())
  proxyEnv(t, {
    DSP_UPDATE_PROXY: `http://127.0.0.1:${rejected.address().port}`,
    HTTPS_PROXY: `http://127.0.0.1:${accepted.address().port}`,
  })
  t.mock.method(tls, 'connect', options => options.socket)
  mockRequests(t, options => {
    options.createConnection().destroy()
    return { body: 'ok' }
  })
  const traces = []
  const res = await githubFetch('https://github.com/', { onTrace: msg => traces.push(msg) })
  res.body.destroy()
  assert.deepEqual(traces, ['DSP_UPDATE_PROXY', 'HTTPS_PROXY', 'github.com HTTP 200'])
})

test('abort cancels a pending CONNECT', async t => {
  const server = http.createServer()
  const controller = new AbortController()
  server.on('connect', (_req, socket) => {
    socket.on('error', () => {})
    controller.abort()
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  proxyEnv(t, { DSP_UPDATE_PROXY: `http://127.0.0.1:${server.address().port}` })
  await assert.rejects(githubFetch('https://github.com/', { signal: controller.signal }), { name: 'AbortError' })
})
