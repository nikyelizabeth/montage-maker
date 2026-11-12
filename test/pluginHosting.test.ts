// DAW-E6b hosting modes (design section 16): the pure policy (shared/plugins/hostGroups.ts), the per-profile settings store
// (main/pluginHosting.ts) and the slot relay (main/audioPluginSlots.ts): hostGroup sent only to protocol 19 services,
// a running slot whose group changes is moved with its LIVE settings (kept in place when they cannot be read), a blamed
// crash / hang is recorded and isolates the plugin, settings round-trip through the store (defaults on a broken file).
import assert from 'node:assert/strict'
import test from 'node:test'
import { HostingStore } from '../src/main/pluginHosting'
import { PluginSlotRelay } from '../src/main/audioPluginSlots'
import {
  aloneReason, applyHostingChange, chainToken, DEFAULT_HOSTING_MODE, defaultHostingSettings, hostGroupFor, HOSTING_MAX_KEYS,
  parseHostingSettings, recordFailure, validHostingChange, type HostingSettings,
} from '../src/shared/plugins/hostGroups'
import { validHostGroup } from '../src/shared/plugins/pluginSlotProtocol'
import { crc32, encodeBase64, newSlot } from '../src/shared/plugins/pluginState'
import type { PluginDescription, ScanCache } from '../src/shared/plugins/scan'
import type { SlotPlanContext } from '../src/shared/plugins/slotPlan'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'

const UID = 'ABC123'
const s = (over: Partial<HostingSettings> = {}): HostingSettings => ({ ...defaultHostingSettings(), ...over })

test('policy: default Individual; Shared one token; Grouped one opaque token per chain; alone reasons win', () => {
  assert.equal(DEFAULT_HOSTING_MODE, 'individual')
  assert.equal(hostGroupFor(s(), UID, 't1'), '', 'individual = alone')
  assert.equal(hostGroupFor(s({ mode: 'shared' }), UID, 't1'), 's')
  assert.equal(hostGroupFor(s({ mode: 'shared' }), UID, '@master'), 's')
  const g1 = hostGroupFor(s({ mode: 'grouped' }), UID, 't1'), g2 = hostGroupFor(s({ mode: 'grouped' }), UID, 't2')
  assert.match(g1, /^t:[0-9a-f]{8}$/)
  assert.notEqual(g1, g2)
  assert.equal(g1, `t:${chainToken('t1')}`, 'stable: adding other tracks never renames a group')
  assert.ok(!g1.includes('t1'), 'never the track id')
  for (const t of [g1, g2, 's', '']) assert.ok(validHostGroup(t), t)
  assert.equal(hostGroupFor(s({ mode: 'shared', alone: [UID] }), UID, 't1'), '', 'Run alone')
  assert.equal(aloneReason(s({ alone: [UID] }), UID), 'user')
  const crashed = recordFailure(s({ mode: 'grouped' }), UID, 'crashed', 1000)
  assert.equal(hostGroupFor(crashed, UID, 't1'), '', 'crash history isolates it')
  assert.equal(aloneReason(crashed, UID), 'history')
  assert.equal(hostGroupFor(s({ mode: 'shared' }), UID, 't1', true), '', 'quarantine')
  assert.equal(hostGroupFor(s({ mode: 'shared' }), '-', 't1'), '', 'no plugin key = alone')
  assert.equal(hostGroupFor(s({ mode: 'shared' }), 'bad key', 't1'), '')
})

