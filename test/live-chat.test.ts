import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createChatBuffer, isModerated, sanitizeChatEvent, sanitizeChatText, CHAT_MAX_TEXT } from '../src/shared/live/chatEvents'
import { createLiveChatBroker, type ChatAdapter } from '../src/main/liveChat'
import type { LiveCredentialStore } from '../src/main/liveCredentials'

function memStore(): LiveCredentialStore & { m: Map<string, string> } {
  const m = new Map<string, string>()
  return {
    m,
    has: async (id) => m.has(id),
    get: async (id) => m.get(id) ?? null,
    set: async (id, k) => { m.set(id, k); return null },
    remove: async (id) => { m.delete(id) }
  }
}

test('markup, scripts and entities become plain text', () => {
  const out = sanitizeChatText('<img src=x onerror=alert(1)>hi<script>alert(2)</script> &lt;b&gt;')
  assert.ok(!/[<>]/.test(out), out)
  assert.ok(!/&\w+;/.test(out), out)
})

test('URLs are inert text with host only; dangerous schemes never survive', () => {
  const out = sanitizeChatText('see https://evil.example/a?token=SECRET javascript:alert(1) file:///C:/x data:text/html,<b> www.x.org/p')
  assert.ok(!out.includes('SECRET'), out)
  assert.ok(!/javascript:|file:|data:|https?:/i.test(out), out)
  assert.ok(out.includes('[link: evil.example]'), out)
})

test('hidden/bidi/zero-width characters are removed and text is bounded', () => {
  assert.equal(sanitizeChatText('a\u202eb\u200bc\u0000d'), 'abcd')
  assert.ok(sanitizeChatText('x'.repeat(100000)).length <= CHAT_MAX_TEXT)
})

test('events: bad shapes, ids, kinds and oversized payloads are rejected', () => {
  const ok = { id: 'm1', kind: 'message', name: 'ann', text: 'hello' }
  assert.ok(sanitizeChatEvent(ok, 'custom'))
  for (const bad of [null, 5, 'x', [], { ...ok, id: '../../x' }, { ...ok, kind: 'html' }, { ...ok, name: '' }, { ...ok, text: '' },
    { ...ok, text: 'y'.repeat(20000) }]) assert.equal(sanitizeChatEvent(bad, 'custom'), null)
  assert.equal(sanitizeChatEvent(ok, 'bad provider!'), null)
  const cyc: Record<string, unknown> = { ...ok }; cyc.self = cyc
  assert.equal(sanitizeChatEvent(cyc, 'custom'), null)
  const e = sanitizeChatEvent({ ...ok, kind: 'donation', amount: 1e30, extra: '<b>' }, 'custom')
  assert.ok(e && e.amount <= 1_000_000_000 && !('extra' in e))
})

test('spam: rate limit, duplicates and history bound', () => {
  const b = createChatBuffer(5, 3)
  const ev = (i: number) => sanitizeChatEvent({ id: `m${i}`, kind: 'message', name: 'n', text: 't' }, 'custom')!
  assert.equal([0, 1, 2, 3, 4].filter((i) => b.push(ev(i), 1000)).length, 3)
  assert.equal(b.push(ev(0), 5000), false)
  for (let i = 10; i < 30; i++) b.push(ev(i), 5000 + i * 1000)
  assert.ok(b.list().length <= 5)
  assert.ok(b.dropped() >= 3)
})

test('moderation by name and word', () => {
  const e = sanitizeChatEvent({ id: 'a', kind: 'message', name: 'Troll', text: 'buy Cheap stuff' }, 'custom')!
  assert.ok(isModerated(e, { blockedNames: ['troll'], blockedWords: [] }))
  assert.ok(isModerated(e, { blockedNames: [], blockedWords: ['cheap'] }))
  assert.ok(!isModerated(e, { blockedNames: ['x'], blockedWords: ['zzz'] }))
})

function adapter(log: string[], fail = false): ChatAdapter & { emit?: (r: unknown) => void; drop?: () => void } {
  const a: ChatAdapter & { emit?: (r: unknown) => void; drop?: () => void } = {
    id: 'custom', label: 'Custom',
    open: async (token, emit, closed) => {
      log.push(`open:${token}`)
      if (fail) throw new Error(`boom ${token}`)
      a.emit = emit; a.drop = () => closed('x')
      return { close: () => { log.push('close') } }
    },
    revoke: async () => { log.push('revoke') }
  }
  return a
}

test('broker: no connect without a token or when disabled; never auto-connects', async () => {
  const st = memStore(); const log: string[] = []
  let on = true
  const b = createLiveChatBroker({ adapters: [adapter(log)], credentials: st, enabled: () => on })
  assert.equal(await b.connect('custom'), 'Sign in to this account first.')
  assert.equal(await b.saveToken('nope', 't'), 'Unknown chat provider.')
  await b.saveToken('custom', 'tok')
  assert.deepEqual(log, [])
  on = false
  assert.equal(await b.connect('custom'), 'Live Studio is not available.')
  assert.deepEqual(log, [])
})

test('broker: sanitizes events, drops hostile ones, tokens stay in the store, outage message hides the token', async () => {
  const st = memStore(); const log: string[] = []
  const a = adapter(log)
  const b = createLiveChatBroker({ adapters: [a], credentials: st, enabled: () => true })
  await b.saveToken('custom', 'tok-123')
  assert.equal(await b.connect('custom'), null)
  const seen: string[] = []
  b.onEvent((e) => seen.push(e.text))
  a.emit!({ id: '1', kind: 'message', name: 'a', text: '<script>x</script>hi' })
  a.emit!({ id: '2', kind: 'message', name: 'a', text: 'x', __proto__: { polluted: 1 }, token: 'tok-123' })
  a.emit!('not an object')
  assert.equal(seen.length, 2)
  assert.ok(seen.every((t) => !/[<>]/.test(t)))
  assert.ok(!JSON.stringify(b.history()).includes('tok-123'))
  assert.equal(({} as Record<string, unknown>).polluted, undefined)
  const bad = createLiveChatBroker({ adapters: [adapter([], true)], credentials: st, enabled: () => true })
  const msg = await bad.connect('custom')
  assert.ok(msg && !msg.includes('tok-123') && !msg.includes('boom'))
})

test('broker: revoke disconnects, calls the provider and deletes the token; reset clears history', async () => {
  const st = memStore(); const log: string[] = []
  const a = adapter(log)
  const b = createLiveChatBroker({ adapters: [a], credentials: st, enabled: () => true })
  await b.saveToken('custom', 'tok')
  await b.connect('custom')
  a.emit!({ id: '1', kind: 'follow', name: 'z', text: '' })
  assert.equal(b.history().length, 1)
  await b.revoke('custom')
  assert.deepEqual(log.slice(-2), ['close', 'revoke'])
  assert.equal(st.m.size, 0)
  assert.equal(b.providers()[0].connected, false)
  await b.saveToken('custom', 'tok2'); await b.connect('custom')
  await b.reset()
  assert.equal(b.history().length, 0)
  assert.equal(b.providers()[0].connected, false)
})

test('broker: a chat drop or provider error is isolated (no sink dependency, listener errors contained)', async () => {
  const st = memStore(); const log: string[] = []
  const a = adapter(log)
  const b = createLiveChatBroker({ adapters: [a], credentials: st, enabled: () => true })
  await b.saveToken('custom', 'tok'); await b.connect('custom')
  b.onEvent(() => { throw new Error('listener') })
  a.emit!({ id: '1', kind: 'message', name: 'a', text: 'ok' })
  a.drop!()
  assert.equal(b.providers()[0].connected, false)
})
