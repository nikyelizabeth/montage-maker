// FX-W1: effect stack / transition set / look presets — validation, conflict preview, plain + sealed roundtrip.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  FX_PRESET_NEWER_MESSAGE,
  addFxPreset,
  deleteFxPreset,
  emptyFxPresetStore,
  fxPresetFileText,
  parseFxPreset,
  parseFxPresetFile,
  parseFxPresetStore,
  previewFxPresetImport,
  renameFxPreset,
  type FxEffectStackPreset,
  type FxLookPreset,
  type FxTransitionSetPreset
} from '../src/shared/montage/fxPresets'
import { convertFxPresets, exportFxPresetFile, importFxPresetFile, loadFxPresets, saveFxPresets } from '../src/main/fxPresets'
import { identityGrade } from '../src/shared/colour/gradeSpec'
import { FX_PRESET_CAPS } from '../src/shared/montage/fxPresets'

const plain = { encrypted: () => false, key: () => null }

const stack = (id = 'fx1'): FxEffectStackPreset => ({
  id,
  name: 'Warm stack',
  kind: 'effectStack',
  version: 1,
  steps: [
    { name: 'warm', strength: 0.8 },
    { name: 'vignette', strength: 0.4 }
  ],
  note: 'keep-me'
})

const transitions = (id = 'tx1'): FxTransitionSetPreset => ({
  id,
  name: 'Soft dissolves',
  kind: 'transitionSet',
  version: 1,
  options: [
    { kind: 'dissolve', duration: 0.5 },
    { kind: 'fade', duration: 0.35, color: '#000000' }
  ]
})

const look = (id = 'lk1'): FxLookPreset => ({
  id,
  name: 'Grade only',
  kind: 'look',
  version: 1,
  parts: { correction: true, curves: false, wheels: false, lut: false, effects: false },
  grade: { ...identityGrade(), adjustments: { ...identityGrade().adjustments, exposure: 0.2 } }
})

test('schema: add/rename/delete; unknown fields preserved; bad bodies refused atomically', () => {
  const a = addFxPreset(emptyFxPresetStore(), stack())
  assert.ok(a.ok)
  assert.equal(a.store.presets[0]!.note, 'keep-me')
  assert.ok(!addFxPreset(a.store, stack()).ok, 'duplicate id refused')
  assert.ok(!addFxPreset(a.store, stack('fx2')).ok, 'duplicate name+kind refused')
  assert.ok(!addFxPreset(a.store, { ...stack('fx2'), name: '', steps: [{ name: 'warm' }] }).ok)
  assert.ok(!parseFxPreset({ ...stack('bad'), steps: [{ name: 'warm', strength: 2 }] }))
  assert.ok(!parseFxPreset({ ...stack('bad'), steps: [{ name: 'notAFilter' }] }))
  assert.ok(!parseFxPreset({ id: 't', name: 'Text', kind: 'textStyle', version: 1, style: {} }))
  assert.ok(!parseFxPresetStore({ format: 'montage-fx-presets', version: 1, presets: [{ ...stack(), steps: [{ name: 'warm', strength: 9 }] }] }))
  const r = renameFxPreset(a.store, 'fx1', 'Warmer')
  assert.ok(r.ok && r.store.presets[0]!.name === 'Warmer')
  const d = deleteFxPreset(r.store, 'fx1')
  assert.ok(d.ok && d.store.presets.length === 0)
})

test('conflict preview on import; replace keeps id', () => {
  const base = addFxPreset(emptyFxPresetStore(), stack())
  assert.ok(base.ok)
  const incoming = { ...stack('other'), name: 'Warm stack' }
  const conflicts = previewFxPresetImport(base.store, incoming)
  assert.equal(conflicts.length, 1)
  assert.equal(conflicts[0]!.field, 'name')
  const replaced = addFxPreset(base.store, { ...incoming, id: 'fx1', note: 'replaced' }, { replaceId: 'fx1' })
  assert.ok(replaced.ok)
  assert.equal(replaced.store.presets[0]!.note, 'replaced')
  assert.equal(replaced.store.presets.length, 1)
})

test('transition set + look parse; path / cube / executable-ish data refused', () => {
  assert.ok(parseFxPreset(transitions()))
  assert.ok(parseFxPreset(look()))
  assert.equal(parseFxPreset({ ...stack('p'), steps: [{ name: 'warm' }], path: 'C:\\Users\\x\\secret.mp4' }), null)
  assert.equal(parseFxPreset({ ...look('p'), effects: 'LUT_3D_SIZE 2\n0 0 0' }), null)
  assert.equal(parseFxPreset({ ...transitions('p'), options: [{ kind: 'dissolve', duration: 99 }] }), null)
})