test('settings: parse drops unknown/bad entries, caps keys, keeps newest history; changes validated', () => {
  assert.deepEqual(parseHostingSettings(null), defaultHostingSettings())
  assert.deepEqual(parseHostingSettings({ version: 2, mode: 'shared' }), defaultHostingSettings(), 'unknown version = defaults')
  const p = parseHostingSettings({ version: 1, mode: 'grouped', extra: 1, alone: ['A1', 'A1', 'bad key', 3, 'B2'], history: { C3: { crashes: 2, hangs: -1, last: 5, x: 1 }, 'bad key': { crashes: 1 }, D4: { crashes: 0, hangs: 0 } } })
  assert.deepEqual(p, { version: 1, mode: 'grouped', alone: ['A1', 'B2'], history: { C3: { crashes: 2, hangs: 0, quarantines: 0, last: 5 } } })
  assert.equal(parseHostingSettings({ version: 1, mode: 'bogus' }).mode, 'individual')
  const many = { version: 1, mode: 'shared', alone: Array.from({ length: 300 }, (_, i) => `K${i}`), history: Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`K${i}`, { crashes: 1, last: i }])) }
  const capped = parseHostingSettings(many)
  assert.equal(capped.alone.length, HOSTING_MAX_KEYS)
  assert.equal(capped.alone.at(-1), 'K299', 'newest kept')
  assert.equal(Object.keys(capped.history).length, HOSTING_MAX_KEYS)
  assert.ok(capped.history['K299'] && !capped.history['K0'], 'oldest history dropped')
  let x = recordFailure(s(), UID, 'hung', 7)
  x = recordFailure(x, UID, 'crashed', 9)
  x = recordFailure(x, UID, 'quarantined', 11)
  assert.deepEqual(x.history[UID], { crashes: 1, hangs: 1, quarantines: 1, last: 11 })
  for (const ok of [{ kind: 'mode', mode: 'shared' }, { kind: 'alone', key: UID, alone: true }, { kind: 'forget', key: UID }]) assert.ok(validHostingChange(ok), JSON.stringify(ok))
  for (const bad of [null, { kind: 'mode', mode: 'all' }, { kind: 'mode', mode: 'shared', x: 1 }, { kind: 'alone', key: 'bad key', alone: true }, { kind: 'alone', key: UID }, { kind: 'forget' }, { kind: 'wipe' }]) assert.ok(!validHostingChange(bad), JSON.stringify(bad))
  const on = applyHostingChange(s(), { kind: 'alone', key: UID, alone: true })
  assert.deepEqual(on.alone, [UID])
  assert.deepEqual(applyHostingChange(on, { kind: 'alone', key: UID, alone: false }).alone, [])
  assert.equal(applyHostingChange(x, { kind: 'forget', key: UID }).history[UID], undefined)
})

test('store: defaults on a broken or locked file; change and failure are written; forget re-reads', async () => {
  const written: HostingSettings[] = []
  let file: unknown = { version: 1, mode: 'shared', alone: [], history: {} }
  const store = new HostingStore({ read: async () => file, write: async (v) => { written.push(v) }, now: () => 42 })
  assert.equal(store.peek().mode, 'individual', 'defaults until loaded')
  assert.equal((await store.get()).mode, 'shared')
  await store.change({ kind: 'mode', mode: 'grouped' })
  await store.failed(UID, 'crashed')
  await store.flushed()
  assert.equal(written.length, 2)
  assert.deepEqual(written[1], { version: 1, mode: 'grouped', alone: [], history: { [UID]: { crashes: 1, hangs: 0, quarantines: 0, last: 42 } } })
  file = { version: 1, mode: 'individual' }
  store.forget()
  assert.equal((await store.get()).mode, 'individual', 'the next profile reads its own file')
  const broken = new HostingStore({ read: async () => { throw new Error('locked') }, write: async () => { throw new Error('locked') } })
  assert.deepEqual(await broken.get(), defaultHostingSettings())
  await broken.change({ kind: 'mode', mode: 'shared' })
  await broken.flushed()
  assert.equal(broken.peek().mode, 'shared', 'a failed write keeps the session value')
})

// ---- relay ----
const desc = (over: Partial<PluginDescription> = {}): PluginDescription => ({ uid: UID, name: 'Stub Gain', vendor: 'Mirage', version: '1.0', format: 'VST3', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }], ...over })
const cache = (): ScanCache => ({
  version: 1 as ScanCache['version'], folders: [],
  entries: [{ path: 'c:\\vst3\\stub.vst3', displayPath: 'C:\\VST3\\Stub.vst3', size: 1234, mtimeMs: 1700000000000, scannedAt: '2026-11-11T00:00:00Z', plugins: [desc()], quarantine: null, trustedScan: true }],
})
const open: SlotPlanContext = { protectedProject: false, protectedSessionUnlocked: false, protectedProfile: false, denyRoots: [] }
const section = (slots: unknown[]) => ({ tracks: [{ id: 't1', pluginSlots: slots }], master: {} })
const LIVE = new Uint8Array([7, 8, 9, 10])

