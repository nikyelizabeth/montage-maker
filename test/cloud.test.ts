import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setDataDir, setSealer } from '../src/main/platform'
import { CLOUD_FILE, CloudClient, removeCloudKey, saveCloudKey } from '../src/main/ai/cloud'
import { ANTHROPIC, CLOUD_DIALOG_MAX, OPENAI_COMPATIBLE, buildCloudMessages, cleanBaseUrl, cleanCloudConfig, outgoingText } from '../src/shared/assistant/cloud'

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

test('bad replies and server errors fail cleanly; Anthropic adapter shape', async () => {
  const f = await fake(() => ({ nothing: true }))
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: f.url, model: 'm1' }, KEY)
  assert.equal(((await mk().c.ask('q', '')) as any).code, 'format')
  f.close()
  const g = await fake(() => ({ content: [{ type: 'text', text: 'Hi from A' }] }))
  await saveCloudKey({ provider: 'anthropic', baseUrl: g.url, model: 'claude-x' }, KEY)
  assert.deepEqual(await mk().c.ask('q', ''), { ok: true, answer: 'Hi from A' })
  assert.equal(g.seen[0]!.headers['x-api-key'], KEY)
  assert.equal(g.seen[0]!.body.messages.every((m: any) => m.role === 'user'), true)
  g.close()
  const dead = await fake(() => ({}))
  const url = dead.url
  dead.close()
  await saveCloudKey({ provider: 'openai-compatible', baseUrl: url, model: 'm1' }, KEY)
  assert.equal(((await mk().c.ask('q', '')) as any).code, 'server')
})

test('adapters build requests without the key; messages are text only', () => {
  const m = buildCloudMessages('Q?', 'digest')!
  for (const a of [OPENAI_COMPATIBLE, ANTHROPIC]) {
    const r = a.build({ provider: a.id, baseUrl: 'https://x.com/v1', model: 'm' }, m)
    assert.equal(r.body.includes('sk-'), false)
    assert.ok(r.url.startsWith('https://x.com/v1/'))
  }
  assert.equal(buildCloudMessages('  ', 'd'), null)
  // The largest possible request always fits the consent dialog, so what is sent is what was shown.
  assert.ok(outgoingText(buildCloudMessages('q'.repeat(5000), 'd'.repeat(50_000))!).length <= CLOUD_DIALOG_MAX)
})
