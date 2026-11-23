import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { openEnvelope, sealProject } from '../src/main/projectFile'
import { projectWithVariations, saveVariations } from '../src/main/variations'
import { classifyThreeWay, hashValue, stableStringify } from '../src/shared/conflicts/model'
import { generateArrangement, needsRegenerate } from '../src/shared/montage/generate'
import { PROJECT_VERSION, newerFileReason, normalizeProject } from '../src/shared/montage/migrate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import {
  VARIATIONS_FEATURE,
  cleanVariations,
  collectItems,
  createVariation,
  deleteVariation,
  excludeItem,
  itemKey,
  overrideItem,
  propagate,
  remapOverrideKeys,
  resolveConflict,
  revertItem,
  updateOverlay,
  type VariationOverlay,
  type VariationsBlock
} from '../src/shared/variations/model'
import { pinResolved, resolveVariation } from '../src/shared/variations/resolve'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function master(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const clipKeys = (p: Project): string[] => p.arrangement.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips.map((c) => itemKey('clip', c.id))))
const firstClipKey = (p: Project): string => clipKeys(p)[0]
function withVar(p: Project, kind: 'vertical-9x16' | 'clean-version' = 'vertical-9x16'): { block: VariationsBlock; o: VariationOverlay } {
  const block = createVariation(undefined, { id: 'v1', name: 'Vertical', kind, canvas: { w: 1080, h: 1920 } })!
  return { block, o: block.overlays[0] }
}
const editClip = (p: Project, key: string, patch: Record<string, unknown>): Project => {
  const id = key.slice(5)
  const copy = JSON.parse(JSON.stringify(p)) as Project
  for (const s of copy.arrangement.scenes) for (const pn of s.panels) for (const c of pn.clips) if (c.id === id) Object.assign(c, patch)
  return copy
}

test('inherit follows master; override keeps; resolve is deterministic', () => {
  const m = master()
  assert.ok(clipKeys(m).length >= 2)
  const key = firstClipKey(m)
  const { o } = withVar(m)
  const r0 = resolveVariation(m, o)
  assert.ok(r0.ok)
  if (!r0.ok) return
  assert.deepEqual(clipKeys(r0.project), clipKeys(m))
  assert.equal(r0.canvas?.w, 1080)
  // override
  const item0 = collectItems(m.arrangement).get(key)!
  const o1 = overrideItem(o, m.arrangement, key, { ...item0.value, speed: 2 })!
  assert.ok(o1)
  const r1 = resolveVariation(m, o1)
  assert.ok(r1.ok && collectItems(r1.project.arrangement).get(key)!.value.speed === 2)
  // inherited item follows a master edit, override keeps
  const other = clipKeys(m)[1]
  const m2 = editClip(editClip(m, other, { in: 1.25 }), key, { speed: 0.5 })
  const r2 = resolveVariation(m2, o1)
  assert.ok(r2.ok)
  if (!r2.ok) return
  assert.equal(collectItems(r2.project.arrangement).get(other)!.value.in, 1.25)
  assert.equal(collectItems(r2.project.arrangement).get(key)!.value.speed, 2)
  // deterministic: byte-identical
  const a = pinResolved(m2, o1)
  const b = pinResolved(JSON.parse(JSON.stringify(m2)) as Project, JSON.parse(JSON.stringify(o1)) as VariationOverlay)
  assert.ok(a.ok && b.ok && a.json === b.json)
  // master not mutated, effective has no variations key and cannot regenerate
  assert.equal(r2.project.variations, undefined)
  assert.equal(r2.project.arrangement.edited, true)
  assert.equal(needsRegenerate(r2.project.arrangement, { ...m2, panels: m2.panels } as never), false)
})

test('clean-version exclusions omit items; exclusion wins over override', () => {
  const m = master()
  const key = firstClipKey(m)
  let { o } = withVar(m, 'clean-version')
  o = overrideItem(o, m.arrangement, key, { ...collectItems(m.arrangement).get(key)!.value, speed: 2 })!
  o = excludeItem(o, key, true)
  const r = resolveVariation(m, o)
  assert.ok(r.ok && !clipKeys(r.project).includes(key))
  assert.equal(clipKeys(m).includes(key), true)
  assert.equal(excludeItem(o, key, false).excluded.length, 0)
})

