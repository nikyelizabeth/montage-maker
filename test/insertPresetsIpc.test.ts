// Built-in effect preset IPC: list/save/rename/delete round trip, locked profile refused, damaged store reported, bad import
// file refused with its message, export refused on a protected profile, and the preload bridge exposes exactly these calls.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { FACTORY_PRESETS, PRESET_NEWER_MESSAGE } from '../src/shared/audioInserts'
import { INSERT_PRESET_CHANNELS, exportFileName, registerInsertPresetIpc, type InsertPresetIpcDeps } from '../src/main/insertPresets'
import { insertPresetBridge } from '../src/preload/insertPresets'

type Fn = (e: unknown, ...a: unknown[]) => Promise<Record<string, unknown>>

function setup(over: Partial<InsertPresetIpcDeps> = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-insert-ipc-'))
  const handlers = new Map<string, Fn>()
  let n = 0
  const picks = { open: null as string | null, save: null as string | null, suggested: '' }
  const deps: InsertPresetIpcDeps = {
    enabled: () => true,
    decoy: () => false,
    dir: () => dir,
    crypto: { encrypted: () => false, key: () => null },
    newId: () => `u-${++n}`,
    pickImport: async () => picks.open,
    pickExport: async (_e, name) => {
      picks.suggested = name
      return picks.save
    },
    ...over
  }
  registerInsertPresetIpc((c, fn) => handlers.set(c, fn as Fn), deps)
  const call = (c: string, ...a: unknown[]) => handlers.get(c)!({}, ...a)
  return { dir, handlers, call, picks, done: () => rmSync(dir, { recursive: true, force: true }) }
}

const comp = { type: 'compressor', mix: 0.8, params: [-24, 4, 12, 150, 6, 2] }

test('registers exactly the insert preset channels', () => {
  const s = setup()
  assert.deepEqual([...s.handlers.keys()].sort(), [...INSERT_PRESET_CHANNELS].sort())
  s.done()
})

test('list / save / rename / delete round trip; factory presets read-only', async () => {
  const s = setup()
  let l = await s.call('insertPresets:list')
  assert.equal(l.ok, true)
  assert.equal(l.state, 'new')
  assert.equal((l.factory as unknown[]).length, FACTORY_PRESETS.length)
  assert.deepEqual(l.user, [])
  const saved = await s.call('insertPresets:save', 'Vocal squeeze', comp)
  assert.equal(saved.ok, true, JSON.stringify(saved))
  assert.equal((saved.preset as { id: string }).id, 'u-1')
  l = await s.call('insertPresets:list')
  assert.equal(l.state, 'ok')
  assert.deepEqual((l.user as { name: string }[]).map((p) => p.name), ['Vocal squeeze'])
  assert.equal((await s.call('insertPresets:rename', 'u-1', 'Vocal glue')).ok, true)
  l = await s.call('insertPresets:list')
  assert.deepEqual((l.user as { name: string }[]).map((p) => p.name), ['Vocal glue'])
  const f = await s.call('insertPresets:rename', FACTORY_PRESETS[0].id, 'Mine')
  assert.equal(f.ok, false)
  assert.match(String(f.reason), /Factory presets cannot be changed/)
  assert.equal((await s.call('insertPresets:delete', FACTORY_PRESETS[0].id)).ok, false)
  assert.equal((await s.call('insertPresets:delete', 'u-1')).ok, true)
  l = await s.call('insertPresets:list')
  assert.deepEqual(l.user, [])
  s.done()
})

test('payloads are validated: bad body, out-of-range value, bad name, bad id; never throws', async () => {
  const s = setup()
  for (const body of [null, 'x', [], { type: 'compressor', mix: 1 }, { type: 'compressor', mix: 1, params: ['a'] }, { type: 'compressor', mix: 1, params: new Array(100).fill(0) }]) {
    const r = await s.call('insertPresets:save', 'X', body)
    assert.equal(r.ok, false)
    assert.equal(typeof r.reason, 'string')
  }
  const range = await s.call('insertPresets:save', 'Out', { ...comp, params: [5, 4, 12, 150, 6, 2] })
  assert.equal(range.ok, false, 'out of range refused, not clamped')
  assert.equal((await s.call('insertPresets:save', '', comp)).ok, false)
  assert.equal((await s.call('insertPresets:save', 42, comp)).ok, false)
  assert.equal((await s.call('insertPresets:rename', { id: 1 }, 'X')).ok, false)
  assert.equal((await s.call('insertPresets:delete', 'x'.repeat(500))).ok, false)
  assert.equal(existsSync(path.join(s.dir, 'insertpresets.json')), false, 'nothing written for refused saves')
  s.done()
})

test('locked profile: list says locked, changes and import refused, nothing written', async () => {
  const s = setup({ crypto: { encrypted: () => true, key: () => null } })
  const l = await s.call('insertPresets:list')
  assert.equal(l.ok, true)
  assert.equal(l.state, 'locked')
  assert.deepEqual(l.user, [])
  const r = await s.call('insertPresets:save', 'X', comp)
  assert.equal(r.ok, false)
  assert.match(String(r.reason), /locked/)
  s.picks.open = path.join(s.dir, 'none.json')
  assert.match(String((await s.call('insertPresets:import')).reason), /locked/)
  assert.equal(existsSync(path.join(s.dir, 'insertpresets.enc')), false)
  s.done()
})

