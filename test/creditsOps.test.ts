/**
 * REVIEW-1.6.17 H2 + H3: long credits lists go through the generator ops (planBatch caps included),
 * and the segment cache key changes whenever the cleaned credits spec changes.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { CREDITS_MAX_ROWS, CREDITS_MAX_TEXT, cleanCredits, type CreditsRow, type CreditsSpec } from '../src/shared/montage/credits'
import { generatorKeyPart } from '../src/shared/montage/generators'
import { generateArrangement } from '../src/shared/montage/generate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'

const video = (i: number): MediaItem =>
  ({
    id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 30, hasAudio: true,
    width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], assetId: `a${i}`
  }) as MediaItem

function project(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 }
  }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const ctx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}
const one = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: 'test', ops: [{ id: 'o1', op, args }] })

const rows = (n: number, text = (i: number) => `Person ${i}`): CreditsRow[] =>
  Array.from({ length: n }, (_, i) => ({ kind: 'credit' as const, role: `Role ${i}`, name: text(i) }))

/** Plans (all caps incl. parseBatch byte cap) then applies, like the store's applyProjectOps. */
function run(p: Project, b: Batch): Project {
  const plan = planBatch(p, b, 'user', ctx)
  assert.ok(plan.ok, plan.errors.join('; ') + plan.outcomes.map((o) => o.error ?? '').join(' '))
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

function insertCredits(p: Project, spec: CreditsSpec): Project {
  const s = p.arrangement.scenes[0]!
  return run(p, one('clip.insertGenerator', { scene: s.id, panel: s.panels[0]!.id, seconds: 4, generatorJson: JSON.stringify({ kind: 'credits', credits: spec }) }))
}

function creditsClip(p: Project): { ref: { scene: string; panel: string; clip: string }; spec: CreditsSpec } {
  for (const s of p.arrangement.scenes)
    for (const panel of s.panels)
      for (const c of panel.clips)
        if (c.generator?.kind === 'credits') return { ref: { scene: s.id, panel: panel.id, clip: c.id }, spec: c.generator.credits }
  throw new Error('no credits clip')
}

test('H2: a 50-row credits spec is inserted and edited through the ops and reads back intact', () => {
  const spec50: CreditsSpec = { mode: 'roll', rows: rows(50) }
  const inserted = insertCredits(project(), spec50)
  const { ref, spec } = creditsClip(inserted)
  assert.equal(spec.rows.length, 50)
  assert.deepEqual(spec.rows[49], { kind: 'credit', role: 'Role 49', name: 'Person 49' })

  const edited = run(inserted, one('clip.setGenerator', { refs: [ref], generatorJson: JSON.stringify({ kind: 'credits', credits: { ...spec, rows: rows(50, (i) => (i === 7 ? 'Renamed' : `Person ${i}`)) } }) }))
  const back = creditsClip(edited).spec
  assert.equal(back.rows.length, 50)
  assert.deepEqual(back.rows[7], { kind: 'credit', role: 'Role 7', name: 'Renamed' })
})

test('H2: the largest spec cleanCredits keeps (500 rows of max-length quoted text) still passes the op caps', () => {
  const long = '"\\'.repeat(CREDITS_MAX_TEXT / 2)
  const max: CreditsSpec = { mode: 'crawl', rows: Array.from({ length: CREDITS_MAX_ROWS }, () => ({ kind: 'credit' as const, role: long, name: long })) }
  const cleaned = cleanCredits(max)!
  assert.equal(cleaned.rows.length, CREDITS_MAX_ROWS)
  const inserted = insertCredits(project(), cleaned)
  assert.equal(creditsClip(inserted).spec.rows.length, CREDITS_MAX_ROWS)
})

test('H3: specs differing only in one row text (or speed, columns, fades) give different segment keys', () => {
  const base = cleanCredits({ mode: 'roll', rows: rows(10) })!
  const key = (s: CreditsSpec): string => generatorKeyPart({ kind: 'credits', credits: s })
  const k0 = key(base)
  assert.match(k0, /^credits2:/)
  assert.equal(key(cleanCredits({ mode: 'roll', rows: rows(10) })!), k0, 'same spec → same key')
  const renamed = cleanCredits({ mode: 'roll', rows: rows(10, (i) => (i === 3 ? 'Someone Else' : `Person ${i}`)) })!
  assert.notEqual(key(renamed), k0)
  assert.notEqual(key({ ...base, timing: 'speed', speedPx: 120 }), key({ ...base, timing: 'speed', speedPx: 80 }))
  assert.notEqual(key({ ...base, columns: false }), k0)
  assert.notEqual(key({ ...base, fadeEdges: false }), k0)
})