test('master removing an overridden item raises a conflict; overrides are preserved; removed inherited item drops', () => {
  const m = master()
  const keys = clipKeys(m)
  let { o } = withVar(m)
  o = overrideItem(o, m.arrangement, keys[0], { ...collectItems(m.arrangement).get(keys[0])!.value, speed: 2 })!
  // master removes keys[0] (overridden) and keys[1] (inherited)
  const m2 = JSON.parse(JSON.stringify(m)) as Project
  for (const s of m2.arrangement.scenes) for (const pn of s.panels) pn.clips = pn.clips.filter((c) => itemKey('clip', c.id) !== keys[0] && itemKey('clip', c.id) !== keys[1])
  const p = propagate(o, m2.arrangement)
  assert.equal(p.conflicts.length, 1)
  assert.equal(p.conflicts[0].kind, 'removed-in-master')
  assert.ok(p.overrides[keys[0]])
  const r = resolveVariation(m2, p)
  assert.ok(r.ok)
  if (!r.ok) return
  const eff = clipKeys(r.project)
  assert.ok(eff.includes(keys[0]), 'explicit override stays')
  assert.ok(!eff.includes(keys[1]), 'inherited removed item drops')
  // explicit resolution, never automatic: take-master drops the override
  const taken = resolveConflict(p, m2.arrangement, p.conflicts[0].id, 'take-master')!
  assert.equal(taken.conflicts.length, 0)
  assert.equal(keys[0] in taken.overrides, false)
  // keep-overlay accepts the removal and does not re-raise
  const kept = resolveConflict(p, m2.arrangement, p.conflicts[0].id, 'keep-overlay')!
  assert.equal(propagate(kept, m2.arrangement).conflicts.length, 0)
  assert.equal(resolveConflict(p, m2.arrangement, 'nope', 'take-master'), null)
})

test('master change to an overridden item conflicts; keep-overlay rebases; no conflict when master unchanged', () => {
  const m = master()
  const key = firstClipKey(m)
  let { o } = withVar(m)
  o = overrideItem(o, m.arrangement, key, { ...collectItems(m.arrangement).get(key)!.value, speed: 2 })!
  assert.equal(propagate(o, m.arrangement).conflicts.length, 0)
  const m2 = editClip(m, key, { speed: 0.5 })
  const p = propagate(o, m2.arrangement)
  assert.equal(p.conflicts.length, 1)
  assert.equal(p.conflicts[0].kind, 'both-changed')
  assert.deepEqual(propagate(p, m2.arrangement), p, 'detecting twice never duplicates')
  const kept = resolveConflict(p, m2.arrangement, p.conflicts[0].id, 'keep-overlay')!
  assert.equal(kept.conflicts.length, 0)
  assert.equal(propagate(kept, m2.arrangement).conflicts.length, 0)
  const rev = revertItem(p, key)
  assert.equal(rev.conflicts.length, 0)
  assert.equal(key in rev.overrides, false)
  // converged edits are not a conflict
  assert.equal(classifyThreeWay('a', 'b', 'b'), null)
})

test('override keys follow id remaps', () => {
  const m = master()
  const key = firstClipKey(m)
  let { o } = withVar(m)
  o = overrideItem(o, m.arrangement, key, { ...collectItems(m.arrangement).get(key)!.value, speed: 2 })!
  o = excludeItem(o, clipKeys(m)[1], true)
  const nk = itemKey('clip', 'moved.1')
  const r = remapOverrideKeys(o, { [key]: nk })
  assert.ok(r.overrides[nk] && !(key in r.overrides))
  assert.equal(r.overrides[nk].value.id, 'moved.1')
})

test('fail closed on missing mix / export refs', () => {
  const m = master()
  const { o } = withVar(m)
  const refd = { ...o, mixRef: 'mix-1', exportRef: 'goal-1' }
  assert.equal(resolveVariation(m, refd, { mixIds: [] }).ok, false)
  assert.equal(resolveVariation(m, refd, { mixIds: ['mix-1'], exportIds: [] }).ok, false)
  const ok = resolveVariation(m, refd, { mixIds: ['mix-1'], exportIds: ['goal-1'] })
  assert.ok(ok.ok && ok.mixRef === 'mix-1' && ok.exportRef === 'goal-1')
  assert.equal(pinResolved(m, refd, { mixIds: [] }).ok, false)
})

test('block ops: create / duplicate id / delete / unknown fields round-trip / absent when empty', () => {
  const m = master()
  const { block } = withVar(m)
  assert.equal(createVariation(block, { id: 'v1', name: 'x', kind: 'custom' }), null)
  const two = createVariation(block, { id: 'v2', name: 'Teaser', kind: 'square-1x1-teaser' })!
  assert.equal(two.overlays.length, 2)
  const stored = { ...two, future: { a: 1 }, overlays: two.overlays.map((o) => ({ ...o, extraField: 'keep' })) }
  const round = cleanVariations(JSON.parse(JSON.stringify(stored)))!
  assert.equal((round as { future?: unknown }).future !== undefined, true)
  assert.equal(round.overlays[0].extraField, 'keep')
  assert.deepEqual(cleanVariations(JSON.parse(JSON.stringify(round))), round)
  assert.equal(cleanVariations({ v: 1, overlays: [{ id: '', name: 'bad' }] }), undefined)
  assert.equal(cleanVariations(undefined), undefined)
  assert.equal(deleteVariation(deleteVariation(two, 'v1')!, 'v2'), undefined)
  assert.ok(updateOverlay(two, 'v2', (o) => ({ ...o, name: 'T2' })))
  assert.equal(updateOverlay(two, 'zz', (o) => o), null)
})

