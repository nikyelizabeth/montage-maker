// PROTO-live-frame-sharing-spout: builds the clean-room Spout2-protocol prototype and measures it. Not shipped.
// Run: node --import ./test/ts-hooks.mjs --test planning/app/checks/spout-proto/spout-bench.test.mjs
// Writes planning/reports/spout-proto-results.json. Windows + D3D11 + CMake/MSVC only.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const build = path.join(os.tmpdir(), 'mm-spout-proto-build')
const exe = path.join(build, 'Release', 'mm-spout-proto.exe')
const SECONDS = 6

const cmake = (args) => {
  const r = spawnSync('cmake', args, { encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 })
  if (r.status !== 0) console.log(r.stdout, r.stderr)
  return r.status
}
const runOnce = (args, timeoutMs = 60_000) =>
  new Promise((resolve) => {
    const p = spawn(exe, args, { windowsHide: true })
    let out = ''
    let err = ''
    const t = setTimeout(() => p.kill(), timeoutMs)
    p.stdout.on('data', (d) => (out += d))
    p.stderr.on('data', (d) => (err += d))
    p.on('close', (code) => {
      clearTimeout(t)
      const line = out.trim().split(/\r?\n/).pop() ?? ''
      try {
        resolve({ code, ...JSON.parse(line) })
      } catch {
        resolve({ code, error: `unparsable: ${out} ${err}` })
      }
    })
  })

test('Spout2-protocol sender/receiver: latency, GPU cost, NT-handle bridge, CPU readback', { skip: process.platform !== 'win32', timeout: 600_000 }, async () => {
  mkdirSync(build, { recursive: true })
  assert.equal(cmake(['-S', here, '-B', build]), 0, 'cmake configure')
  assert.equal(cmake(['--build', build, '--config', 'Release']), 0, 'cmake build')

  const results = { date: new Date().toISOString(), host: { cpus: os.cpus()[0]?.model, cores: os.cpus().length, memGB: Math.round(os.totalmem() / 2 ** 30) }, before: await runOnce(['list']), runs: [] }
  const cases = [
    [1920, 1080, 60, false],
    [1920, 1080, 60, true],
    [3840, 2160, 60, false],
    [3840, 2160, 60, true],
  ]
  for (const [w, h, fps, bridge] of cases) {
    const name = `MontageMirageProto-${w}x${h}${bridge ? '-bridge' : ''}`
    const recv = runOnce(['recv', name, String(SECONDS - 1)])
    const send = runOnce(['send', name, String(w), String(h), String(fps), String(SECONDS), ...(bridge ? ['bridge'] : [])])
    const [s, r] = await Promise.all([send, recv])
    console.log(JSON.stringify(s))
    console.log(JSON.stringify(r))
    results.runs.push({ case: { w, h, fps, bridge }, send: s, recv: r })
    assert.ok(!s.error, `send ${name}: ${s.error}`)
    assert.ok(!r.error, `recv ${name}: ${r.error}`)
    assert.equal(r.badStamp, 0, 'every received frame carries an intact stamp')
    assert.ok(r.received > (SECONDS - 2) * fps * 0.9, `received ${r.received} frames`)
  }
  results.after = await runOnce(['list'])
  results.readback = [await runOnce(['readback', '1920', '1080', '240']), await runOnce(['readback', '3840', '2160', '240'])]
  console.log(JSON.stringify(results.readback))
  assert.deepEqual(results.after.senders, results.before.senders, 'prototype senders unregister on exit')
  writeFileSync(path.join(here, '..', '..', '..', 'reports', 'spout-proto-results.json'), JSON.stringify(results, null, 2) + '\n')
})
