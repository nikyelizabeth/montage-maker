import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {
  builtinLlamaSnapshot,
  discoverLocalRuntime,
  discoverLocalRuntimes,
  discoverLmStudio,
  discoverOllama,
  listLocalRuntimeDescriptors,
  testLocalRuntimeConnection
} from '../src/main/ai/localRuntimeDiscovery'
import { LOCAL_RUNTIME_DESCRIPTORS, localRuntimeDescriptor } from '../src/shared/models'
import type { LlamaEndpoint } from '../src/main/ai/llamaServer'

async function listen(handler: http.RequestListener): Promise<{ port: number; close: () => Promise<void> }> {
  const server = http.createServer(handler)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const port = (server.address() as { port: number }).port
  return {
    port,
    close: () => new Promise<void>((r) => server.close(() => r()))
  }
}

test('descriptors: Ollama + LM Studio defaults are loopback only', () => {
  assert.equal(LOCAL_RUNTIME_DESCRIPTORS.length, 2)
  assert.equal(localRuntimeDescriptor('ollama')?.defaultBaseUrl, 'http://127.0.0.1:11434')
  assert.equal(localRuntimeDescriptor('lmstudio')?.defaultBaseUrl, 'http://127.0.0.1:1234')
  assert.deepEqual(
    listLocalRuntimeDescriptors().map((d) => d.kind),
    ['ollama', 'lmstudio']
  )
  for (const d of LOCAL_RUNTIME_DESCRIPTORS) {
    assert.ok(d.defaultBaseUrl.startsWith('http://127.0.0.1:'))
  }
})

test('discover: refuses without opt-in (no network)', async () => {
  let fetches = 0
  const fetchSpy: typeof fetch = async () => {
    fetches++
    throw new Error('should not fetch')
  }
  const r = await discoverOllama({ optIn: false, fetch: fetchSpy })
  assert.equal(r.ok, false)
  if (!r.ok) assert.equal(r.code, 'no-opt-in')
  assert.equal(fetches, 0)
})

test('discover: refuses non-loopback overrides (SSRF / LAN)', async () => {
  let fetches = 0
  const fetchSpy: typeof fetch = async () => {
    fetches++
    return new Response('{}')
  }
  for (const bad of ['http://192.168.1.10:11434', 'http://10.0.0.2:1234', 'https://example.com', 'http://169.254.169.254/']) {
    const r = await discoverOllama({ optIn: true, baseUrl: bad, fetch: fetchSpy })
    assert.equal(r.ok, false, bad)
    if (!r.ok) {
      assert.equal(r.code, 'blocked', bad)
      assert.ok(r.reason === 'private-host' || r.reason === 'not-loopback' || r.reason === 'scheme', `${bad} → ${r.reason}`)
    }
  }
  assert.equal(fetches, 0)
})

test('discover Ollama: parses /api/tags on loopback stub', async () => {
  const stub = await listen((req, res) => {
    if (req.url === '/api/tags') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ models: [{ name: 'qwen2.5:3b' }, { name: 'llama3.2:1b' }] }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  try {
    const r = await discoverOllama({ optIn: true, baseUrl: `http://127.0.0.1:${stub.port}` })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.equal(r.kind, 'ollama')
      assert.deepEqual(
        r.models.map((m) => m.id),
        ['qwen2.5:3b', 'llama3.2:1b']
      )
    }
  } finally {
    await stub.close()
  }
})

test('discover LM Studio: parses OpenAI /v1/models on loopback stub', async () => {
  const stub = await listen((req, res) => {
    if (req.url === '/v1/models') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ data: [{ id: 'local-model' }, { id: 'other' }] }))
      return
    }
    res.writeHead(404)
    res.end()
  })
  try {
    const r = await discoverLmStudio({ optIn: true, baseUrl: `http://127.0.0.1:${stub.port}` })
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.equal(r.kind, 'lmstudio')
      assert.deepEqual(
        r.models.map((m) => m.id),
        ['local-model', 'other']
      )
    }
  } finally {
    await stub.close()
  }
})

test('testLocalRuntimeConnection + discoverLocalRuntimes: unreachable default is soft fail', async () => {
  const fetchDown: typeof fetch = async () => {
    throw new Error('ECONNREFUSED')
  }
  const t = await testLocalRuntimeConnection('ollama', { optIn: true, fetch: fetchDown })
  assert.equal(t.ok, false)
  if (!t.ok) assert.equal(t.code, 'unreachable')

  const both = await discoverLocalRuntimes({ optIn: true, fetch: fetchDown })
  assert.equal(both.ollama.ok, false)
  assert.equal(both.lmstudio.ok, false)
})

test('discoverLocalRuntime: bad JSON is bad-response', async () => {
  const stub = await listen((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/plain' })
    res.end('not-json')
  })
  try {
    const r = await discoverLocalRuntime('ollama', { optIn: true, baseUrl: `http://127.0.0.1:${stub.port}` })
    assert.equal(r.ok, false)
    if (!r.ok) assert.equal(r.code, 'bad-response')
  } finally {
    await stub.close()
  }
})

test('builtinLlamaSnapshot: never starts; omits key', () => {
  const stopped = builtinLlamaSnapshot({ running: false, endpoint: null })
  assert.deepEqual(stopped, { kind: 'llama-builtin', running: false, baseUrl: null })

  const ep: LlamaEndpoint = { baseUrl: 'http://127.0.0.1:50123', key: 'secret-must-not-appear' }
  const live = builtinLlamaSnapshot({ running: true, endpoint: ep })
  assert.equal(live.running, true)
  assert.equal(live.baseUrl, 'http://127.0.0.1:50123')
  assert.ok(!JSON.stringify(live).includes('secret'))
})
