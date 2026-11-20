import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sealText, setDataDir, setSealer } from '../src/main/platform'
import {
  CLOUD_FILE,
  CloudClient,
  listCloudKeyProviders,
  listOpenAiCompatibleModels,
  OPENAI_MODELS_CACHE_FILE,
  removeCloudKey,
  saveCloudKey,
  testOpenAiCompatibleConnection
} from '../src/main/ai/cloud'
import {
  ANTHROPIC,
  CLOUD_ADAPTERS,
  CLOUD_DIALOG_MAX,
  GEMINI,
  OPENAI_COMPATIBLE,
  OPENAI_COMPATIBLE_PRESETS,
  buildCloudMessages,
  buildOpenAiModelsRequest,
  cleanBaseUrl,
  cleanCloudConfig,
  outgoingText,
  parseOpenAiModelsList,
  type CloudAdapter,
  type CloudProviderId
} from '../src/shared/assistant/cloud'
import {
  L7_TEXT_ONLY_CAPABILITIES,
  cloudProviders,
  createCloudProviderRegistry,
  seedBuiltinCloudProviders
} from '../src/shared/assistant/providers'

const dir = mkdtempSync(join(tmpdir(), 'mm-cloud-'))
setDataDir(dir)
// Reversible fake of DPAPI: the stored bytes must not contain the key in the clear.
setSealer({ available: () => true, seal: (t) => Buffer.from(t, 'utf8').reverse(), unseal: (b) => Buffer.from(b).reverse().toString('utf8') })
test.after(() => rmSync(dir, { recursive: true, force: true }))

const KEY = 'sk-test-0123456789abcdef'

async function fake(reply: (body: any, headers: http.IncomingHttpHeaders) => unknown): Promise<{ url: string; seen: { body: any; headers: http.IncomingHttpHeaders }[]; close: () => void }> {
  const seen: { body: any; headers: http.IncomingHttpHeaders }[] = []
  const srv = http.createServer((req, res) => {
    let s = ''
    req.on('data', (c) => (s += c))
    req.on('end', () => {
      const body = JSON.parse(s)
      seen.push({ body, headers: req.headers })
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(reply(body, req.headers)))
    })
  })
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r))
  const port = (srv.address() as { port: number }).port
  return { url: `http://127.0.0.1:${port}/v1`, seen, close: () => srv.close() }
}

const mk = (o: Partial<ConstructorParameters<typeof CloudClient>[0]> = {}) => {
  const logs: string[] = []
  const shown: string[] = []
  const c = new CloudClient({
    usable: () => true,
    enabled: () => true,
    allowsProtected: () => false,
    consent: async (t) => (shown.push(t), true),
    log: (_k, d) => logs.push(d),
    ...o
  })
  return { c, logs, shown }
}

test('base URL: https or loopback http only, no credentials/query', () => {
  assert.equal(cleanBaseUrl('https://api.example.com/v1/'), 'https://api.example.com/v1')
  assert.equal(cleanBaseUrl('http://127.0.0.1:5000/v1'), 'http://127.0.0.1:5000/v1')
  for (const bad of ['http://example.com/v1', 'https://u:p@example.com', 'https://example.com/?k=1', 'file:///c:/x', 'ftp://a', 'nonsense', 5]) assert.equal(cleanBaseUrl(bad), null)
  assert.equal(cleanCloudConfig({ provider: 'x', baseUrl: 'https://a.com', model: 'm' }), null)
  assert.equal(cleanCloudConfig({ provider: 'anthropic', baseUrl: 'https://a.com', model: 'bad model!' }), null)
})

