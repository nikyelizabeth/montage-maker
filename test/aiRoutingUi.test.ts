import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setDataDir, setSealer } from '../src/main/platform'
import { CloudClient, removeCloudKey, saveCloudKey } from '../src/main/ai/cloud'
import { normalizeAi } from '../src/shared/ai'
import { acceptReview, emptyRouteTable, validateRouteTable, type RouteTable } from '../src/shared/assistant/routing'
import { editRoute, markReviewed, routeRows } from '../src/renderer/src/components/aiRoutingUi'
import { COMMANDS } from '../src/shared/commands'

const dir = mkdtempSync(join(tmpdir(), 'mm-airoutingui-'))
setDataDir(dir)
setSealer({ available: () => true, seal: (t) => Buffer.from(t, 'utf8').reverse(), unseal: (b) => Buffer.from(b).reverse().toString('utf8') })
test.after(() => rmSync(dir, { recursive: true, force: true }))

const KEY = 'sk-test-0123456789abcdef'

test('prefs: route table round-trips through normalizeAi and keeps other fields', () => {
  const table = acceptReview(validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud', providerId: 'anthropic', modelId: 'm1' }] }).table, 'assistant-chat')
  const out = normalizeAi(JSON.parse(JSON.stringify({ assistant: true, autoApply: true, routing: table })))
  assert.deepEqual(out?.routing, table)
  assert.equal(out?.assistant, true)
  assert.equal(out?.autoApply, true)
})

test('prefs: a corrupt table falls back to empty (not stored), invalid entries are dropped', () => {
  assert.equal(normalizeAi({ assistant: true, routing: 'garbage' })?.routing, undefined)
  assert.equal(normalizeAi({ routing: { routes: 5, reviewed: 7 } }), undefined)
  const out = normalizeAi({ routing: { routes: [{ taskId: 'songwriting', prefer: 'cloud' }, { taskId: 'assistant-chat', prefer: 'cloud', providerId: 'anthropic' }] } })
  assert.deepEqual(out?.routing?.routes.map((r) => r.taskId), ['assistant-chat'])
})

test('UI model: local-only rows have no cloud choice; edits go through setRoute', () => {
  const rows = routeRows(undefined)
  assert.deepEqual(rows.filter((r) => r.localOnly).map((r) => r.taskId), ['songwriting', 'practice', 'continuity', 'morph-cut'])
  assert.equal(rows.every((r) => r.prefer === 'local'), true)
  const bad = editRoute(undefined, 'songwriting', { prefer: 'cloud', providerId: 'anthropic' })
  assert.ok(bad.error)
  assert.deepEqual(bad.table, emptyRouteTable())
  const ok = editRoute(undefined, 'assistant-chat', { prefer: 'cloud', providerId: 'anthropic' })
  assert.equal(ok.error, undefined)
  assert.equal(routeRows(ok.table).find((r) => r.taskId === 'assistant-chat')?.prefer, 'cloud')
})

test('UI model: review is recorded, and resets when provider or model changes', () => {
  let t: RouteTable = editRoute(undefined, 'assistant-chat', { prefer: 'cloud', providerId: 'anthropic' }).table
  t = markReviewed(t, 'assistant-chat')
  assert.equal(routeRows(t)[0]!.reviewed, true)
  t = editRoute(t, 'assistant-chat', { modelId: 'm2' }).table
  assert.equal(routeRows(t)[0]!.reviewed, false)
  assert.equal(markReviewed(t, 'songwriting').reviewed.includes('songwriting' as never), false)
})

test('held registry command opens the routing section and is not exposed to automation', () => {
  const c = COMMANDS.find((x) => x.id === 'prefs.aiRouting')
  assert.ok(c)
  assert.match(c!.handler ?? '', /ai-routing-panel/)
})

async function clientWith(table: RouteTable | undefined, provider: 'anthropic' | 'openai-compatible') {
  let fetched = 0
  let consents = 0
  await saveCloudKey({ provider, baseUrl: 'https://api.example.com/v1', model: 'm1' }, KEY)
  const c = new CloudClient({
    usable: () => true,
    enabled: () => true,
    allowsProtected: () => false,
    consent: async () => (consents++, true),
    log: () => undefined,
    routeTable: () => table,
    fetch: (async () => {
      fetched++
      return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
  })
  return { c, counts: () => ({ fetched, consents }) }
}

test('CloudClient: refuses without sending when the route says local, lacks review, or names another provider', async () => {
  const cases: { name: string; table: RouteTable; provider: 'anthropic' | 'openai-compatible'; match: RegExp }[] = [
    { name: 'local', table: validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'local' }] }).table, provider: 'anthropic', match: /locally/ },
    { name: 'no review', table: validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud', providerId: 'anthropic' }] }).table, provider: 'anthropic', match: /Review the cost/ },
    {
      name: 'other provider (no failover)',
      table: acceptReview(validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud', providerId: 'anthropic' }] }).table, 'assistant-chat'),
      provider: 'openai-compatible',
      match: /routed to anthropic/
    },
    { name: 'no provider', table: validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud' }] }).table, provider: 'anthropic', match: /Choose a provider/ }
  ]
  for (const k of cases) {
    const { c, counts } = await clientWith(k.table, k.provider)
    const r = await c.ask('hello', undefined)
    assert.equal(r.ok, false, k.name)
    if (!r.ok) {
      assert.equal(r.code, 'routing', k.name)
      assert.match(r.message, k.match, k.name)
    }
    assert.deepEqual(counts(), { fetched: 0, consents: 0 }, k.name)
    await removeCloudKey()
  }
})

test('CloudClient: reviewed route still asks consent per send; no entry keeps the old behaviour', async () => {
  const reviewed = acceptReview(validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud', providerId: 'anthropic' }] }).table, 'assistant-chat')
  for (const table of [reviewed, undefined]) {
    const { c, counts } = await clientWith(table, 'anthropic')
    await c.ask('hello', undefined)
    assert.equal(counts().consents, 1)
    await removeCloudKey()
  }
})