function fakeService(opts: { stateReadable: boolean }) {
  const sent: Record<string, unknown>[] = []
  let epoch = 0
  const ev: ((e: AudioEvent) => void)[] = []
  const fire = (name: 'pluginSlot' | 'pluginState', data: Record<string, unknown>) => ev.forEach((f) => f({ type: 'event', name, data }))
  return {
    sent, fire,
    request: async (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      if (r['type'] === 'pluginSlotAdd') return { type: 'reply', id: 1, ok: true, result: { accepted: true, epoch: ++epoch } }
      if (r['type'] === 'pluginStateGet') {
        if (!opts.stateReadable) return { type: 'reply', id: 1, ok: false, error: 'not running' }
        setTimeout(() => fire('pluginState', { track: r['track'] as string, slot: r['slot'] as number, epoch: r['epoch'] as number, op: 'get', result: 'ready', bytes: LIVE.length, crc32: crc32(LIVE) }), 1)
      }
      if (r['type'] === 'pluginStatePull') return { type: 'reply', id: 1, ok: true, result: { offset: 0, total: LIVE.length, data: encodeBase64(LIVE) } }
      return { type: 'reply', id: 1, ok: true, result: {} }
    },
    addEventListener: (f: (e: AudioEvent) => void) => { ev.push(f) },
    addReadyListener: () => () => {},
  }
}

test('relay: hostGroup sent per slot (undefined = not sent), a group change moves the slot with its live settings, failures recorded', async () => {
  const svc = fakeService({ stateReadable: true })
  let settings = s()
  let protocol = 18
  const failures: [string, string][] = []
  const relay = new PluginSlotRelay({
    service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: () => {},
    hostGroup: (x) => (protocol < 19 ? undefined : hostGroupFor(settings, x.uid, x.chain)),
    pluginFailed: (uid, kind) => failures.push([uid, kind]),
  })
  const s1 = newSlot('s1', desc())
  await relay.sync(section([s1]))
  assert.equal('hostGroup' in svc.sent[0]!, false, 'older service: the field is not sent')
  protocol = 19
  await relay.resync()
  assert.equal(svc.sent.length, 1, "not sent and '' both mean alone: nothing to move")
  // a new service generation: the relay re-adds with the token
  await relay.clear()
  await relay.sync(section([s1]))
  const add = svc.sent.filter((r) => r['type'] === 'pluginSlotAdd').at(-1)!
  assert.equal(add['hostGroup'], '', 'Individual: alone')
  settings = s({ mode: 'shared' })
  await relay.resync()
  const types = svc.sent.map((r) => r['type'])
  const at = types.lastIndexOf('pluginStateGet')
  assert.ok(at > 0, 'live settings read before the move')
  assert.deepEqual(types.slice(at), ['pluginStateGet', 'pluginStatePull', 'pluginStateRelease', 'pluginSlotRemove', 'pluginSlotAdd', 'pluginStatePut', 'pluginStateApply'])
  assert.equal(svc.sent.at(-3)!['hostGroup'], 's')
  assert.equal(svc.sent.at(-2)!['data'], encodeBase64(LIVE), 'the live settings, not the saved ones')
  const n = svc.sent.length
  await relay.resync()
  assert.equal(svc.sent.length, n, 'same group: nothing sent')
  // a blamed crash is recorded; a group mate's host-shared restart is not
  const epoch = svc.sent.filter((r) => r['type'] === 'pluginSlotAdd').length
  const base = { track: 't1', slot: 0, epoch, latency: 512, crashes: 0, restarts: 0, hostLate: 0, sanitised: 0, forcedBypass: false }
  svc.fire('pluginSlot', { ...base, state: 'restarted', reason: 'host-shared', shared: true })
  svc.fire('pluginSlot', { ...base, state: 'crashed', reason: 'hung', crashes: 1, forcedBypass: true })
  assert.deepEqual(failures, [[UID, 'hung']])
})

test('relay: a slot whose live settings cannot be read stays where it is (no restart, no loss)', async () => {
  const svc = fakeService({ stateReadable: false })
  let settings = s()
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: () => {}, hostGroup: (x) => hostGroupFor(settings, x.uid, x.chain) })
  await relay.sync(section([newSlot('s1', desc())]))
  settings = s({ mode: 'grouped' })
  await relay.resync()
  assert.deepEqual(svc.sent.map((r) => r['type']), ['pluginSlotAdd', 'pluginStateGet'], 'read refused -> no remove, no re-add')
  assert.deepEqual(relay.runningKeys, ['t1#0'])
})