test('key is stored sealed, never in the clear, and can be removed', async () => {
  const r = await saveCloudKey({ provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' }, KEY)
  assert.equal(r.ok, true)
  assert.equal(readFileSync(join(dir, CLOUD_FILE)).includes(KEY), false)
  const { c } = mk()
  const st = await c.status()
  assert.equal(st.hasKey, true)
  assert.equal(JSON.stringify(st).includes(KEY), false)
  await removeCloudKey()
  assert.equal(existsSync(join(dir, CLOUD_FILE)), false)
  assert.equal((await saveCloudKey({ provider: 'anthropic', baseUrl: 'https://a.com', model: 'm' }, 'short')).ok, false)
})

test('consent shows the exact outgoing text; Send posts it with the key, and the answer comes back', async () => {
  const f = await fake(() => ({ choices: [{ message: { content: 'Hello there' } }] }))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  const { c, logs, shown } = mk()
  const r = await c.ask('How many scenes?', '<<<DATA\nscene A\nDATA>>>')
  assert.deepEqual(r, { ok: true, answer: 'Hello there' })
  assert.equal(f.seen.length, 1)
  assert.equal(f.seen[0]!.headers['authorization'], `Bearer ${KEY}`)
  const sentText = outgoingText(f.seen[0]!.body.messages)
  assert.equal(shown[0], sentText)
  assert.ok(sentText.includes('scene A'))
  assert.equal(JSON.stringify(f.seen[0]!.body).includes(KEY), false)
  assert.deepEqual(logs, ['sent'])
  f.close()
})

test('Z1: two quick asks: the second is busy, only one dialog opens', async () => {
  let dialogs = 0
  let release: (v: boolean) => void = () => {}
  const { c } = mk({ consent: () => (dialogs++, new Promise<boolean>((r) => (release = r))) })
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' }, KEY)
  const first = c.ask('one', undefined)
  const second = await c.ask('two', undefined)
  assert.equal(second.ok, false)
  assert.equal(!second.ok && second.code, 'busy')
  // wait until the first ask has really opened its dialog (a fixed delay raced under load)
  for (let i = 0; i < 400 && dialogs === 0; i++) await new Promise((r) => setTimeout(r, 10))
  assert.equal(dialogs, 1)
  release(false)
  await first
  assert.equal(dialogs, 1)
  await removeCloudKey()
})

test('Z1: a reply without Content-Length is cut off at the cap while reading', async () => {
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' }, KEY)
  let pulled = 0
  const body = new ReadableStream<Uint8Array>({
    pull(ctl) {
      pulled++
      ctl.enqueue(new Uint8Array(100 * 1024).fill(97))
      if (pulled > 50) ctl.close()
    }
  })
  const { c } = mk({ fetch: (async () => new Response(body, { status: 200 })) as typeof fetch })
  const r = await c.ask('hello', undefined)
  assert.equal(r.ok, false)
  assert.equal(!r.ok && r.code, 'format')
  assert.ok(pulled < 10, `stopped reading early (pulled ${pulled})`)
  await removeCloudKey()
})

test('Cancel sends nothing', async () => {
  const f = await fake(() => ({}))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  const { c, logs } = mk({ consent: async () => false })
  const r = await c.ask('Hi', undefined)
  assert.equal(r.ok, false)
  assert.equal(!r.ok && r.code, 'declined')
  assert.equal(f.seen.length, 0)
  assert.deepEqual(logs, ['declined'])
  f.close()
})

test('refused before any dialog: switched off, locked/decoy, protected visible, no key', async () => {
  const f = await fake(() => ({ choices: [{ message: { content: 'x' } }] }))
  let asked = 0
  const consent = async (): Promise<boolean> => (asked++, true)
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  assert.equal(((await mk({ enabled: () => false, consent }).c.ask('q', '')) as any).code, 'disabled')
  assert.equal(((await mk({ usable: () => false, consent }).c.ask('q', '')) as any).code, 'unavailable')
  assert.equal(((await mk({ allowsProtected: () => true, consent }).c.ask('q', '')) as any).code, 'protected')
  assert.equal(((await mk({ consent }).c.ask('   ', '')) as any).code, 'empty')
  await removeCloudKey()
  assert.equal(((await mk({ consent }).c.ask('q', '')) as any).code, 'nokey')
  assert.equal(asked, 0)
  assert.equal(f.seen.length, 0)
  f.close()
})

test('a lock while the dialog is open drops the request', async () => {
  const f = await fake(() => ({ choices: [{ message: { content: 'x' } }] }))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  let usable = true
  const { c } = mk({ usable: () => usable, consent: async () => ((usable = false), true) })
  const r = await c.ask('q', '')
  assert.equal(r.ok, false)
  assert.equal(f.seen.length, 0)
  f.close()
})

test('bad replies and server errors fail cleanly; Anthropic + Gemini adapter shapes', async () => {
  const f = await fake(() => ({ nothing: true }))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  assert.equal(((await mk().c.ask('q', '')) as any).code, 'format')
  f.close()
  const g = await fake(() => ({ content: [{ type: 'text', text: 'Hi from A' }] }))
  await saveCloudKey({ provider: 'anthropic', baseUrl: g.url, model: 'claude-x' }, KEY)
  assert.deepEqual(await mk().c.ask('q', ''), { ok: true, answer: 'Hi from A' })
  assert.equal(g.seen[0]!.headers['x-api-key'], KEY)
  assert.equal(g.seen[0]!.body.messages.every((m: any) => m.role === 'user'), true)
  assert.equal(typeof g.seen[0]!.body.system, 'string')
  assert.ok(g.seen[0]!.body.system.length > 0)
  g.close()
  const gem = await fake(() => ({ candidates: [{ content: { parts: [{ text: 'Hi from G' }] } }] }))
  await saveCloudKey({ provider: 'gemini', baseUrl: gem.url, model: 'gemini-x' }, KEY)
  assert.deepEqual(await mk().c.ask('q', ''), { ok: true, answer: 'Hi from G' })
  assert.equal(gem.seen[0]!.headers['x-goog-api-key'], KEY)
  assert.equal(Array.isArray(gem.seen[0]!.body.contents), true)
  assert.equal(gem.seen[0]!.body.contents.every((c: any) => c.role === 'user'), true)
  assert.equal(typeof gem.seen[0]!.body.systemInstruction?.parts?.[0]?.text, 'string')
  assert.equal(JSON.stringify(gem.seen[0]!.body).includes(KEY), false)
  gem.close()
  const dead = await fake(() => ({}))
  const url = dead.url
  dead.close()
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: url, model: 'm1' }, KEY)
  assert.equal(((await mk().c.ask('q', '')) as any).code, 'server')
})

