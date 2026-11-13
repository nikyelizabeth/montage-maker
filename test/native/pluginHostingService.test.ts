// DAW-E6b (protocol 19, design section 16): hosting groups through the REAL audio service. Three stub gains with the same
// `hostGroup` share one host process (status `shared`); a test-hook kill of one is blamed on it (crashed, forced bypass,
// restarted alone) while its group mates restart with reason 'host-shared' (no bypass, no crash counted); '' = alone; a bad
// token is refused. Audio and blame details: test/native/pluginGroupNative.test.ts. Skipped when the binaries are not built.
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

test('DAW-E6b: hostGroup shares one host; a crash is blamed on its plugin, group mates restart with host-shared', { skip, timeout: 90000 }, async () => {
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
  const status = async (): Promise<PluginSlotEvent[]> => {
    const s = await svc.request({ type: 'pluginSlotStatus' })
    assert.ok(s.ok)
    return (s.ok ? s.result['slots'] : []) as PluginSlotEvent[]
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b', 'c']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    const badToken = await add({ hostGroup: 'Track A' })
    assert.ok(!badToken.ok && /bad host group/.test(badToken.error), JSON.stringify(badToken))

    for (const [track, slot] of [['a', 0], ['a', 1], ['b', 0]] as const) assert.ok((await add({ track, slot, hostGroup: 's' })).ok)
    assert.ok((await add({ track: 'c', slot: 0, hostGroup: '' })).ok)
    for (const [track, slot] of [['a', 0], ['a', 1], ['b', 0], ['c', 0]] as const)
      await waitFor(`${track}/${slot} ready`, (e) => e.state === 'ready' && e.track === track && e.slot === slot)
    const before = await status()
    assert.equal(before.length, 4)
    for (const s of before) assert.equal(s.shared === true, s.track !== 'c', `${s.track}/${s.slot} shared flag`)

    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    const crashed = await waitFor('a/0 crashed', (e) => e.state === 'crashed' && e.track === 'a' && e.slot === 0)
    assert.equal(crashed.reason, 'crashed')
    const blamed = await waitFor('a/0 restarted', (e) => e.state === 'restarted' && e.track === 'a' && e.slot === 0)
    assert.equal(blamed.forcedBypass, true)
    assert.equal(blamed.crashes, 1)
    assert.equal(blamed.shared, undefined, 'the blamed plugin restarted alone (auto-isolation)')
    for (const [track, slot] of [['a', 1], ['b', 0]] as const) {
      const mate = await waitFor(`${track}/${slot} host-shared restart`, (e) => e.state === 'restarted' && e.track === track && e.slot === slot)
      assert.equal(mate.reason, 'host-shared')
      assert.equal(mate.forcedBypass, false)
      assert.equal(mate.crashes, 0)
      assert.equal(mate.shared, true)
    }
    assert.ok(!events.some((e) => e.track === 'c' && (e.state === 'crashed' || e.state === 'restarted')), 'the alone plugin never noticed')
    const after = await status()
    assert.deepEqual(after.map((s) => `${s.track}/${s.slot}:${s.state === 'ready' || s.state === 'restarted'}:${s.shared === true}`).sort(),
      ['a/0:true:false', 'a/1:true:true', 'b/0:true:true', 'c/0:true:false'])
  } finally {
    await svc.stop()
  }
})
