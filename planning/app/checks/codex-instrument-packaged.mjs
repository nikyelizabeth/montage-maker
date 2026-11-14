// check: oneoff owner=codex-instrument-packaged retire-after=never
// Package locally with development identity, no publication; exercise the shipped service without test hooks.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
await import('../../../test/ts-hooks.mjs')
const { AudioService, nativeServiceOptions, serviceBinaryPath } = await import('../../../src/main/audioService.ts')
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-f1-packaged-'))
const env = { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' }
for (const key of Object.keys(env)) if (key.startsWith('CSC_') && key !== 'CSC_IDENTITY_AUTO_DISCOVERY' || ['GH_TOKEN', 'WIN_CSC_LINK', 'WIN_CSC_KEY_PASSWORD'].includes(key)) delete env[key]
const packaged = spawnSync(process.execPath, ['node_modules/electron-builder/cli.js', '--win', '--dir', '--publish', 'never', '-c.appId=com.montagemaker.app.dev', '-c.productName=Montage Maker Dev', `-c.directories.output=${root}`, '-c.win.signAndEditExecutable=false', '-c.npmRebuild=false'], { env, stdio: 'inherit', windowsHide: true })
assert.equal(packaged.status, 0)
const binary = serviceBinaryPath(path.join(root, 'win-unpacked', 'resources'))
assert.ok(fs.existsSync(binary))
const opts = nativeServiceOptions([binary], fs.existsSync)
const svc = new AudioService({ ...opts, args: [...opts.args, '--instruments'], startTimeoutMs: 15000 })
async function request(r) { const v = await svc.request(r); assert.equal(v.ok, true, JSON.stringify(v)); return v.result }
try {
  assert.equal(await svc.ensureStarted(), true)
  assert.equal((await svc.request({ type: 'midiTestRead' })).ok, false)
  assert.equal((await svc.request({ type: 'captureRead' })).ok, false)
  assert.ok(!JSON.stringify(await request({ type: 'midiDevices' })).includes('mm-test-midi'))
  await request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 512 })
  await request({ type: 'setGraph', graph: { tracks: [{ id: 'inst1', clips: [] }] } })
  await request({ type: 'instrumentPrepare', tracks: [{ id: 'inst1', track: 1 }] })
  await request({ type: 'instrumentActivate' })
  await request({ type: 'instrumentRetire' })
  await request({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: 48000, format: 'wav', bitDepth: 24, dither: 'none', seed: 1, instruments: { tracks: [{ id: 'inst1', track: 1 }], score: [{ sample: 0, track: 1, eventId: 0, kind: 'noteOn', channel: 0, number: 60, value: 100 }, { sample: 24000, track: 1, eventId: 1, kind: 'noteOff', channel: 0, number: 60, value: 0 }] } })
  let frames = 0, peak = 0, done = false
  while (!done) {
    const r = await request({ type: 'renderPull', frames: 4096 })
    const bytes = Buffer.from(r.data, 'base64')
    for (let i = 0; i + 2 < bytes.length; i += 3) peak = Math.max(peak, Math.abs(bytes.readIntLE(i, 3)))
    frames += r.frames; done = r.done
  }
  assert.equal(frames, 48000); assert.ok(peak > 1000)
  console.log('PASS packaged service --instruments without --test-hooks: prepare/activate/retire, audible offline render, test observers and virtual devices disabled', JSON.stringify({ binary, frames, peak }))
} finally { await svc.stop() }
