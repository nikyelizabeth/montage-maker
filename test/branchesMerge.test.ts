import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { mergeBranchFile, planBranchMerge, type BranchDeps } from '../src/main/branches'
import { applyMerge, planMerge } from '../src/shared/branches/merge'
import { MAIN_BRANCH, activeBranchId, createBranch, docOf, switchBranch, type BranchDoc } from '../src/shared/branches/model'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { collectItems, createVariation, itemKey, overrideItem } from '../src/shared/variations/model'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function master(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const J = (v: unknown): string => JSON.stringify(v)
function copy<T>(v: T): T {
  return JSON.parse(J(v)) as T
}
const allClips = (d: BranchDoc) => d.arrangement.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips))
const setSpeed = (d: BranchDoc, id: string, speed: number): BranchDoc => {
  const c = copy(d)
  for (const k of allClips(c)) if (k.id === id) k.speed = speed
  return c
}
const speedOf = (d: BranchDoc, id: string): number | undefined => allClips(d).find((k) => k.id === id)?.speed

function trio() {
  const base = docOf(master())
  const ids = allClips(base).map((c) => c.id)
  assert.ok(ids.length >= 3)
  return { base, ids }
}

test('non-overlapping edits apply cleanly; inputs are never mutated', () => {
  const { base, ids } = trio()
  const ours = setSpeed(base, ids[1], 0.5)
  const theirs = setSpeed(base, ids[0], 2)
  const before = J(ours)
  const plan = planMerge(base, ours, theirs)
  assert.deepEqual(plan.items.map((i) => [i.key, i.action]), [[`clip:${ids[0]}`, 'apply']])
  const r = applyMerge(ours, theirs, plan)
  assert.equal(speedOf(r.doc, ids[0]), 2)
  assert.equal(speedOf(r.doc, ids[1]), 0.5)
  assert.equal(J(ours), before)
  assert.deepEqual(r.applied, [`clip:${ids[0]}`])
  // selection: nothing selected, nothing applied
  assert.deepEqual(applyMerge(ours, theirs, plan, { keys: [] }).applied, [])
})

test('a unit changed on both sides is a conflict and is never auto-resolved', () => {
  const { base, ids } = trio()
  const ours = setSpeed(base, ids[0], 0.5)
  const theirs = setSpeed(base, ids[0], 2)
  const plan = planMerge(base, ours, theirs)
  const it = plan.items[0]
  assert.equal(it.action, 'conflict')
  assert.equal(it.conflict?.kind, 'both-changed')
  assert.equal(plan.conflicts.length, 1)
  const none = applyMerge(ours, theirs, plan)
  assert.deepEqual(none.unresolved, [it.conflict!.id])
  assert.equal(speedOf(none.doc, ids[0]), 0.5, 'target untouched without a decision')
  const keep = applyMerge(ours, theirs, plan, { resolutions: { [it.conflict!.id]: 'keep-ours' } })
  assert.equal(speedOf(keep.doc, ids[0]), 0.5)
  assert.equal(keep.applied.length, 0)
  const take = applyMerge(ours, theirs, plan, { resolutions: { [it.conflict!.id]: 'take-theirs' } })
  assert.equal(speedOf(take.doc, ids[0]), 2)
  // removed on one side, changed on the other
  const theirsGone = copy(base)
  for (const s of theirsGone.arrangement.scenes) for (const p of s.panels) p.clips = p.clips.filter((c) => c.id !== ids[0])
  const p2 = planMerge(base, ours, theirsGone)
  assert.equal(p2.items.find((i) => i.key === `clip:${ids[0]}`)?.conflict?.kind, 'removed-in-master')
})

test('added, removed and moved clips merge; dependencies are refused with a reason and cascade', () => {
  const { base, ids } = trio()
  const theirs = copy(base)
  const s0 = theirs.arrangement.scenes[0]
  const proto = s0.panels[0].clips[0]
  s0.panels.push({ ...copy(s0.panels[0]), id: 'newp', clips: [{ ...proto, id: 'cNew', sourceId: 'm1', start: 0 }] })
  s0.panels[0].clips.push({ ...proto, id: 'cOrphan', sourceId: 'ghost', start: 99 })
  const plan = planMerge(base, base, theirs, { sourceIds: new Set(['m0', 'm1', 'm2', 'm3']) })
  const by = Object.fromEntries(plan.items.map((i) => [i.key, i]))
  assert.equal(by['clip:cOrphan'].action, 'refuse')
  assert.match(by['clip:cOrphan'].reason!, /source \(ghost\)/)
  assert.equal(by['clip:cNew'].action, 'apply')
  const full = applyMerge(base, theirs, plan, {}, { sourceIds: new Set(['m0', 'm1', 'm2', 'm3']) })
  assert.ok(allClips(full.doc).some((c) => c.id === 'cNew') && !allClips(full.doc).some((c) => c.id === 'cOrphan'))
  assert.ok(full.doc.arrangement.scenes[0].panels.some((p) => p.id === 'newp'))
  // selecting only the clip (not its new track) skips it with a reason
  const only = applyMerge(base, theirs, plan, { keys: ['clip:cNew'] })
  assert.deepEqual(only.applied, [])
  assert.match(only.skipped[0].reason, /track/)
  // a track whose scene the target lacks is refused, and so is the clip inside it
  const noScene = copy(base)
  noScene.arrangement.scenes = noScene.arrangement.scenes.slice(1)
  const p3 = planMerge(base, noScene, theirs)
  const by3 = Object.fromEntries(p3.items.map((i) => [i.key, i]))
  assert.equal(by3[`track:${s0.id}/newp`].action, 'refuse')
  assert.equal(by3['clip:cNew'].action, 'refuse')
  // moved clip + removed clip
  const t2 = copy(base)
  const moved = t2.arrangement.scenes[0].panels[0].clips.shift()!
  t2.arrangement.scenes[0].panels[1].clips.push({ ...moved, start: 50 })
  const p4 = planMerge(base, base, t2)
  assert.equal(p4.items.find((i) => i.key === `clip:${moved.id}`)?.action, 'apply')
  const r4 = applyMerge(base, t2, p4)
  assert.ok(r4.doc.arrangement.scenes[0].panels[1].clips.some((c) => c.id === moved.id))
  assert.ok(!r4.doc.arrangement.scenes[0].panels[0].clips.some((c) => c.id === moved.id))
  void ids
})