test('adapters build requests without the key; messages are text only', () => {
  const m = buildCloudMessages('Q?', 'digest')!
  for (const a of [OPENAI_COMPATIBLE, ANTHROPIC, GEMINI]) {
    const r = a.build({ provider: a.id as CloudProviderId, baseUrl: 'https://x.com/v1', model: 'm' }, m)
    assert.equal(r.body.includes('sk-'), false)
    assert.ok(r.url.startsWith('https://x.com/v1/'))
  }
  const gemReq = GEMINI.build({ provider: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.0-flash' }, m)
  assert.ok(gemReq.url.endsWith('/models/gemini-2.0-flash:generateContent'))
  assert.equal(gemReq.keyHeader.name, 'x-goog-api-key')
  assert.equal(buildCloudMessages('  ', 'd'), null)
  // The largest possible request always fits the consent dialog, so what is sent is what was shown.
  assert.ok(outgoingText(buildCloudMessages('q'.repeat(5000), 'd'.repeat(50_000))!).length <= CLOUD_DIALOG_MAX)
})

const OAI = { provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'gpt-x' }
const ANT = { provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-x' }
const KEY2 = 'sk-ant-9876543210fedcba'
const fakeSealer = { available: () => true, seal: (t: string) => Buffer.from(t, 'utf8').reverse(), unseal: (b: Buffer) => Buffer.from(b).reverse().toString('utf8') }

test('multi-provider: both keys stay sealed, last saved is active, revoking one keeps the other', async () => {
  await removeCloudKey()
  assert.equal((await saveCloudKey(OAI, KEY)).ok, true)
  assert.equal((await saveCloudKey(ANT, KEY2)).ok, true)
  assert.deepEqual((await listCloudKeyProviders()).sort(), ['anthropic', 'openai-compatible'])
  const raw = readFileSync(join(dir, CLOUD_FILE))
  assert.equal(raw.includes(KEY) || raw.includes(KEY2), false)
  const st = await mk().c.status()
  assert.equal(st.config?.provider, 'anthropic')
  assert.equal(JSON.stringify(st).includes(KEY2), false)
  await removeCloudKey('anthropic')
  assert.deepEqual(await listCloudKeyProviders(), ['openai-compatible'])
  assert.equal((await mk().c.status()).config?.provider, 'openai-compatible')
  await removeCloudKey('openai-compatible')
  assert.equal(existsSync(join(dir, CLOUD_FILE)), false)
  await removeCloudKey('anthropic') // revoking a key that is not there is a no-op
})

test('multi-provider: an old single-key (v1) file is still read and then extended', async () => {
  await removeCloudKey()
  writeFileSync(join(dir, CLOUD_FILE), sealText(JSON.stringify({ v: 1, config: OAI, key: KEY })))
  assert.deepEqual(await listCloudKeyProviders(), ['openai-compatible'])
  assert.equal((await saveCloudKey(ANT, KEY2)).ok, true)
  assert.equal((await listCloudKeyProviders()).length, 2)
  await removeCloudKey()
})

test('multi-provider: keys are per profile data folder; a revoke with no sealer drops everything', async () => {
  await removeCloudKey()
  await saveCloudKey(OAI, KEY)
  await saveCloudKey(ANT, KEY2)
  const other = mkdtempSync(join(tmpdir(), 'mm-cloud-b-'))
  try {
    setDataDir(other)
    assert.deepEqual(await listCloudKeyProviders(), [], 'another profile sees no keys')
  } finally {
    setDataDir(dir)
    rmSync(other, { recursive: true, force: true })
  }
  setSealer({ ...fakeSealer, available: () => false })
  await removeCloudKey('anthropic')
  assert.equal(existsSync(join(dir, CLOUD_FILE)), false, 'cannot re-seal: nothing is left readable')
  setSealer(fakeSealer)
})

test('AI-P registry: builtins listed; unsupported capabilities refused without silent routing', () => {
  const listed = cloudProviders.list()
  assert.deepEqual(
    listed.map((r) => r.adapter.id),
    ['openai-compatible', 'anthropic', 'gemini']
  )
  assert.equal(listed.length, Object.keys(CLOUD_ADAPTERS).length)
  for (const r of listed) {
    assert.deepEqual(r.capabilities, L7_TEXT_ONLY_CAPABILITIES)
    for (const kind of ['tools', 'vision', 'audio', 'streaming'] as const) {
      const refuse = cloudProviders.requireCapability(r.adapter.id, kind)
      assert.equal(refuse.ok, false)
      assert.equal(!refuse.ok && refuse.code, 'unsupported-capability')
    }
    const ctx = cloudProviders.requireContext(r.adapter.id, 1)
    assert.equal(ctx.ok, false)
    assert.equal(!ctx.ok && ctx.code, 'context-too-small')
  }
  const missing = cloudProviders.requireCapability('no-such-provider', 'tools')
  assert.equal(missing.ok, false)
  assert.equal(!missing.ok && missing.code, 'unknown-provider')
})

test('AI-P registry: fixtures keep independent providers; no cross-routing on refuse', () => {
  const reg = createCloudProviderRegistry()
  const stub = (id: string): CloudAdapter => ({
    id,
    label: id,
    defaultBaseUrl: `https://example.test/${id}`,
    build: () => ({ url: 'https://example.test/x', headers: {}, keyHeader: { name: 'authorization', prefix: 'Bearer ' }, body: '{}' }),
    parse: () => null
  })
  assert.deepEqual(reg.register({ adapter: stub('fixture-a'), capabilities: { ...L7_TEXT_ONLY_CAPABILITIES, tools: true, contextTokens: 8_000 } }), [])
  assert.deepEqual(reg.register({ adapter: stub('fixture-b'), capabilities: { ...L7_TEXT_ONLY_CAPABILITIES, vision: true, contextTokens: 2_000 } }), [])
  assert.deepEqual(
    reg.list().map((r) => r.adapter.id),
    ['fixture-a', 'fixture-b']
  )
  assert.equal(reg.requireCapability('fixture-a', 'tools').ok, true)
  assert.equal(reg.requireCapability('fixture-a', 'vision').ok, false)
  assert.equal(reg.requireCapability('fixture-b', 'vision').ok, true)
  assert.equal(reg.requireCapability('fixture-b', 'tools').ok, false)
  // Refusing vision on A must not silently use B.
  const aVision = reg.requireCapability('fixture-a', 'vision')
  assert.equal(aVision.ok, false)
  assert.equal(!aVision.ok && aVision.message.includes('fixture-a'), true)
  assert.equal(!aVision.ok && aVision.message.includes('fixture-b'), false)
  assert.equal(reg.requireContext('fixture-a', 4_000).ok, true)
  assert.equal(reg.requireContext('fixture-b', 4_000).ok, false)
  assert.ok(reg.register({ adapter: stub('fixture-a'), capabilities: L7_TEXT_ONLY_CAPABILITIES }).some((e) => e.includes('duplicate')))
  assert.equal(seedBuiltinCloudProviders(createCloudProviderRegistry()).list().length, Object.keys(CLOUD_ADAPTERS).length)
})

// ---- AI-endpoints: SSRF policy for custom endpoints ----
import { classifyEndpoint, classifyLocalEndpoint, testEndpointConnection } from '../src/main/ai/endpointPolicy'

test('endpoint policy: public https and loopback accepted', () => {
  assert.deepEqual(classifyEndpoint('https://api.example.com/v1/'), { ok: true, kind: 'cloud', url: 'https://api.example.com/v1' })
  for (const u of ['http://127.0.0.1:8080/v1', 'http://localhost:5000', 'http://[::1]:9000/v1', 'https://127.0.0.5/v1']) {
    const v = classifyEndpoint(u)
    assert.equal(v.ok && v.kind, 'loopback', u)
  }
  assert.equal(classifyLocalEndpoint('http://127.0.0.1:1/v1').ok, true)
})

test('endpoint policy: SSRF targets, plain http and credentials are refused', () => {
  const bad = [
    'http://api.example.com/v1', 'https://169.254.169.254/latest', 'https://10.0.0.5', 'https://192.168.1.10/v1', 'https://172.20.1.1',
    'https://100.64.0.1', 'https://0.0.0.0', 'https://[fe80::1]/x', 'https://[fd00::1]/x', 'https://[::ffff:10.0.0.1]/x', 'https://[::ffff:a00:1]/x',
    'https://intranet/v1', 'https://printer.local/v1', 'https://svc.internal', 'https://2852039166/latest', 'https://0xa9fea9fe/latest', 'https://u:p@example.com', 'https://example.com/?k=1',
    'file:///c:/x', 'ftp://example.com', 'nonsense', 5, ''
  ]
  for (const b of bad) assert.equal(classifyEndpoint(b).ok, false, String(b))
  assert.equal(classifyLocalEndpoint('https://api.example.com/v1').ok, false)
})

test('endpoint policy: saveCloudKey refuses a private https endpoint; Test connection needs opt-in', async () => {
  const r = await saveCloudKey({ provider: 'openai-compatible', baseUrl: 'https://192.168.1.5/v1', model: 'm' }, KEY)
  assert.equal(r.ok, false)
  let calls = 0
  const f = (async () => { calls++; return new Response('x', { status: 200 }) }) as typeof fetch
  assert.deepEqual(await testEndpointConnection('https://api.example.com/v1', { optIn: false, fetch: f }), { ok: false, reason: 'no-opt-in' })
  assert.deepEqual(await testEndpointConnection('https://10.0.0.1', { optIn: true, fetch: f }), { ok: false, reason: 'private-host' })
  assert.equal(calls, 0)
  assert.deepEqual(await testEndpointConnection('https://api.example.com/v1', { optIn: true, fetch: f }), { ok: true, status: 200 })
  assert.equal(calls, 1)
})

// ---- AI-openai: OpenAI-compatible connection test + model list ----

async function fakeModels(
  reply: (req: http.IncomingMessage) => unknown
): Promise<{ url: string; hits: http.IncomingMessage[]; close: () => void }> {
  const hits: http.IncomingMessage[] = []
  const srv = http.createServer((req, res) => {
    hits.push(req)
    if (req.method !== 'GET' || !req.url?.endsWith('/models')) {
      res.statusCode = 404
      res.end('no')
      return
    }
    const body = reply(req)
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify(body))
  })
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r))
  const port = (srv.address() as { port: number }).port
  return { url: `http://127.0.0.1:${port}/v1`, hits, close: () => srv.close() }
}

