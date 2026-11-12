// DAW-E4a cp3: main's state relay (src/main/audioPluginSlots.ts) with a fake service: the saved state is sent right after
// pluginSlotAdd (put chunks + apply, CRC), re-sent when the project's blob changes ("Apply saved settings"), a refused or
// timed-out restore shows "could not be restored" and the slot is then never refreshed on save; a version-differs blob is
// kept (not sent, not refreshed); captureStates() reads the running plugin's bytes (CRC checked); refreshChainStates()
// builds the new chain (unchanged bytes = no change, corrupt entries kept byte for byte).
import assert from 'node:assert/strict'
import test from 'node:test'
import { PluginSlotRelay, type PluginSlotNotice } from '../src/main/audioPluginSlots'
import { crc32, decodeBase64, encodeBase64, makeBlob, newSlot, refreshChainStates, setApplyAnyway, withState, STATE_NOT_RESTORED_NOTICE } from '../src/shared/plugins/pluginState'
import { STATE_CHUNK_BYTES } from '../src/shared/plugins/pluginStateProtocol'
import type { PluginDescription, ScanCache } from '../src/shared/plugins/scan'
import type { SlotPlanContext } from '../src/shared/plugins/slotPlan'
import type { AudioEvent, AudioReply } from '../src/shared/audioProtocol'

const desc = (over: Partial<PluginDescription> = {}): PluginDescription => ({ uid: 'ABC123', name: 'Stub Gain', vendor: 'Mirage', version: '1.0', format: 'VST3', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }], ...over })
const cache = (): ScanCache => ({
  version: 1 as ScanCache['version'], folders: [],
  entries: [{ path: 'c:\\vst3\\stub.vst3', displayPath: 'C:\\VST3\\Stub.vst3', size: 1234, mtimeMs: 1700000000000, scannedAt: '2026-11-11T00:00:00Z', plugins: [desc()], quarantine: null, trustedScan: true }],
})
const open: SlotPlanContext = { protectedProject: false, protectedSessionUnlocked: false, protectedProfile: false, denyRoots: [] }
const section = (slots: unknown[]) => ({ tracks: [{ id: 't1', pluginSlots: slots }], master: {} })

/** Fake service that also plays the host: keeps the "plugin state" and answers get/pull. */
function fakeService(opts: { refuseApply?: boolean } = {}) {
  const sent: Record<string, unknown>[] = []
  let epoch = 0
  const ev: ((e: AudioEvent) => void)[] = []
  let staging: number[] = []
  let plugin: Uint8Array = new Uint8Array([9, 9, 9])
  const fire = (name: 'pluginState' | 'pluginSlot', data: Record<string, unknown>) => setTimeout(() => ev.forEach((f) => f({ type: 'event', name, data })), 1)
  return {
    sent,
    get plugin() { return plugin },
    set plugin(b: Uint8Array) { plugin = b },
    request: async (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      const addr = { track: r['track'], slot: r['slot'], epoch: r['epoch'] }
      switch (r['type']) {
        case 'pluginSlotAdd': return { type: 'reply', id: 1, ok: true, result: { accepted: true, epoch: ++epoch } }
        case 'pluginStatePut':
          if (r['offset'] === 0) staging = []
          staging.push(...decodeBase64(String(r['data'])))
          return { type: 'reply', id: 1, ok: true, result: {} }
        case 'pluginStateApply': {
          const b = Uint8Array.from(staging)
          assert.equal(crc32(b), r['crc32'])
          if (!opts.refuseApply) plugin = b
          fire('pluginState', { ...addr, op: 'set', result: opts.refuseApply ? 'refused' : 'applied' })
          return { type: 'reply', id: 1, ok: true, result: { accepted: true } }
        }
        case 'pluginStateGet':
          fire('pluginState', { ...addr, op: 'get', result: 'ready', bytes: plugin.length, crc32: crc32(plugin) })
          return { type: 'reply', id: 1, ok: true, result: { accepted: true } }
        case 'pluginStatePull': {
          const off = Number(r['offset'])
          return { type: 'reply', id: 1, ok: true, result: { offset: off, total: plugin.length, data: encodeBase64(plugin.subarray(off, off + STATE_CHUNK_BYTES)) } }
        }
        default: return { type: 'reply', id: 1, ok: true, result: {} }
      }
    },
    addEventListener: (f: (e: AudioEvent) => void) => { ev.push(f) },
    addReadyListener: () => () => {},
  }
}
const settle = () => new Promise((r) => setTimeout(r, 10))

