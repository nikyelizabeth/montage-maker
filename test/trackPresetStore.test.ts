// R12b track preset store + IPC: encrypted at rest (no plaintext with a profile key), locked refused, damaged kept aside,
// symlink / non-regular store refused, no silent overwrite, protected-project plugin state refused without profile encryption.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { convertTrackPresets, registerTrackPresetIpc, TRACK_PRESET_CHANNELS, type TrackPresetIpcDeps } from '../src/main/trackPresetStore'
import { makeBlob, newSlot, withState } from '../src/shared/plugins/pluginState'
import type { TrackPreset } from '../src/shared/music/trackPresets'

type Fn = (e: unknown, ...a: unknown[]) => Promise<Record<string, unknown>>
const key = randomBytes(32)

function setup(over: Partial<TrackPresetIpcDeps> = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-trackpreset-'))
  const handlers = new Map<string, Fn>()
  registerTrackPresetIpc((c, fn) => handlers.set(c, fn as Fn), { enabled: () => true, decoy: () => false, dir: () => dir, crypto: { encrypted: () => false, key: () => null }, ...over })
  return { dir, handlers, call: (c: string, ...a: unknown[]) => handlers.get(c)!({}, ...a), done: () => rmSync(dir, { recursive: true, force: true }) }
}
const preset = (id: string, name: string, withPlugin = false): TrackPreset => ({
  id, name, kind: 'strip', trackType: 'audio', savedAt: '2026-11-14T00:00:00Z',
  body: {
    gainDb: -3, pan: 0,
    ...(withPlugin ? { pluginSlots: [withState(newSlot('p1', { uid: 'u', name: 'N', vendor: 'V', version: '1', format: 'VST3', category: 'effect', layouts: [] }), makeBlob(new Uint8Array([9, 9, 9]), '1'))] } : {})
  }
})

test('registers exactly the three channels', () => {
  const s = setup()
  assert.deepEqual([...s.handlers.keys()].sort(), [...TRACK_PRESET_CHANNELS].sort())
  s.done()
})

test('save / list / delete round trip; same name is refused until overwrite is true', async () => {
  const s = setup()
  assert.equal((await s.call('trackPresets:save', preset('a', 'Vox'), false, false)).ok, true)
  const dup = await s.call('trackPresets:save', preset('b', 'vox'), false, false)
  assert.deepEqual([dup.ok, dup.exists], [false, true])
  assert.equal((await s.call('trackPresets:save', preset('b', 'vox'), true, false)).ok, true)
  const l = await s.call('trackPresets:list')
  assert.deepEqual((l.presets as TrackPreset[]).map((p) => p.id), ['b'])
  assert.equal((await s.call('trackPresets:delete', 'nope')).ok, false)
  assert.equal((await s.call('trackPresets:delete', 'b')).ok, true)
  assert.equal(((await s.call('trackPresets:list')).presets as unknown[]).length, 0)
  s.done()
})

test('encrypted profile: sealed on disk, no plaintext of the plugin state, locked is refused', async () => {
  let k: Buffer | null = key
  const s = setup({ crypto: { encrypted: () => true, key: () => k } })
  assert.equal((await s.call('trackPresets:save', preset('a', 'Vox', true), false, true)).ok, true)
  assert.deepEqual(readdirSync(s.dir), ['trackpresets.enc'])
  assert.equal(readFileSync(path.join(s.dir, 'trackpresets.enc')).includes('Vox'), false)
  assert.equal(((await s.call('trackPresets:list')).presets as unknown[]).length, 1)
  k = null
  assert.equal((await s.call('trackPresets:list')).state, 'locked')
  assert.equal((await s.call('trackPresets:save', preset('c', 'Other'), false, false)).ok, false)
  assert.deepEqual(readdirSync(s.dir), ['trackpresets.enc'])
  s.done()
})