test('AI-openai: presets + /models request/parse shapes (no key on the wire object)', () => {
  assert.deepEqual(
    OPENAI_COMPATIBLE_PRESETS.map((p) => p.id),
    ['openai', 'deepseek', 'custom']
  )
  assert.ok(OPENAI_COMPATIBLE_PRESETS.find((p) => p.id === 'deepseek')!.dataNotice.includes('DeepSeek'))
  const req = buildOpenAiModelsRequest('https://api.deepseek.com/v1/')
  assert.equal(req?.url, 'https://api.deepseek.com/v1/models')
  assert.equal(req?.keyHeader.name, 'authorization')
  assert.equal(req?.body, '')
  assert.deepEqual(parseOpenAiModelsList({ data: [{ id: 'gpt-x' }, { id: 'a' }, { id: 'gpt-x' }, { id: ' bad!' }] }), ['a', 'gpt-x'])
  assert.equal(parseOpenAiModelsList({ data: 'nope' }), null)
  assert.equal(buildOpenAiModelsRequest('http://example.com/v1'), null)
})

test('AI-openai: connection test refuses no-opt-in, missing key, blocked endpoint; succeeds with /models', async () => {
  await removeCloudKey()
  let calls = 0
  const f = (async () => {
    calls++
    return new Response(JSON.stringify({ data: [{ id: 'm1' }] }), { status: 200 })
  }) as typeof fetch
  assert.equal((await testOpenAiCompatibleConnection({ optIn: false, baseUrl: 'https://api.example.com/v1', key: KEY, fetch: f })).ok, false)
  assert.equal((await testOpenAiCompatibleConnection({ optIn: true, baseUrl: 'https://api.example.com/v1', fetch: f }) as any).code, 'nokey')
  assert.equal((await testOpenAiCompatibleConnection({ optIn: true, baseUrl: 'https://192.168.1.5/v1', key: KEY, fetch: f }) as any).code, 'endpoint-blocked')
  assert.equal(calls, 0)
  const fSrv = await fakeModels(() => ({ data: [{ id: 'gpt-a' }, { id: 'gpt-b' }] }))
  const ok = await testOpenAiCompatibleConnection({ optIn: true, baseUrl: fSrv.url, key: KEY })
  assert.equal(ok.ok, true)
  assert.equal(ok.ok && ok.status, 200)
  assert.deepEqual(ok.ok && ok.models, ['gpt-a', 'gpt-b'])
  assert.equal(fSrv.hits[0]!.headers.authorization, `Bearer ${KEY}`)
  fSrv.close()
})