test('music / instrument data and structure are reported but never merged', () => {
  const { base } = trio()
  const baseM: BranchDoc = { ...base, music: { tracks: [{ id: 't1', unknown: { keep: 1 } }] } }
  const theirs: BranchDoc = { ...copy(baseM), music: { tracks: [{ id: 't1', unknown: { keep: 2 } }] } }
  const plan = planMerge(baseM, baseM, theirs)
  assert.equal(plan.items[0].unit, 'instrument')
  assert.equal(plan.items[0].action, 'refuse')
  assert.match(plan.items[0].reason!, /not merged/)
  const r = applyMerge(baseM, theirs, plan)
  assert.equal(J(r.doc.music), J(baseM.music), 'music stays byte-for-byte')
})

function branched(): { project: Project; ids: string[] } {
  const m = master()
  const ids = allClips(docOf(m)).map((c) => c.id)
  const b = createBranch(m, { id: 'b1', name: 'Alt', now: 1 })!
  const onB = switchBranch(b, 'b1', 2)!
  const edited = copy(onB)
  for (const k of edited.arrangement.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips))) if (k.id === ids[0]) k.speed = 2
  const back = switchBranch(edited, MAIN_BRANCH, 3)!
  return { project: back, ids }
}

test('merge through the file: plan, one write, rolling backup + snapshot first, undo is byte-identical', async () => {
  const { project, ids } = branched()
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-brm-'))
  const file = path.join(dir, 'p.montage.json')
  writeFileSync(file, J(project))
  const before = readFileSync(file, 'utf8')
  const plan = planBranchMerge(project, 'b1')
  assert.deepEqual(plan.items.map((i) => i.action), ['apply'])
  const log: string[] = []
  const deps: BranchDeps = { write: async (f, v) => { log.push('write'); await writeAtomic(f, J(v)) }, safety: async () => { log.push('safety') }, now: () => 9 }
  const out = await mergeBranchFile(file, project, 'b1', {}, deps)
  assert.deepEqual(log, ['safety', 'write'])
  assert.equal(activeBranchId(out.project), MAIN_BRANCH)
  assert.equal(speedOf(docOf(out.project), ids[0]), 2)
  assert.equal(J(out.undo), J(project), 'undo step = the previous project')
  assert.equal(J(JSON.parse(J(out.undo))), before)
  assert.equal(out.project.branches?.history.at(-1)?.op, 'merge')
  // writing the undo project back gives the original file byte for byte
  await writeAtomic(file, J(out.undo))
  assert.equal(readFileSync(file, 'utf8'), before)
  await assert.rejects(mergeBranchFile(file, project, MAIN_BRANCH, {}, deps), /itself/)
})

test('an injected failure mid-apply rolls back: file and project unchanged', async () => {
  const { project } = branched()
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-brf-'))
  const file = path.join(dir, 'p.montage.json')
  writeFileSync(file, J(project))
  const before = readFileSync(file, 'utf8')
  const projBefore = J(project)
  const dying: BranchDeps = { write: async () => { throw new Error('injected failure') }, safety: async () => {} }
  await assert.rejects(mergeBranchFile(file, project, 'b1', {}, dying), /injected/)
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.equal(J(project), projBefore, 'input project never mutated')
  await assert.rejects(mergeBranchFile(file, project, 'b1', { keys: ['clip:nothing'] }, { write: dying.write }), /Nothing was selected/)
})

test('merging a master change re-resolves variations: overrides stay, conflicts are raised', () => {
  const { project, ids } = branched()
  const key = itemKey('clip', ids[0])
  const block = createVariation(undefined, { id: 'v1', name: 'Vert', kind: 'vertical-9x16', canvas: { w: 1080, h: 1920 } })!
  const val = collectItems(project.arrangement).get(key)!.value
  const o = overrideItem(block.overlays[0], project.arrangement, key, { ...val, speed: 0.25 })!
  const withVar: Project = { ...project, variations: { ...block, overlays: [o] } }
  const plan = planBranchMerge(withVar, 'b1')
  const theirs = withVar.branches!.branches.find((b) => b.id === 'b1')!.head!
  const r = applyMerge(docOf(withVar), theirs, plan)
  assert.equal(r.variationConflicts, 1)
  const ov = r.doc.variations!.overlays[0]
  assert.equal(ov.overrides[key].value.speed, 0.25, 'override kept, never overwritten')
  assert.equal(ov.conflicts[0].kind, 'both-changed')
})
