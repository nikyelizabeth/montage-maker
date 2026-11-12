#!/usr/bin/env node
// HW-SCARLETT-1 smoke: probe binary emits JSON with shared/exclusive matrices.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const exe = path.join(root, 'native', 'audio-service', 'build', 'Release', 'mm-wasapi-format-probe.exe')
if (!fs.existsSync(exe)) {
  console.log('SKIP: mm-wasapi-format-probe not built')
  process.exit(0)
}
const r = spawnSync(exe, ['Focusrite'], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
assert.equal(r.status, 0, r.stderr || r.stdout)
const j = JSON.parse(r.stdout)
assert.equal(j.probe, 'wasapi-format')
assert.ok(Array.isArray(j.endpoints) && j.endpoints.length >= 1)
for (const e of j.endpoints) {
  assert.ok(e.mixFormat?.sampleRate)
  assert.ok(e.devicePeriod?.default100ns)
  assert.ok(e.isFormatSupported?.shared?.length >= 1)
  assert.ok(e.isFormatSupported?.exclusive?.length >= 1)
}
console.log(`ok endpoints=${j.endpoints.length}`)
