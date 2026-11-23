import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkSfxLicense, cleanSfxLinks, onlineQueryFor, onlineSearchAllowed, placeSfx, pruneSfxLinks, removeSfx, sfxCredits, SfxSpottingError } from '../src/shared/music/sfxSpotting'
import { cleanMarkers } from '../src/shared/montage/markers'
import { DEFAULT_QUERY, queryAssets, type Asset } from '../src/shared/library'

const markers = [{ id: 'mk1', t: 2.5 }, { id: 'mk2', t: 8 }]
const good = { id: 'a1', provenance: { license: 'cc-by', attribution: 'Door slam by Ann (CC BY 4.0)' } }

test('licence: permissive and user-owned pass, unknown and commercial refuse', () => {
  assert.equal(checkSfxLicense({ license: 'user-owned' }).ok, true)
  assert.equal(checkSfxLicense({ license: 'CC0' }).ok, true)
  assert.equal(checkSfxLicense(undefined).ok, false)
  assert.equal(checkSfxLicense({ license: 'commercial-pack' }).ok, false)
  assert.equal(checkSfxLicense({ license: 'gpl-3.0' }).ok, false)
  const noAttr = checkSfxLicense({ license: 'cc-by' })
  assert.equal(noAttr.ok, false)
})

test('place: refuses unlicensed, sealed-locked, missing marker; keeps attribution', () => {
  assert.throws(() => placeSfx([], { markers, asset: { id: 'x' }, areaUnlocked: true }, 'mk1'), SfxSpottingError)
  assert.throws(() => placeSfx([], { markers, asset: { ...good, sealed: true }, areaUnlocked: false }, 'mk1'), /locked protected/)
  assert.throws(() => placeSfx([], { markers, asset: good, areaUnlocked: true }, 'nope'), /marker/)
  const e = placeSfx([], { markers, asset: { ...good, sealed: true }, areaUnlocked: true }, 'mk1')
  assert.equal(e.links[0].t, 2.5)
  assert.equal(e.links[0].attribution, 'Door slam by Ann (CC BY 4.0)')
  assert.deepEqual(sfxCredits(e.links), ['Door slam by Ann (CC BY 4.0)'])
})

test('place and remove are undoable by restoring the previous list', () => {
  const a = placeSfx([], { markers, asset: good, areaUnlocked: true }, 'mk1')
  const b = placeSfx(a.links, { markers, asset: good, areaUnlocked: true }, 'mk2', 9)
  assert.equal(b.links.length, 2)
  assert.deepEqual(b.undo, a.links)
  const r = removeSfx(b.links, b.links[0].id)
  assert.equal(r.links.length, 1)
  assert.deepEqual(r.undo, b.links)
  assert.deepEqual(pruneSfxLinks(b.links, [{ id: 'mk2' }]).map((l) => l.markerId), ['mk2'])
})

test('stored links drop invalid licences and duplicates', () => {
  const ok = { id: 's1', markerId: 'mk1', assetId: 'a1', t: 1, license: 'cc0' }
  const out = cleanSfxLinks([ok, ok, { ...ok, id: 's2', license: 'commercial' }, { ...ok, id: 's3', t: -1 }, 5])
  assert.deepEqual(out.map((l) => l.id), ['s1'])
})

test('online search: default off, denied while locked or decoy, no protected marker text', () => {
  assert.equal(onlineSearchAllowed({ optIn: false, locked: false, decoy: false }).allowed, false)
  assert.equal(onlineSearchAllowed({ optIn: true, locked: true, decoy: false }).allowed, false)
  assert.equal(onlineSearchAllowed({ optIn: true, locked: false, decoy: true }).allowed, false)
  assert.equal(onlineSearchAllowed({ optIn: true, locked: false, decoy: false }).allowed, true)
  assert.equal(onlineQueryFor({ name: 'Door slam' }, true), '')
  assert.equal(onlineQueryFor({ name: ' Door\nslam ' }, false), 'Door slam')
})

test('marker spotting link id is kept and validated', () => {
  const m = cleanMarkers([{ id: 'mk1', t: 1, name: 'a', color: '#ffffff', sfx: 'sfx1' }, { id: 'mk2', t: 2, name: 'b', sfx: 'bad id!' }])!
  assert.equal(m[0].sfx, 'sfx1')
  assert.equal(m[1].sfx, undefined)
})

test('Library sfx filter reuses queryAssets', () => {
  const base = { kind: 'audio', storage: { type: 'reference', path: 'x' }, originalName: 'x.wav', size: 1, mtimeMs: 1, folderId: null, favorite: false, tags: [], importedAt: '2026-01-01', prep: 'ready', version: 1, origin: 'import' } as unknown as Asset
  const list = [{ ...base, id: '1', sfx: { license: 'cc0' } }, { ...base, id: '2' }, { ...base, id: '3', sfx: { license: 'commercial' } }]
  const view = { assets: list, folders: [], collections: [], recent: [] }
  assert.equal(queryAssets(view, DEFAULT_QUERY).length, 3)
  assert.deepEqual(queryAssets(view, { ...DEFAULT_QUERY, sfx: 'usable' }).map((a) => a.id), ['1'])
  assert.equal(queryAssets(view, { ...DEFAULT_QUERY, sfx: 'unknown' }).length, 2)
})
