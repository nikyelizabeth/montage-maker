import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { effectiveArrangement } from '../src/shared/montage/effects'
import type { ClipInstance } from '../src/shared/montage/model'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import { flattenCompounds } from '../src/shared/oplayer/compound'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

// Compound clips: the preview (engine.ts / monitorPainter.ts) and the export (render.ts batchArrangement) both build
// effectiveArrangement(project, flattenCompounds(project)). The compound must resolve to exactly the clips of the
// ungrouped project, and a real FFmpeg frame of every resolved clip must match the frame of the ungrouped clip.

const FFMPEG = join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')
const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const clip = (id: string, start: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({ id, sourceId: `m-${id}`, start, duration: 2, hold: 0, filter: 'none', in: 0.5 + start / 4, ...extra })

function base(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  const p = { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
  p.arrangement.scenes = [{
    id: 'sc1', start: 0, duration: 8, layout: {} as never,
    panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none' as never, offset: 0, length: 8, passLength: 8, itemCount: 4,
      clips: [clip('a', 0), clip('b', 2, { effects: { clip: { brightness: 0.2 } } as never }), clip('c', 4), clip('d', 6)] }]
  }]
  p.arrangement.duration = 8
  return p
}

function run(p: Project, op: string, args: Record<string, unknown>): Project {
  const b: Batch = { v: 1, label: op, ops: [{ id: 'o1', op, args }] }
  const plan = planBatch(p, b, 'user', ctx, 0)
  assert.ok(plan.ok, JSON.stringify(plan.outcomes.filter((o) => !o.ok)))
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

// What both the preview and the export see.
const effective = (p: Project) => effectiveArrangement(p, flattenCompounds(p))
const lane = (p: Project): ClipInstance[] => effective(p).scenes[0].panels[0].clips
const shape = (c: ClipInstance) => ({ id: c.id, sourceId: c.sourceId, start: c.start, duration: c.duration, in: c.in, filter: c.filter, effects: c.effects })

function frameMd5(inSeconds: number): string {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-f', 'lavfi', '-i', 'testsrc=size=64x48:rate=30:duration=10', '-ss', String(inSeconds), '-frames:v', '1', '-f', 'md5', '-'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr.slice(-300))
  return r.stdout.trim()
}

test('compound: preview and export resolve the same clips as the ungrouped project', () => {
  const plain = base()
  const grouped = run(plain, 'compound.group', { scene: 'sc1', panel: 'p1', clips: ['b', 'c'] })
  assert.equal(lane(grouped).some((c) => c.sequenceRef), false, 'no compound reference reaches the renderer')
  assert.deepEqual(lane(grouped).map(shape), lane(plain).map(shape))
  assert.equal(effective(grouped).duration, effective(plain).duration)
})

test('compound: a compound inside a compound resolves the same clips', () => {
  const plain = base()
  const once = run(plain, 'compound.group', { scene: 'sc1', panel: 'p1', clips: ['b', 'c'] })
  const hostId = lane(once).length ? once.arrangement.scenes[0].panels[0].clips.find((c) => c.sequenceRef)!.id : ''
  const twice = run(once, 'compound.group', { scene: 'sc1', panel: 'p1', clips: ['a', hostId] })
  assert.equal(lane(twice).some((c) => c.sequenceRef), false)
  assert.deepEqual(lane(twice).map(shape), lane(plain).map(shape))
})

test('compound: a real FFmpeg frame from every resolved clip matches the ungrouped frame', { skip: !existsSync(FFMPEG) }, () => {
  const plain = base()
  const grouped = run(plain, 'compound.group', { scene: 'sc1', panel: 'p1', clips: ['b', 'c'] })
  const a = lane(plain)
  const b = lane(grouped)
  assert.equal(a.length, b.length)
  for (let i = 0; i < a.length; i++) {
    const tIn = (a[i].in ?? 0) + 0.5
    assert.equal(frameMd5(tIn), frameMd5((b[i].in ?? 0) + 0.5), `clip ${a[i].id}`)
  }
})
