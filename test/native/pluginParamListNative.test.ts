// The parameter list of a hosted plugin read through the REAL audio service and plugin host (test-only Mirage Stub Param
// VST3: one parameter "Gain", VST3 ParamID 0): pluginStateParams -> pluginState event op "params" -> pull/release with
// params: true -> main's validator -> both menus (the slot's Automate entries and the Modulate picker) list "Gain".
// Skipped when the binaries are not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { parsePluginParamList } from '../../src/main/pluginParams'
import { automateSlotEntries } from '../../src/shared/music/automationControl'
import { modTargetOptions } from '../../src/shared/music/modulation'
import { StateAssembler, validatePluginStateEvent, type PluginStateEvent } from '../../src/shared/plugins/pluginStateProtocol'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../../src/shared/music/model'
import { newSlot } from '../../src/shared/plugins/pluginState'
import type { PluginDescription } from '../../src/shared/plugins/scan'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const paramStub = path.join(build, 'mm_host_stub_param_artefacts', 'Release', 'VST3', 'MirageStubParam.vst3')
const paramBinary = path.join(paramStub, 'Contents', 'x86_64-win', 'MirageStubParam.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(paramBinary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or param stub not built (npm run build:native)' : false

test('host parameter list: the stub param plugin lists "Gain" in the Automate menu and the Modulate picker', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: PluginStateEvent[] = []
  svc.addEventListener((e) => { if (e.name === 'pluginState') { const v = validatePluginStateEvent(e.data); if (v.ok) events.push(v.value) } })
  const req = async (r: Record<string, unknown>) => {
    const x = await svc.request(r as never)
    assert.ok(x.ok, `${String(r['type'])}: ${JSON.stringify(x)}`)
    return (x.ok ? x.result : {}) as Record<string, unknown>
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req({ type: 'setGraph', graph: { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [] }] } })
    const st = fs.statSync(paramBinary)
    const add = await req({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: paramStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    })
    const epoch = Number(add['epoch'])
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    for (let i = 0; i < 400; i++) {
      const s = await req({ type: 'pluginSlotStatus' })
      if (((s['slots'] ?? []) as { state: string }[]).some((x) => x.state === 'ready')) break
      await req({ type: 'advanceNull', frames: 256 })
      await new Promise((r) => setTimeout(r, 25))
    }

    await req({ type: 'pluginStateParams', track: 'a', slot: 0, epoch })
    let ev: PluginStateEvent | undefined
    for (let i = 0; i < 200 && !ev; i++) { await new Promise((r) => setTimeout(r, 25)); ev = events.find((e) => e.op === 'params') }
    assert.ok(ev, 'params event')
    assert.equal(ev.result, 'ready')
    const asm = new StateAssembler(ev.bytes!, ev.crc32!)
    while (!asm.done) assert.equal(asm.add(await req({ type: 'pluginStatePull', track: 'a', slot: 0, epoch, offset: asm.nextOffset, params: true })), null)
    await req({ type: 'pluginStateRelease', track: 'a', slot: 0, epoch, params: true })
    const bytes = asm.finish()
    assert.ok(bytes)
    const list = parsePluginParamList(bytes)
    assert.ok(list)
    // "Bypass" is the VST3 bypass parameter JUCE's wrapper adds to the stub (a real, automatable parameter of the plugin)
    assert.deepEqual(list, [{ id: 0, name: 'Gain' }, { id: 1, name: 'Bypass' }])

    // the state path is untouched: its buffer was never filled, a state pull still says so
    const statePull = await svc.request({ type: 'pluginStatePull', track: 'a', slot: 0, epoch, offset: 0 } as never)
    assert.equal(statePull.ok, false)
    // released: the list cannot be pulled again
    const again = await svc.request({ type: 'pluginStatePull', track: 'a', slot: 0, epoch, offset: 0, params: true } as never)
    assert.equal(again.ok, false)

    // both menus
    assert.ok(automateSlotEntries('a', 's1', false, list).some((e) => e.label === 'Automate Gain'))
    const stub: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Stub Param', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }
    const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
      const r = applyMusicCommand(s, c)
      assert.equal(r.ok, true, r.ok ? '' : r.reason)
      return (r as { section: MusicSection }).section
    }
    const section = must(must(undefined, { op: 'addTrack', id: 'a', name: 'Bass' }), { op: 'setPluginSlots', target: 'a', slots: [newSlot('s1', stub)] })
    const opts2 = modTargetOptions(section, (track, slot) => (track === 'a' && slot === 's1' ? list : undefined))
    assert.ok(opts2.some((o) => o.label === 'Bass · Stub Param · Gain' && o.target.prop === 'pluginParam'), JSON.stringify(opts2.map((o) => o.label)))
  } finally {
    await svc.stop()
  }
})