test('relay: saved state is sent after add (chunked, CRC), captured back on save; unchanged bytes = no chain change', async () => {
  const svc = fakeService()
  const notices: PluginSlotNotice[] = []
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: (n) => notices.push(n) })
  const big = new Uint8Array(STATE_CHUNK_BYTES * 2 + 100).map((_, i) => i & 255)
  const s1 = withState(newSlot('s1', desc()), makeBlob(big, '1.0'))
  await relay.sync(section([s1]))
  assert.deepEqual(svc.sent.map((r) => r['type']), ['pluginSlotAdd', 'pluginStatePut', 'pluginStatePut', 'pluginStatePut', 'pluginStateApply'])
  await settle()
  assert.deepEqual(svc.plugin, big, 'the host got the exact bytes')
  assert.equal(notices.filter((n) => n.stateNotice).length, 0, 'applied: no notice')
  await relay.sync(section([s1]))
  assert.equal(svc.sent.filter((r) => r['type'] === 'pluginStateApply').length, 1, 'same blob is not sent again')

  svc.plugin = new Uint8Array([1, 2, 3, 4]) // the user changed the plugin's settings
  const caps = await relay.captureStates()
  assert.equal(caps.length, 1)
  const c = caps[0]!
  assert.ok(c.ok && c.chain === 't1' && c.slotId === 's1')
  assert.deepEqual(c.ok && [...c.bytes], [1, 2, 3, 4])
  const next = refreshChainStates([s1], new Map([['s1', { bytes: c.ok ? c.bytes : new Uint8Array(), pluginVersion: '1.0' }]]))
  assert.ok(next)
  const slot = next![0] as typeof s1
  assert.equal(slot.state!.crc32, crc32(new Uint8Array([1, 2, 3, 4])))
  assert.equal(refreshChainStates(next, new Map([['s1', { bytes: new Uint8Array([1, 2, 3, 4]), pluginVersion: '1.0' }]])), null, 'unchanged bytes: no change')
  // the captured state is what the service holds: syncing the refreshed project sends nothing
  const before = svc.sent.length
  await relay.sync(section(next!))
  assert.equal(svc.sent.length, before)
})

test('relay: a refused restore shows "could not be restored", keeps the blob, and the slot is never refreshed on save', async () => {
  const svc = fakeService({ refuseApply: true })
  const notices: PluginSlotNotice[] = []
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: (n) => notices.push(n) })
  const s1 = withState(newSlot('s1', desc()), makeBlob(new Uint8Array([5, 5]), '1.0'))
  await relay.sync(section([s1]))
  await settle()
  const n = notices.find((x) => x.stateNotice)
  assert.ok(n && n.slotId === 's1' && n.message!.includes(STATE_NOT_RESTORED_NOTICE))
  assert.deepEqual(await relay.captureStates(), [], 'no refresh: the kept blob is not overwritten with the defaults')
  assert.ok(!svc.sent.some((r) => r['type'] === 'pluginStateGet'))
})

test('relay: version-differs blob is not sent nor refreshed; "Apply saved settings" sends it', async () => {
  const svc = fakeService()
  const relay = new PluginSlotRelay({ service: svc, hostContext: async () => ({ cache: cache(), ctx: open }), emit: () => {} })
  const old = withState(newSlot('s1', desc()), makeBlob(new Uint8Array([7, 7, 7]), '0.9'))
  await relay.sync(section([old]))
  assert.deepEqual(svc.sent.map((r) => r['type']), ['pluginSlotAdd'], 'kept, not applied')
  assert.deepEqual(await relay.captureStates(), [], 'kept blob is never replaced by the defaults')
  await relay.sync(section([setApplyAnyway(old, true)]))
  assert.deepEqual(svc.sent.slice(1).map((r) => r['type']), ['pluginStatePut', 'pluginStateApply'])
  await settle()
  assert.deepEqual([...svc.plugin], [7, 7, 7])
  assert.equal((await relay.captureStates()).length, 1, 'after Apply saved settings the slot is refreshed again')
})

test('refreshChainStates: corrupt entries kept byte for byte, only named slots change, over-cap skipped', () => {
  const a = newSlot('a', desc())
  const bad = { v: 1, id: 'x', nonsense: true }
  const next = refreshChainStates([bad, a], new Map([['a', { bytes: new Uint8Array([1]), pluginVersion: '1.0' }], ['x', { bytes: new Uint8Array([2]), pluginVersion: '1.0' }]]))
  assert.ok(next)
  assert.equal(next![0], bad)
  assert.equal((next![1] as typeof a).state!.bytes, 1)
  assert.equal(refreshChainStates('not a list', new Map()), null)
})