test('persist: additive, requires stamp, no PROJECT_VERSION bump, old files untouched, newer build reads only', () => {
  const m = master()
  const { block } = withVar(m)
  // old project without variations: normalize adds nothing (no write-on-open of the field)
  const plain = normalizeProject(JSON.parse(JSON.stringify(m)))
  assert.equal('variations' in plain, false)
  assert.equal(PROJECT_VERSION, 4)
  assert.equal(plain.requires?.includes(VARIATIONS_FEATURE) ?? false, false)
  // saved with a variation: stamped, survives normalizeProject (explicit copy), version stays 4
  const saved = projectWithVariations(m, block)
  assert.equal(saved.version, 4)
  assert.ok(saved.requires?.includes(VARIATIONS_FEATURE))
  const reopened = normalizeProject(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(reopened.variations, saved.variations)
  assert.equal(newerFileReason(saved), null, 'this build may save it')
  assert.match(newerFileReason({ version: 4, requires: ['some-future-thing', VARIATIONS_FEATURE] }) ?? '', /some-future-thing/)
  // removing the last variation returns the file to a clean v4 (no stamp)
  const back = projectWithVariations(saved, undefined)
  assert.equal('variations' in back, false)
  assert.equal(back.requires?.includes(VARIATIONS_FEATURE) ?? false, false)
  assert.equal(m.variations, undefined, 'input never mutated')
})

test('protected: variation contents are sealed at rest and open only with the key', () => {
  const m = master()
  const { block } = withVar(m)
  const SECRET = 'Zebra secret variation name 4417'
  const named = updateOverlay(block, 'v1', (o) => ({ ...o, name: SECRET }))!
  const saved = projectWithVariations(m, named)
  // sealProject needs a real key: same pattern as projectFile.test, through the keyring
  return import('../src/main/keyring').then(async ({ Keyring }) => {
    const ring = new Keyring()
    ring.setKdf({ N: 1024, r: 8, p: 1 })
    const created = await ring.create('project', 'project pass 01')
    const env = sealProject(ring.keyFor(created.record.id)!, created.record, saved)
    const text = JSON.stringify(env)
    assert.ok(!text.includes(SECRET) && !text.includes('vertical-9x16') && !text.includes('linked-variations'))
    assert.deepEqual(openEnvelope(ring.keyFor(created.record.id)!, env), JSON.parse(JSON.stringify(saved)))
  })
})

test('kill mid-write leaves the project loadable and unchanged', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-var-'))
  const file = path.join(dir, 'p.montage.json')
  const m = master()
  writeFileSync(file, JSON.stringify(m))
  const before = readFileSync(file, 'utf8')
  const { block } = withVar(m)
  // a writer that dies after the temp file exists but before the rename (simulated by throwing in place of rename)
  const dying = async (): Promise<void> => {
    throw new Error('killed mid-write')
  }
  await assert.rejects(saveVariations(file, m, block, dying), /killed/)
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.equal(m.variations, undefined)
  // a real atomic write to a missing directory fails without creating or truncating anything
  const bad = path.join(dir, 'missing', 'p.json')
  await assert.rejects(saveVariations(bad, m, block, (f, v) => writeAtomic(f, JSON.stringify(v))))
  assert.equal(readFileSync(file, 'utf8'), before)
  // a good write lands whole and reloads
  await saveVariations(file, m, block, (f, v) => writeAtomic(f, JSON.stringify(v)))
  const back = normalizeProject(JSON.parse(readFileSync(file, 'utf8')))
  assert.equal(back.variations?.overlays.length, 1)
})

test('stableStringify / hashValue ignore key order, see value changes', () => {
  assert.equal(stableStringify({ b: 1, a: [1, { y: 2, x: 1 }] }), stableStringify({ a: [1, { x: 1, y: 2 }], b: 1 }))
  assert.equal(hashValue({ a: 1, b: 2 }), hashValue({ b: 2, a: 1 }))
  assert.notEqual(hashValue({ a: 1 }), hashValue({ a: 2 }))
})