test('save -> reload roundtrip (plain); damaged store kept aside', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-fx-presets-'))
  try {
    let store = emptyFxPresetStore()
    for (const p of [stack(), transitions(), look()]) {
      const r = addFxPreset(store, p)
      assert.ok(r.ok)
      store = r.store
    }
    assert.equal((await loadFxPresets(root, plain)).state, 'new')
    await saveFxPresets(root, plain, store)
    const back = await loadFxPresets(root, plain)
    assert.equal(back.state, 'ok')
    assert.deepEqual(back.store.presets.map((p) => p.id), ['fx1', 'tx1', 'lk1'])
    assert.equal((back.store.presets[0] as FxEffectStackPreset).note, 'keep-me')
    writeFileSync(path.join(root, 'fxpresets.json'), '{ damaged')
    assert.equal((await loadFxPresets(root, plain)).state, 'damaged')
    await saveFxPresets(root, plain, store, 4321)
    assert.equal(readFileSync(path.join(root, 'fxpresets.damaged-4321.json'), 'utf8'), '{ damaged')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('protected profile: sealed store, no plaintext marker; export refused; locked refused; convert seals plaintext', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-fx-presets-enc-'))
  try {
    const a = addFxPreset(emptyFxPresetStore(), stack('sec'))
    assert.ok(a.ok)
    writeFileSync(path.join(root, 'fxpresets.json'), JSON.stringify(a.store))
    const k = randomBytes(32)
    let unlocked = true
    const enc = { encrypted: () => true, key: () => (unlocked ? k : null) }
    await saveFxPresets(root, enc, a.store, 99)
    assert.deepEqual(readdirSync(root).sort(), ['fxpresets.damaged-99.json.enc', 'fxpresets.enc'])
    for (const f of readdirSync(root)) {
      assert.ok(!readFileSync(path.join(root, f)).includes(Buffer.from('Warm stack')), f)
    }
    const back = await loadFxPresets(root, enc)
    assert.equal(back.state, 'ok')
    assert.equal(back.store.presets[0]!.name, 'Warm stack')
    const out = path.join(root, 'export.json')
    await assert.rejects(exportFxPresetFile(out, enc, a.store.presets[0]!), /protected profile/)
    assert.equal(readdirSync(root).includes('export.json'), false)
    unlocked = false
    assert.equal((await loadFxPresets(root, enc)).state, 'locked')
    await assert.rejects(saveFxPresets(root, enc, a.store))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('convertFxPresets seals leftover plaintext on encryptAll path', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-fx-presets-convert-'))
  try {
    const a = addFxPreset(emptyFxPresetStore(), stack('c1'))
    assert.ok(a.ok)
    writeFileSync(path.join(root, 'fxpresets.json'), JSON.stringify(a.store))
    const k = randomBytes(32)
    await convertFxPresets(root, k, true)
    assert.ok(readdirSync(root).includes('fxpresets.enc'))
    assert.ok(!readdirSync(root).includes('fxpresets.json'))
    assert.ok(!readFileSync(path.join(root, 'fxpresets.enc')).includes(Buffer.from('Warm stack')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('preset file: export -> import identical params; newer version / oversized / bad JSON refused', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-fx-preset-file-'))
  try {
    const text = fxPresetFileText(stack('gone'))
    const parsed = parseFxPresetFile(text, Buffer.byteLength(text), () => 'imported-1')
    assert.ok(parsed.ok)
    assert.equal(parsed.preset.id, 'imported-1')
    assert.deepEqual((parsed.preset as FxEffectStackPreset).steps, stack().steps)
    assert.equal((parsed.preset as FxEffectStackPreset).note, 'keep-me')
    const file = path.join(root, 'warm.json')
    writeFileSync(file, text)
    const imported = await importFxPresetFile(file, () => 'imported-2')
    assert.ok(imported.ok)
    assert.equal(imported.preset.kind, 'effectStack')
    assert.equal(parseFxPresetFile(JSON.stringify({ format: 'montage-fx-preset', version: 99, preset: stack() })).ok, false)
    assert.match(
      (parseFxPresetFile(JSON.stringify({ format: 'montage-fx-preset', version: 99, preset: stack() })) as { reason: string }).reason,
      new RegExp(FX_PRESET_NEWER_MESSAGE.slice(0, 20))
    )
    assert.equal(parseFxPresetFile('not-json').ok, false)
    assert.equal(parseFxPresetFile(text, FX_PRESET_CAPS.fileBytes + 1).ok, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
