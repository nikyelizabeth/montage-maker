// User presets of the built-in effects (3589g cp3): save -> reload -> apply identical, rename/delete, factory read-only,
// single-file import/export refused with a message when bad (never clamped), protected profiles sealed in the profile store.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  FACTORY_PRESETS,
  PRESET_NEWER_MESSAGE,
  addUserPreset,
  applyPreset,
  deleteUserPreset,
  emptyInsertPresetStore,
  newInsert,
  parseInsertPresetStore,
  parsePresetFile,
  presetFileText,
  renameUserPreset
} from '../src/shared/audioInserts'
import { exportInsertPresetFile, importInsertPresetFile, loadInsertPresets, saveInsertPresets } from '../src/main/insertPresets'

const plain = { encrypted: () => false, key: () => null }

function edited() {
  const ins = newInsert('fx1', 'compressor')
  return { ...ins, mix: 0.8, params: [-24, 4, 12, 150, 6, 2, 0, 120, 1] }
}

test('store edits: add, rename, delete; factory presets read-only; bad names and ids refused', () => {
  const a = addUserPreset(emptyInsertPresetStore(), 'u1', '  Vocal squeeze ', edited())
  assert.ok(a.ok)
  assert.equal(a.store.presets[0].name, 'Vocal squeeze')
  assert.ok(!addUserPreset(a.store, 'u1', 'Again', edited()).ok, 'duplicate id refused')
  assert.ok(!addUserPreset(a.store, 'factory.mine', 'X', edited()).ok, 'factory id refused')
  assert.ok(!addUserPreset(a.store, 'u2', '', edited()).ok, 'empty name refused')
  assert.ok(!addUserPreset(a.store, 'u2', 'x'.repeat(81), edited()).ok, 'long name refused')
  assert.ok(!addUserPreset(a.store, 'u2', 'Out', { ...edited(), params: [5, 4, 12, 150, 6, 2] }).ok, 'out-of-range threshold refused, not clamped')
  const r = renameUserPreset(a.store, 'u1', 'Vocal glue')
  assert.ok(r.ok && r.store.presets[0].name === 'Vocal glue')
  assert.deepEqual(renameUserPreset(a.store, FACTORY_PRESETS[0].id!, 'x'), { ok: false, reason: 'Factory presets cannot be changed.' })
  assert.deepEqual(deleteUserPreset(a.store, FACTORY_PRESETS[0].id!), { ok: false, reason: 'Factory presets cannot be deleted.' })
  const d = deleteUserPreset(a.store, 'u1')
  assert.ok(d.ok && d.store.presets.length === 0)
  assert.equal(parseInsertPresetStore({ format: 'montage-insert-presets', version: 1, presets: [{ id: 'factory.x', name: 'n', type: 'eq', mix: 1, params: [] }] }), null)
  assert.equal(parseInsertPresetStore({ format: 'montage-insert-presets', version: 2, presets: [] }), null)
})

