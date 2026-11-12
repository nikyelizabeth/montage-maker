// DAW-E3a2 cp2: hosted plugin slots through the REAL audio service (protocol 13, design section 14). The service runs the
// null clock (no device), hosts the test-only Mirage Stub Gain VST3 (trusted containment) on a graph track and reports
// every state change as a `pluginSlot` event: ready, crash (test-hook kill) -> restarted with forced bypass, user
// re-enable, refusals (changed file, unknown track, bad path, locked), remove/remove-all, graph without the track.
// The audio itself is proven by test/native/pluginEngineNative.test.ts. Skipped when the binaries are not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { validatePluginSlotEvent, type PluginSlotEvent } from '../../src/shared/plugins/pluginSlotProtocol'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const stub = path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const binary = path.join(stub, 'Contents', 'x86_64-win', 'MirageStubGain.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(binary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub not built (npm run build:native)' : false

const graph = (ids: string[]): GraphDescription => ({
  master: 1,
  tracks: ids.map((id) => ({ id, gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine' as const, freq: 220, amp: 0.3 } }] })),
})

test('plugin slots in the real service: ready, crash -> restarted + forced bypass, re-enable, refusals, remove', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginSlotEvent[] = []
  svc.addEventListener((e) => {
    if (e.name !== 'pluginSlot') return
    const v = validatePluginSlotEvent(e.data)
    assert.ok(v.ok, `event passes the strict schema: ${JSON.stringify(e.data)}`)
    if (v.ok) events.push(v.value)
  })
  const waitFor = async (what: string, pred: (e: PluginSlotEvent) => boolean, ms = 20000): Promise<PluginSlotEvent> => {
    const until = Date.now() + ms
    for (;;) {
      const hit = events.find(pred)
      if (hit) return hit
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(events)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const st = fs.statSync(binary)
  const add = (over: Record<string, unknown> = {}) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
    protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1, ...over,
  } as never)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    // refusals before anything starts
    const changed = await add({ size: st.size + 1 })
    assert.ok(!changed.ok && /file changed since the scan/.test(changed.error), JSON.stringify(changed))
    const unknown = await add({ track: 'zz' })
    assert.ok(!unknown.ok && /unknown track/.test(unknown.error))
    const rel = await add({ path: 'plugins\\x.vst3' })
    assert.ok(!rel.ok && /bad plugin path/.test(rel.error))
    const sandboxedNoContainer = await add({ trusted: false })
    assert.ok(!sandboxedNoContainer.ok && /bad container/.test(sandboxedNoContainer.error))

    // add -> starting -> ready, latency 2 x 256 (+ the stub's own 0)
    const r = await add()
    assert.ok(r.ok && r.result['accepted'] === true, JSON.stringify(r))
    const ready = await waitFor('ready', (e) => e.state === 'ready')
    assert.equal(ready.track, 'a')
    assert.equal(ready.latency, 512)
    const status = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(status.ok)
    const slots = (status.ok ? status.result['slots'] : []) as PluginSlotEvent[]
    assert.equal(slots.length, 1)
    assert.equal(slots[0]!.state, 'ready')

    // crash injection -> crashed, restarted with forced bypass (the blamed plugin stays bypassed)
    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    const crashed = await waitFor('crashed', (e) => e.state === 'crashed')
    assert.equal(crashed.reason, 'crashed')
    const restarted = await waitFor('restarted', (e) => e.state === 'restarted')
    assert.equal(restarted.forcedBypass, true)
    assert.equal(restarted.crashes, 1)
    assert.equal(restarted.restarts, 1)
    assert.equal(restarted.epoch, ready.epoch, 'same slot epoch')

    // the user's Re-enable clears the forced bypass
    assert.ok((await svc.request({ type: 'pluginSlotSet', track: 'a', slot: 0, bypass: false })).ok)
    const after = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(after.ok)
    assert.equal(((after.ok ? after.result['slots'] : []) as PluginSlotEvent[])[0]!.forcedBypass, false)
    const nothing = await svc.request({ type: 'pluginSlotSet', track: 'b', slot: 0, mix: 0.5 })
    assert.ok(!nothing.ok && /no plugin in this slot/.test(nothing.error))

    // lock: remove-all refuses later adds until unlocked
    assert.ok((await svc.request({ type: 'pluginSlotRemove', all: true })).ok)
    await waitFor('removed (lock)', (e) => e.state === 'removed' && e.epoch === ready.epoch)
    const locked = await add()
    assert.ok(!locked.ok && /locked/.test(locked.error))
    assert.ok((await svc.request({ type: 'pluginSlotUnlock' })).ok)

    // a new add gets a new epoch; a graph without the track removes it
    assert.ok((await add()).ok)
    const ready2 = await waitFor('ready again', (e) => e.state === 'ready' && e.epoch > ready.epoch)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['b']) })).ok)
    await waitFor('removed with its track', (e) => e.state === 'removed' && e.epoch === ready2.epoch)
    const empty = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(empty.ok)
    assert.equal(((empty.ok ? empty.result['slots'] : []) as unknown[]).length, 0)
  } finally {
    await svc.stop()
  }
})

test('plugin slots: kill is a test hook only', { skip, timeout: 30000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const r = await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })
    assert.ok(!r.ok && /test hooks are off/.test(r.error))
  } finally {
    await svc.stop()
  }
})
