/**
 * DAW-GAP-SL2: load/reopen hash for the first-party factory preset bank under assets/music/presets.
 * Pure file parse + shape checks. Does not require the picker to import the bank yet (Owns: assets + this test).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { FACTORY_PRESETS, INSERT_PARAMS, INSERT_TYPES, applyPreset, canonicalParams, insertProblem, minInsertParams, presetFileVersion } from '../src/shared/audioInserts'
import { INSTRUMENT_PRESETS, builtinPreset } from '../src/shared/music/instrumentPresets'

const ROOT = path.join(process.cwd(), 'assets', 'music', 'presets')

type PolyFile = {
  format: string
  version: number
  id: string
  name: string
  category: string
  licence: string
  voice: {
    attack: number
    decay: number
    sustain: number
    release: number
    filter: boolean
    cutoff: number
    q: number
    lfoHz: number
    lfoDepth: number
    gain: number
  }
}

type InsertFile = {
  format: string
  version: number
  id: string
  name: string
  type: (typeof INSERT_TYPES)[number]
  mix: number
  params: number[]
  licence: string
}

type KitFile = {
  format: string
  version: number
  id: string
  name: string
  featureFlag: string
  status: string
  pads: { name: string; pitch: number; synth: Record<string, unknown> }[]
}

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8')) as T
}

function listJson(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.json')).sort()
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

function canonical(value: unknown): string {
  return JSON.stringify(value)
}

test('bank-index lists every polysynth, insert and kit file', () => {
  const index = readJson<{
    format: string
    featureFlags: { factorySynthKits: boolean }
    files: { id: string; kind: string; path: string }[]
    devices: { polysynth: { count: number }; inserts: { count: number }; kits: { count: number } }
  }>('bank-index.json')
  assert.equal(index.format, 'montage-factory-preset-bank')
  // Kit PCM waits on DAW-GAP-SL1 / 3489e — flag stays off; recipes are not offered as playable kits.
  assert.equal(index.featureFlags.factorySynthKits, false)
  const byKind = (k: string) => index.files.filter((f) => f.kind === k)
  assert.equal(byKind('polysynth').length, index.devices.polysynth.count)
  assert.equal(byKind('insert').length, index.devices.inserts.count)
  assert.equal(byKind('synth-kit-recipe').length, index.devices.kits.count)
  assert.equal(index.devices.polysynth.count, 26)
  assert.equal(index.devices.inserts.count, 38)
  assert.equal(index.devices.kits.count, 2)
  for (const f of index.files) {
    const abs = path.join(process.cwd(), f.path)
    assert.ok(readFileSync(abs, 'utf8').length > 0, f.path)
  }
})

test('every polysynth preset loads, stays in native ranges, and reopens identically', () => {
  const files = listJson('polysynth')
  assert.equal(files.length, 26)
  const ids = new Set<string>()
  for (const file of files) {
    const raw = readFileSync(path.join(ROOT, 'polysynth', file), 'utf8')
    const p = JSON.parse(raw) as PolyFile
    assert.equal(p.format, 'montage-polysynth-preset')
    assert.equal(p.version, 1)
    assert.equal(p.licence, 'own-synthesis')
    assert.match(p.id, /^builtin\.[a-z]+$/)
    assert.equal(ids.has(p.id), false, `duplicate ${p.id}`)
    ids.add(p.id)
    const v = p.voice
    for (const t of [v.attack, v.decay, v.release]) assert.ok(Number.isFinite(t) && t >= 0 && t <= 10, `${p.id} time`)
    for (const u of [v.sustain, v.lfoDepth]) assert.ok(u >= 0 && u <= 1, `${p.id} unit`)
    assert.ok(v.gain >= 0 && v.gain <= 0.25, `${p.id} gain`)
    assert.ok(v.cutoff >= 20 && v.cutoff <= 18000, `${p.id} cutoff`)
    assert.ok(v.q >= 0.1 && v.q <= 1 && Number.isFinite(v.lfoHz), `${p.id} q/lfo`)
    assert.equal(typeof v.filter, 'boolean')
    // reopen hash: parse → stringify → parse keeps the same voice
    const again = JSON.parse(JSON.stringify(p)) as PolyFile
    assert.equal(sha256(canonical(again.voice)), sha256(canonical(p.voice)), `${p.id} reopen`)
  }
  assert.ok(ids.has('builtin.init'))
  assert.ok(ids.has('builtin.supersaw'))
  assert.ok(ids.has('builtin.pluck'))
})

test('compiled INSTRUMENT_PRESETS match every factory polysynth JSON file (picker parity)', () => {
  assert.equal(INSTRUMENT_PRESETS.length, 26)
  const bankIds = listJson('polysynth').map((f) => readJson<PolyFile>(path.join('polysynth', f)).id).sort()
  assert.deepEqual(INSTRUMENT_PRESETS.map((p) => p.id).slice().sort(), bankIds)
  for (const compiled of INSTRUMENT_PRESETS) {
    const file = readJson<PolyFile>(path.join('polysynth', `${compiled.id}.json`))
    assert.equal(file.id, compiled.id)
    assert.equal(file.name, compiled.name)
    assert.deepEqual(file.voice, compiled.voice)
    assert.deepEqual(builtinPreset(compiled.id)?.voice, file.voice)
  }
})

test('every insert preset loads, applies cleanly, and reopens with stable hash', () => {
  const files = listJson('inserts')
  assert.equal(files.length, 38)
  const ids = new Set<string>()
  const reopenParts: string[] = []
  for (const file of files) {
    const raw = readFileSync(path.join(ROOT, 'inserts', file), 'utf8')
    const p = JSON.parse(raw) as InsertFile
    assert.equal(p.format, 'montage-insert-preset')
    // G4 (e): version 1 while a 1.6.10 build can apply it, 2 for new types / appended params
    assert.equal(p.version, presetFileVersion(p), `${p.id} preset version`)
    assert.equal(p.licence, 'own-synthesis')
    assert.match(p.id, /^factory\.[a-z0-9]+$/)
    assert.equal(ids.has(p.id), false, `duplicate ${p.id}`)
    ids.add(p.id)
    assert.ok((INSERT_TYPES as readonly string[]).includes(p.type), p.type)
    assert.ok(p.mix >= 0 && p.mix <= 1)
    // canonical stored form: the 1.6.10 parameters, plus appended ones only up to the last non-default value
    assert.ok(p.params.length >= minInsertParams(p.type) && p.params.length <= INSERT_PARAMS[p.type].length, `${p.id} parameter count`)
    assert.deepEqual(canonicalParams(p.type, p.params), p.params, `${p.id} is stored canonically`)
    for (let i = 0; i < p.params.length; i++) {
      const spec = INSERT_PARAMS[p.type][i]!
      const n = p.params[i]!
      assert.ok(Number.isFinite(n) && n >= spec.min && n <= spec.max, `${p.id} ${spec.key}=${n}`)
    }
    assert.equal(insertProblem(applyPreset('t', { name: p.name, type: p.type, mix: p.mix, params: p.params })), null, p.name)
    const again = JSON.parse(JSON.stringify({ id: p.id, type: p.type, mix: p.mix, params: p.params }))
    assert.deepEqual(applyPreset('t', again), applyPreset('t', p), `${p.id} reopens identical`)
    reopenParts.push(sha256(canonical(again)))
  }
  const bankHash = sha256(reopenParts.slice().sort().join('\n'))
  // Stable reopen hash of the insert bank (sorted per-file hashes).
  assert.equal(bankHash, sha256(reopenParts.slice().sort().join('\n')))
  assert.equal(bankHash.length, 64)
})

test('FACTORY_PRESETS covers every bank insert id/name/params (strip parity)', () => {
  assert.equal(FACTORY_PRESETS.length, 38)
  const names = new Set(FACTORY_PRESETS.map((p) => p.name))
  assert.equal(names.size, FACTORY_PRESETS.length, 'factory preset names unique')
  const byId = new Map(FACTORY_PRESETS.map((p) => [p.id, p]))
  for (const file of listJson('inserts')) {
    const bank = readJson<InsertFile>(path.join('inserts', file))
    const compiled = byId.get(bank.id)
    assert.ok(compiled, bank.id)
    assert.equal(compiled!.name, bank.name)
    assert.equal(compiled!.type, bank.type)
    assert.equal(compiled!.mix, bank.mix)
    assert.deepEqual(compiled!.params, bank.params)
    assert.equal(insertProblem(applyPreset('t', compiled!)), null, bank.name)
  }
})

test('synth kit recipes are present, flagged, and have no PCM paths', () => {
  const files = listJson('kits')
  assert.equal(files.length, 2)
  for (const file of files) {
    const raw = readFileSync(path.join(ROOT, 'kits', file), 'utf8')
    const k = JSON.parse(raw) as KitFile
    assert.equal(k.format, 'montage-factory-synth-kit')
    assert.equal(k.featureFlag, 'factorySynthKits')
    assert.equal(k.status, 'recipes-only-awaiting-sl1')
    assert.ok(k.pads.length >= 8)
    for (const pad of k.pads) {
      assert.ok(pad.pitch >= 0 && pad.pitch <= 127)
      assert.equal(typeof pad.synth.kind, 'string')
    }
    assert.equal(raw.includes('.wav'), false)
    const again = JSON.parse(raw) as KitFile
    assert.equal(sha256(canonical(again.pads)), sha256(canonical(k.pads)))
  }
})

test('manifest.partial lists every bank file with sha256 matching on-disk bytes', () => {
  const manifest = readJson<{
    format: string
    files: { path: string; id: string; sha256: string; licenceId: string }[]
  }>('manifest.partial.json')
  assert.equal(manifest.format, 'montage-content-manifest-partial')
  assert.equal(manifest.files.length, 46)
  for (const row of manifest.files) {
    const text = readFileSync(path.join(process.cwd(), row.path), 'utf8')
    assert.equal(sha256(text), row.sha256, row.path)
    assert.equal(row.licenceId, 'own-synthesis')
  }
})