test('protected profile: presets stored sealed; export refused before any dialog', async () => {
  const key = randomBytes(32)
  const s = setup({ crypto: { encrypted: () => true, key: () => key } })
  assert.equal((await s.call('insertPresets:save', 'Sealed', comp)).ok, true)
  assert.equal(existsSync(path.join(s.dir, 'insertpresets.enc')), true)
  assert.equal(existsSync(path.join(s.dir, 'insertpresets.json')), false)
  assert.doesNotMatch(readFileSync(path.join(s.dir, 'insertpresets.enc')).toString('latin1'), /Sealed/)
  s.picks.save = path.join(s.dir, 'out.json')
  const r = await s.call('insertPresets:export', 'u-1')
  assert.equal(r.ok, false)
  assert.match(String(r.reason), /protected profile/)
  assert.equal(s.picks.suggested, '', 'no save dialog shown')
  assert.equal(existsSync(s.picks.save), false)
  s.done()
})

test('damaged store is reported as damaged and kept aside on the next save', async () => {
  const s = setup()
  writeFileSync(path.join(s.dir, 'insertpresets.json'), '{ not json')
  assert.equal((await s.call('insertPresets:list')).state, 'damaged')
  assert.equal((await s.call('insertPresets:save', 'Fresh', comp)).ok, true)
  assert.equal((await s.call('insertPresets:list')).state, 'ok')
  s.done()
})

test('import: bad file refused with its message; good file stored; cancel replies canceled', async () => {
  const s = setup()
  assert.deepEqual(await s.call('insertPresets:import'), { ok: false, reason: '', canceled: true })
  const bad = path.join(s.dir, 'bad.json')
  writeFileSync(bad, JSON.stringify({ format: 'montage-insert-preset', version: 99, type: 'compressor', mix: 1, params: [] }))
  s.picks.open = bad
  assert.deepEqual(await s.call('insertPresets:import'), { ok: false, reason: PRESET_NEWER_MESSAGE })
  writeFileSync(bad, 'x'.repeat(70 * 1024))
  assert.match(String((await s.call('insertPresets:import')).reason), /too large/)
  const good = path.join(s.dir, 'good.json')
  writeFileSync(good, JSON.stringify({ format: 'montage-insert-preset', version: 1, name: 'From file', type: 'highpass', mix: 1, params: [90, 24] }))
  s.picks.open = good
  const r = await s.call('insertPresets:import')
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.equal((r.preset as { name: string }).name, 'From file')
  assert.deepEqual(((await s.call('insertPresets:list')).user as { name: string }[]).map((p) => p.name), ['From file'])
  s.done()
})

test('export: user and factory presets written as a preset file; cancel writes nothing', async () => {
  const s = setup()
  await s.call('insertPresets:save', 'My: comp?', comp)
  assert.deepEqual(await s.call('insertPresets:export', 'u-1'), { ok: false, reason: '', canceled: true })
  assert.equal(s.picks.suggested, 'My_ comp_.json')
  s.picks.save = path.join(s.dir, 'out.json')
  assert.deepEqual(await s.call('insertPresets:export', 'u-1'), { ok: true })
  const o = JSON.parse(readFileSync(s.picks.save, 'utf8'))
  assert.equal(o.format, 'montage-insert-preset')
  assert.equal(o.name, 'My: comp?')
  assert.deepEqual(await s.call('insertPresets:export', FACTORY_PRESETS[1].id), { ok: true })
  assert.equal((await s.call('insertPresets:export', 'u-404')).ok, false)
  s.done()
})

test('decoy session: factory only, nothing read or written; disabled build refused', async () => {
  const s = setup({ decoy: () => true })
  writeFileSync(path.join(s.dir, 'insertpresets.json'), JSON.stringify({ format: 'montage-insert-presets', version: 1, presets: [{ id: 'u-9', name: 'Real', type: 'highpass', mix: 1, params: [90, 24] }] }))
  const l = await s.call('insertPresets:list')
  assert.deepEqual(l.user, [])
  assert.equal((await s.call('insertPresets:save', 'Decoy', comp)).ok, true)
  assert.match(readFileSync(path.join(s.dir, 'insertpresets.json'), 'utf8'), /"Real"/)
  assert.doesNotMatch(readFileSync(path.join(s.dir, 'insertpresets.json'), 'utf8'), /Decoy/)
  s.done()
  const off = setup({ enabled: () => false })
  const r = await off.call('insertPresets:list')
  assert.equal(r.ok, false)
  off.done()
})

test('exportFileName strips path and reserved characters', () => {
  assert.equal(exportFileName('a/b\\c'), 'a_b_c.json')
  assert.equal(exportFileName('...'), 'preset.json')
})

test('preload bridge exposes exactly the six calls, each on its own channel', async () => {
  const seen: unknown[][] = []
  const b = insertPresetBridge(async (c, ...a) => {
    seen.push([c, ...a])
    return { ok: true }
  })
  assert.deepEqual(Object.keys(b).sort(), ['exportFile', 'importFile', 'list', 'remove', 'rename', 'save'])
  await b.list()
  await b.save('N', { type: 'compressor', mix: 1, params: [] })
  await b.rename('u-1', 'M')
  await b.remove('u-1')
  await b.importFile()
  await b.exportFile('u-1')
  assert.deepEqual(seen.map((x) => x[0]).sort(), [...INSERT_PRESET_CHANNELS].sort())
  assert.deepEqual(seen[1], ['insertPresets:save', 'N', { type: 'compressor', mix: 1, params: [] }])
})
