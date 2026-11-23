import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPatches, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { addAngle, addGroup } from '../src/shared/oplayer/multicam'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

function base(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 25 }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  const p = { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
  let g = addGroup(undefined, 'Show')!.groups
  g = addAngle(g, 'mc1', 'srcA', { offset: 0 })!.groups
  g = addAngle(g, 'mc1', 'srcB', { offset: 0 })!.groups
  ;(p.arrangement as unknown as { multicam: unknown }).multicam = g
  return p
}

const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: op, ops: [{ id: 'o1', op, args }] })
const groupOf = (p: Project) => (p.arrangement as unknown as { multicam: { id: string; switches: { at: number; angleId: string }[]; audioMode?: string }[] }).multicam[0]!

test('multicam.cut is one undoable step, frame-snapped, and replaces a cut on the same frame', () => {
  const p0 = base()
  const b = batch('multicam.cut', { group: 'mc1', angle: 'a2', at: 1.01 })
  assert.ok(planBatch(p0, b, 'user', ctx, 0).ok)
  const [p1, , inv] = produceWithPatches(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.deepEqual(groupOf(p1).switches.map((s) => [s.at, s.angleId]), [[1, 'a2']])
  assert.deepEqual(applyPatches(p1, inv), p0)
  const b2 = batch('multicam.cut', { group: 'mc1', angle: 'a1', at: 1.0 })
  const [p2] = produceWithPatches(p1, (d) => applyProjectBatch(d, b2, ctx))
  assert.deepEqual(groupOf(p2).switches.map((s) => [s.at, s.angleId]), [[1, 'a1']])
})

test('multicam.cut refuses unknown group / angle; setAudioMode sets and undoes', () => {
  const p0 = base()
  const bad = planBatch(p0, batch('multicam.cut', { group: 'nope', angle: 'a1', at: 0 }), 'user', ctx, 0)
  assert.equal(bad.ok, false)
  const bad2 = planBatch(p0, batch('multicam.cut', { group: 'mc1', angle: 'zz', at: 0 }), 'user', ctx, 0)
  assert.equal(bad2.ok, false)
  const b = batch('multicam.setAudioMode', { group: 'mc1', mode: 'follow' })
  assert.ok(planBatch(p0, b, 'user', ctx, 0).ok)
  const [p1, , inv] = produceWithPatches(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.equal(groupOf(p1).audioMode, 'follow')
  assert.deepEqual(applyPatches(p1, inv), p0)
})
