// R12a-G3-CLAP-native checkpoint 4: a CLAP plugin slot through the REAL audio service (pluginSlotAdd with a .clap path and
// its CLAP- uid). The service accepts .clap only when it was built with the CLAP SDK (Main.cpp validPluginPath, MM_CLAP).
// Trusted: ready with the fixture's 64 samples of latency on top of the 2 x 256 handoff, crash -> restarted with forced
// bypass, remove. A uid the file does not have is refused at load. Sandboxed (LPAC): main's real stager copies the single
// .clap file + host under <root>\<16 hex>, the slot runs there and the service deletes the stage on remove.
// The app stays dark: main never discovers .clap files nor sends a CLAP slot (pluginSlotProtocol keeps .vst3 only).
// Skipped off Windows, when the service/host are not built, or when the build has no CLAP SDK.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { validatePluginSlotEvent, type PluginSlotEvent } from '../../src/shared/plugins/pluginSlotProtocol'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const release = path.join(build, 'Release')
const clap = path.join(release, 'clap-stubs', 'MirageStubClapGAIN.clap')
const scannerExe = path.join(release, 'mm-plugin-scanner.exe')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const formats = process.platform === 'win32' && fs.existsSync(scannerExe) ? spawnSync(scannerExe, ['--formats'], { encoding: 'utf8', windowsHide: true }).stdout?.trim() : ''
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
    : !fs.existsSync(path.join(release, 'mm-plugin-host.exe')) ? 'plugin host not built (npm run build:native)'
      : formats !== 'VST3 CLAP' || !fs.existsSync(clap) ? 'native build without the CLAP SDK (artifacts/clap-sdk)' : false
const uid = (id: string): string => `CLAP-${createHash('sha256').update(id, 'utf8').digest('hex').slice(0, 32).toUpperCase()}`
const GAIN = uid('com.montagemirage.test.clapgain')

const graph = (ids: string[]): GraphDescription => ({
  master: 1,
  tracks: ids.map((id) => ({ id, gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine' as const, freq: 220, amp: 0.3 } }] })),
})

const collect = (svc: AudioService): { events: PluginSlotEvent[]; waitFor: (what: string, pred: (e: PluginSlotEvent) => boolean, ms?: number) => Promise<PluginSlotEvent> } => {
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
  return { events, waitFor }
}

test('CLAP slot in the real service (trusted): ready with plugin latency, unknown uid refused, crash -> restarted, remove', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const { waitFor } = collect(svc)
  const st = fs.statSync(clap)
  const add = (over: Record<string, unknown> = {}) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot: 0, path: clap, uid: GAIN, trusted: true, container: '', memoryLimitMb: 1024,
    protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1, ...over,
  } as never)
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    // path rules still hold for .clap
    const rel = await add({ path: 'plugins\\x.clap' })
    assert.ok(!rel.ok && /bad plugin path/.test(rel.error), JSON.stringify(rel))
    const other = await add({ path: clap.replace(/\.clap$/, '.dll') })
    assert.ok(!other.ok && /bad plugin path/.test(other.error), JSON.stringify(other))

    // a class the file does not have: accepted, refused when the host loads it
    const wrong = await add({ uid: 'CLAP-00000000000000000000000000000000' })
    assert.ok(wrong.ok, JSON.stringify(wrong))
    const refused = await waitFor('refused (unknown CLAP uid)', (e) => e.state === 'refused')
    console.log('unknown uid', JSON.stringify(refused))
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)

    const r = await add()
    assert.ok(r.ok && r.result['accepted'] === true, JSON.stringify(r))
    const ready = await waitFor('ready', (e) => e.state === 'ready' && e.epoch > refused.epoch)
    console.log('ready', JSON.stringify(ready))
    assert.equal(ready.latency, 2 * 256 + 64, 'handoff 2 x 256 + the CLAP latency extension 64')

    assert.ok((await svc.request({ type: 'pluginSlotKill', track: 'a', slot: 0 })).ok)
    await waitFor('crashed', (e) => e.state === 'crashed' && e.epoch === ready.epoch)
    const restarted = await waitFor('restarted', (e) => e.state === 'restarted' && e.epoch === ready.epoch)
    assert.equal(restarted.forcedBypass, true)
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)
    await waitFor('removed', (e) => e.state === 'removed' && e.epoch === ready.epoch)
  } finally {
    await svc.stop()
  }
})

test('CLAP slot sandboxed (LPAC) from a staged copy of the .clap file; stage removed with the slot', { skip, timeout: 120000 }, async () => {
  const { fileSlotStager } = await import('../../src/main/audioPluginSlots')
  const { newScanContainerName, rememberContainer, sweepContainers } = await import('../../src/main/pluginScanner')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-clap-slot-'))
  const root = path.join(tmp, 'plugin-slots')
  fs.mkdirSync(root)
  const plugins = path.join(tmp, 'Common Files', 'CLAP')
  fs.mkdirSync(plugins, { recursive: true })
  const file = path.join(plugins, 'Mirage Stub.clap')
  fs.copyFileSync(clap, file)
  const stager = fileSlotStager(root, path.join(release, 'mm-plugin-host.exe'))
  const container = newScanContainerName()
  const scanRoot = path.join(tmp, 'plugin-scan')
  fs.mkdirSync(scanRoot)
  await rememberContainer(scanRoot, container)
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks', '--plugin-stage-root', root], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const { waitFor } = collect(svc)
  const st = fs.statSync(file)
  const add = (p: string) => svc.request({
    type: 'pluginSlotAdd', track: 'a', slot: 0, path: p, uid: GAIN, trusted: false, container, memoryLimitMb: 1024,
    protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
  } as never)
  const gone = async (dir: string, ms = 15000): Promise<boolean> => {
    const until = Date.now() + ms
    while (fs.existsSync(dir)) { if (Date.now() > until) return false; await new Promise((r) => setTimeout(r, 100)) }
    return true
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)

    const unstaged = await add(file)
    assert.ok(!unstaged.ok && /stage/.test(unstaged.error), JSON.stringify(unstaged))

    const s = await stager.stage(file)
    assert.ok(s.ok, JSON.stringify(s))
    if (!s.ok) return
    assert.ok(/^[0-9a-f]{16}$/.test(path.basename(s.dir)) && s.plugin.toLowerCase().endsWith('.clap'), JSON.stringify(s))
    const r = await add(s.plugin)
    assert.ok(r.ok, JSON.stringify(r))
    const ready = await waitFor('ready (sandboxed CLAP)', (e) => e.state === 'ready')
    assert.equal(ready.latency, 2 * 256 + 64)
    assert.ok((await svc.request({ type: 'pluginSlotRemove', track: 'a', slot: 0 })).ok)
    assert.ok(await gone(s.dir), 'stage removed by the service')
    assert.ok(fs.existsSync(file), 'the original plugin is untouched')
  } finally {
    await svc.stop()
    await sweepContainers({ launcher: { command: scannerExe, args: [] }, scannerExe, stagingRoot: scanRoot }).catch(() => undefined)
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
})