test('encryption on/off keeps every preset; no plaintext left while encrypted; other-format store recovered on load', async () => {
  let encrypted = false
  const s = setup({ crypto: { encrypted: () => encrypted, key: () => key } })
  const ids = async (): Promise<string[]> => ((await s.call('trackPresets:list')).presets as TrackPreset[]).map((p) => p.id).sort()
  assert.equal((await s.call('trackPresets:save', preset('a', 'Vox'), false, false)).ok, true)
  await convertTrackPresets(s.dir, key, true)
  encrypted = true
  assert.deepEqual(readdirSync(s.dir), ['trackpresets.enc'])
  assert.equal(readFileSync(path.join(s.dir, 'trackpresets.enc')).includes('Vox'), false)
  assert.deepEqual(await ids(), ['a'])
  await convertTrackPresets(s.dir, key, false)
  encrypted = false
  assert.deepEqual(readdirSync(s.dir), ['trackpresets.json'])
  assert.deepEqual(await ids(), ['a'])
  // an older build turned encryption on without converting: the plain store is picked up, sealed, and kept
  encrypted = true
  assert.equal((await s.call('trackPresets:list')).state, 'ok')
  assert.deepEqual(readdirSync(s.dir), ['trackpresets.enc'])
  assert.equal((await s.call('trackPresets:save', preset('b', 'Bass'), false, false)).ok, true)
  assert.deepEqual(await ids(), ['a', 'b'])
  s.done()
})

test('plugin state from a protected project is refused while the profile is not encrypted', async () => {
  const s = setup()
  const r = await s.call('trackPresets:save', preset('a', 'Vox', true), false, true)
  assert.equal(r.ok, false)
  assert.equal(existsSync(path.join(s.dir, 'trackpresets.json')), false)
  assert.equal((await s.call('trackPresets:save', preset('a', 'Vox', true), false, false)).ok, true)
  s.done()
})

test('M2: renderer says false, mainProtected true → plugin-state save refused (nothing written)', async () => {
  const s = setup({ mainProtected: () => true })
  const r = await s.call('trackPresets:save', preset('a', 'Vox', true), false, false)
  assert.equal(r.ok, false)
  assert.match(String(r.reason), /protected/)
  assert.deepEqual(readdirSync(s.dir), [])
  s.done()
})

test('L4: convertTrackPresets seals a damaged plaintext store aside when encryption turns on', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-trackpreset-l4-'))
  writeFileSync(path.join(dir, 'trackpresets.json'), '{not json')
  await convertTrackPresets(dir, key, true, 1_700_000_000_000)
  assert.equal(existsSync(path.join(dir, 'trackpresets.json')), false)
  assert.equal(existsSync(path.join(dir, 'trackpresets.damaged-1700000000000.json.enc')), true)
  rmSync(dir, { recursive: true, force: true })
})

test('invalid presets are refused; a damaged store is kept aside, not overwritten', async () => {
  const s = setup()
  assert.equal((await s.call('trackPresets:save', { id: '../x', name: 'N' }, false, false)).ok, false)
  assert.equal((await s.call('trackPresets:save', 'nope', false, false)).ok, false)
  writeFileSync(path.join(s.dir, 'trackpresets.json'), '{not json')
  assert.equal((await s.call('trackPresets:list')).state, 'damaged')
  assert.equal((await s.call('trackPresets:save', preset('a', 'Vox'), false, false)).ok, true)
  const aside = readdirSync(s.dir).filter((f) => f.startsWith('trackpresets.damaged-'))
  assert.equal(aside.length, 1)
  assert.equal(readFileSync(path.join(s.dir, aside[0]!), 'utf8'), '{not json')
  s.done()
})

test('a symlinked or non-file store is refused', async () => {
  const s = setup()
  const target = path.join(s.dir, 'elsewhere.json')
  writeFileSync(target, JSON.stringify({ version: 1, presets: [] }))
  try {
    symlinkSync(target, path.join(s.dir, 'trackpresets.json'))
  } catch {
    mkdirSync(path.join(s.dir, 'trackpresets.json')) // no symlink right: a directory is the other non-regular case
  }
  assert.equal((await s.call('trackPresets:list')).state, 'damaged')
  s.done()
})

test('decoy and disabled builds read and write nothing', async () => {
  const d = setup({ decoy: () => true })
  assert.equal((await d.call('trackPresets:save', preset('a', 'Vox'), false, false)).ok, true)
  assert.deepEqual(readdirSync(d.dir), [])
  d.done()
  const off = setup({ enabled: () => false })
  assert.equal((await off.call('trackPresets:list')).ok, false)
  off.done()
})