test('save -> reload -> apply gives the identical insert (plain profile); a damaged store is kept aside', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-insert-presets-'))
  try {
    const src = edited()
    const a = addUserPreset(emptyInsertPresetStore(), 'u1', 'Vocal squeeze', src)
    assert.ok(a.ok)
    assert.equal((await loadInsertPresets(root, plain)).state, 'new')
    await saveInsertPresets(root, plain, a.store)
    const back = await loadInsertPresets(root, plain)
    assert.equal(back.state, 'ok')
    assert.deepEqual(back.store, a.store)
    const applied = applyPreset('fx9', back.store.presets[0])
    assert.deepEqual({ type: applied.type, mix: applied.mix, params: applied.params }, { type: src.type, mix: src.mix, params: src.params })
    writeFileSync(path.join(root, 'insertpresets.json'), '{ damaged')
    assert.equal((await loadInsertPresets(root, plain)).state, 'damaged')
    await saveInsertPresets(root, plain, a.store, 4321)
    assert.equal(readFileSync(path.join(root, 'insertpresets.damaged-4321.json'), 'utf8'), '{ damaged')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('protected profile: the store is sealed in the profile folder, no plaintext anywhere; export refused; locked refused', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-insert-presets-enc-'))
  try {
    const a = addUserPreset(emptyInsertPresetStore(), 'u1', 'Secret-vocal-7731', edited())
    assert.ok(a.ok)
    // a plaintext leftover from before protection is sealed aside, never left readable
    writeFileSync(path.join(root, 'insertpresets.json'), JSON.stringify(a.store))
    const k = randomBytes(32)
    let unlocked = true
    const enc = { encrypted: () => true, key: () => (unlocked ? k : null) }
    await saveInsertPresets(root, enc, a.store, 99)
    assert.deepEqual(readdirSync(root).sort(), ['insertpresets.damaged-99.json.enc', 'insertpresets.enc'])
    for (const f of readdirSync(root)) assert.ok(!readFileSync(path.join(root, f)).includes(Buffer.from('Secret-vocal-7731')), f)
    const back = await loadInsertPresets(root, enc)
    assert.equal(back.state, 'ok')
    assert.deepEqual(back.store, a.store)
    const out = path.join(root, 'export.json')
    await assert.rejects(exportInsertPresetFile(out, enc, a.store.presets[0]), /protected profile/)
    assert.equal(readdirSync(root).includes('export.json'), false)
    unlocked = false
    assert.equal((await loadInsertPresets(root, enc)).state, 'locked')
    await assert.rejects(saveInsertPresets(root, enc, a.store))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('preset file: export -> import identical; v1 for 1.6.10 settings, v2 for newer ones; bad files refused with a message', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'mm-insert-preset-file-'))
  try {
    const src = edited()
    const file = path.join(root, 'squeeze.json')
    await exportInsertPresetFile(file, plain, { name: 'Squeeze', type: src.type, mix: src.mix, params: src.params })
    const text = readFileSync(file, 'utf8')
    assert.equal(JSON.parse(text).version, 2, 'appended compressor params need version 2')
    const imp = await importInsertPresetFile(file)
    assert.ok(imp.ok)
    assert.deepEqual(imp.preset, { name: 'Squeeze', type: 'compressor', mix: 0.8, params: src.params })
    assert.equal(JSON.parse(presetFileText({ name: 'Old', type: 'reverb', mix: 0.2, params: [0.3, 0.5, 1] })).version, 1)

    const refuse = (body: unknown, re: RegExp): void => {
      const r = parsePresetFile(typeof body === 'string' ? body : JSON.stringify(body))
      assert.ok(!r.ok, JSON.stringify(body).slice(0, 80))
      assert.match(r.reason, re)
    }
    const ok = { format: 'montage-insert-preset', version: 1, name: 'n', type: 'reverb', mix: 0.2, params: [0.3, 0.5, 1] }
    assert.ok(parsePresetFile(JSON.stringify(ok)).ok)
    refuse('{ nope', /not a Montage Mirage effect preset/)
    refuse({ ...ok, format: 'other' }, /not a Montage Mirage effect preset/)
    refuse({ ...ok, version: 3 }, new RegExp(PRESET_NEWER_MESSAGE.slice(0, 30)))
    refuse({ ...ok, type: 'warpDrive' }, /newer version/)
    refuse({ ...ok, params: [0.3, 0.5, 1, 0, 0, 0, 0, 0, 0.5] }, /newer version/)
    refuse({ ...ok, params: [1.5, 0.5, 1] }, /size out of range/)
    refuse({ ...ok, mix: 2 }, /dry\/wet out of range/)
    refuse({ ...ok, params: [0.3, 'x', 1] }, /out of range/)
    refuse({ ...ok, name: '' }, /name/)
    const big = path.join(root, 'big.json')
    writeFileSync(big, JSON.stringify({ ...ok, pad: 'x'.repeat(70 * 1024) }))
    const r = await importInsertPresetFile(big)
    assert.ok(!r.ok && /too large/.test(r.reason))
    assert.ok(!(await importInsertPresetFile(path.join(root, 'missing.json'))).ok)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