test('REVIEW-1.6.18: the saved key is never sent to a different explicit address', async () => {
  await removeCloudKey()
  let calls = 0
  const f = (async () => {
    calls++
    return new Response(JSON.stringify({ data: [{ id: 'm1' }] }), { status: 200 })
  }) as typeof fetch
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: 'https://api.example.com/v1', model: 'm' }, KEY)
  const r = await testOpenAiCompatibleConnection({ optIn: true, baseUrl: 'https://evil.example.org/v1', fetch: f })
  assert.equal(!r.ok && r.code, 'nokey')
  assert.equal(calls, 0)
  assert.equal((await testOpenAiCompatibleConnection({ optIn: true, baseUrl: 'https://api.example.com/v1', fetch: f })).ok, true)
  assert.equal(calls, 1)
  await removeCloudKey()
})

test('AI-openai: model list is opt-in, cached per profile data folder, never stores the key', async () => {
  await removeCloudKey()
  const fSrv = await fakeModels(() => ({ data: [{ id: 'deepseek-chat' }, { id: 'deepseek-reasoner' }] }))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: fSrv.url, model: 'deepseek-chat' }, KEY)
  assert.equal((await listOpenAiCompatibleModels({ optIn: false, refresh: true }) as any).code, 'no-opt-in')
  const first = await listOpenAiCompatibleModels({ optIn: true, refresh: true })
  assert.equal(first.ok, true)
  assert.equal(first.ok && first.fromCache, false)
  assert.deepEqual(first.ok && first.models, ['deepseek-chat', 'deepseek-reasoner'])
  assert.equal(fSrv.hits.length, 1)
  const second = await listOpenAiCompatibleModels({ optIn: false })
  assert.equal(second.ok, true)
  assert.equal(second.ok && second.fromCache, true)
  assert.deepEqual(second.ok && second.models, ['deepseek-chat', 'deepseek-reasoner'])
  assert.equal(fSrv.hits.length, 1, 'cache hit does not re-fetch')
  const cacheRaw = readFileSync(join(dir, OPENAI_MODELS_CACHE_FILE), 'utf8')
  assert.equal(cacheRaw.includes(KEY), false)
  assert.ok(cacheRaw.includes('deepseek-chat'))
  const other = mkdtempSync(join(tmpdir(), 'mm-cloud-models-'))
  try {
    setDataDir(other)
    const miss = await listOpenAiCompatibleModels({ optIn: false, baseUrl: fSrv.url, key: KEY })
    assert.equal(miss.ok, false, 'another profile has no shared cache')
    assert.equal(!miss.ok && miss.code, 'no-opt-in')
  } finally {
    setDataDir(dir)
    rmSync(other, { recursive: true, force: true })
  }
  assert.equal((await mk({ usable: () => false }).c.testOpenAiCompatible({ optIn: true, baseUrl: fSrv.url, key: KEY }) as any).code, 'unavailable')
  fSrv.close()
  await removeCloudKey()
})
