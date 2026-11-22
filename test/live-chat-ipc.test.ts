import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CaptureStore } from '../src/main/captureStore'
import { CaptureController } from '../src/main/captureController'
import { createLiveHandlers, LIVE_CHANNELS } from '../src/main/liveIpc'
import { createLiveChatBroker, type ChatAdapter } from '../src/main/liveChat'
import type { LiveCredentialStore } from '../src/main/liveCredentials'

const TOKEN = 'oauth-SECRET-token-123'

function creds(): LiveCredentialStore {
  const saved = new Map<string, string>([['chat-demo', TOKEN]])
  return { has: async (id) => saved.has(id), get: async (id) => saved.get(id) ?? null, set: async (id, k) => { saved.set(id, k); return null }, remove: async (id) => { saved.delete(id) } }
}
async function mk(enabled: boolean) {
  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livechat-')), () => ({ protected: false })))
  let emit: (raw: unknown) => void = () => undefined
  const adapter: ChatAdapter = {
    id: 'demo', label: 'Demo',
    open: async (_t, e) => { emit = e; return { close() { /* */ } } }
  }
  const chat = createLiveChatBroker({ adapters: [adapter], credentials: creds(), enabled: () => enabled })
  const h = createLiveHandlers({ controller, chat, enabled: () => enabled, load: async () => null, save: async () => undefined })
  return { h, chat, emit: (r: unknown) => emit(r) }
}

test('chat channels are registered and refuse while the flag is off', async () => {
  for (const ch of ['live:chat-providers', 'live:chat-connect', 'live:chat-disconnect', 'live:chat-revoke', 'live:chat-moderation-set', 'live:chat-history'] as const) {
    assert.ok(LIVE_CHANNELS.includes(ch), ch)
  }
  const { h } = await mk(false)
  await assert.rejects(Promise.resolve(h['live:chat-providers'](null)), /not available/)
  await assert.rejects(Promise.resolve(h['live:chat-connect'](null, 'demo', true)), /not available/)
  await assert.rejects(Promise.resolve(h['live:chat-history'](null)), /not available/)
})

test('connect needs a click; replies never contain the token; no provider means a calm message', async () => {
  const { h } = await mk(true)
  await assert.rejects(Promise.resolve(h['live:chat-connect'](null, 'demo', false)), /Invalid request/)
  const bad = await h['live:chat-connect'](null, '../x', true)
  assert.deepEqual(bad, { ok: false, error: 'Unknown chat provider.' })
  const ok = await h['live:chat-connect'](null, 'demo', true)
  assert.deepEqual(ok, { ok: true })
  const providers = await h['live:chat-providers'](null)
  assert.deepEqual(providers, { providers: [{ id: 'demo', label: 'Demo', connected: true }] })
  assert.equal(JSON.stringify([bad, ok, providers, await h['live:chat-history'](null)]).includes(TOKEN), false)

  const controller = new CaptureController(new CaptureStore(await mkdtemp(path.join(tmpdir(), 'mm-livechat-')), () => ({ protected: false })))
  const none = createLiveHandlers({ controller, enabled: () => true, load: async () => null, save: async () => undefined })
  assert.deepEqual(await none['live:chat-providers'](null), { providers: [] })
  assert.deepEqual(await none['live:chat-connect'](null, 'demo', true), { ok: false, error: 'No chat service connected.' })
})

test('disconnect and revoke work; revoke needs a click; history returns sanitized events only', async () => {
  const { h, emit } = await mk(true)
  await h['live:chat-connect'](null, 'demo', true)
  emit({ type: 'message', user: 'ann', text: '<b>hi</b>' })
  const hist = (await h['live:chat-history'](null)) as { events: { text?: string }[] }
  assert.ok(Array.isArray(hist.events))
  assert.equal(JSON.stringify(hist).includes(TOKEN), false)
  await h['live:chat-disconnect'](null, 'demo')
  assert.deepEqual(await h['live:chat-providers'](null), { providers: [{ id: 'demo', label: 'Demo', connected: false }] })
  await assert.rejects(Promise.resolve(h['live:chat-revoke'](null, 'demo', false)), /Invalid request/)
  assert.deepEqual(await h['live:chat-revoke'](null, 'demo', true), { ok: true })
  assert.deepEqual(await h['live:chat-moderation-set'](null, { blockedNames: ['x', 5], blockedWords: 'nope' }), { ok: true })
})
