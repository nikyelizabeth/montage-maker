import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizeProject } from '../src/shared/montage/migrate'
import { cleanNotes, NOTES_MAX, notesSummary } from '../src/shared/montage/notes'
import { openEnvelope, sealProject } from '../src/main/projectFile'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import type { DomainRecord } from '../src/shared/library'

enablePatches()

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (text: unknown): Batch => ({ v: 1, label: 'n', ops: [{ id: 'o0', op: 'project.notes.set', args: { text } as never }] })

test('notes.set: sets, clears, one undo step, assistant needs approval', () => {
  const p0 = project()
  const [p1, , inverse] = produceWithPatches(p0, (d) => applyProjectBatch(d, batch('Shoot B-roll\r\nat dusk'), ctx))
  assert.equal(p1.notes, 'Shoot B-roll\nat dusk')
  assert.equal('notes' in applyPatches(p1, inverse), false)
  const p2 = produce(p1, (d) => applyProjectBatch(d, batch(''), ctx))
  assert.equal('notes' in p2, false)
  const plan = planBatch(p0, batch('x'), 'assistant', ctx)
  assert.equal(plan.ok, true)
  assert.equal(plan.needsApproval, true)
})

test('size cap: the op refuses too long text, cleanNotes cuts it', () => {
  const big = 'a'.repeat(NOTES_MAX + 1)
  assert.equal(planBatch(project(), batch(big), 'user', ctx).ok, false)
  const full = planBatch(project(), batch('a'.repeat(NOTES_MAX)), 'user', ctx)
  assert.equal(full.ok, true, full.errors.join())
  assert.equal(cleanNotes(big).length, NOTES_MAX)
  assert.equal(cleanNotes(42), '')
})

test('round trip and old projects: notes survive a save/load; none stays absent, byte for byte', () => {
  const p = project()
  const plain = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal('notes' in plain, false)
  assert.equal(JSON.stringify(normalizeProject(JSON.parse(JSON.stringify(plain)))), JSON.stringify(plain))
  const withNotes = produce(p, (d) => applyProjectBatch(d, batch('Plan: intro, beach, outro'), ctx))
  const back = normalizeProject(JSON.parse(JSON.stringify(withNotes)))
  assert.equal(back.notes, 'Plan: intro, beach, outro')
  assert.equal(normalizeProject({ ...JSON.parse(JSON.stringify(p)), notes: '' }).notes, undefined)
  assert.equal(normalizeProject({ ...JSON.parse(JSON.stringify(p)), notes: 7 as never }).notes, undefined)
  assert.equal(notesSummary(undefined), 'Empty')
  assert.equal(notesSummary('ab'), '2 characters')
})

test('protected project: the sealed file and the sealed autosave hold no plaintext notes', () => {
  const secret = 'SECRET-PLAN-Zq9 meet the client at the harbour'
  const p = produce(project(), (d) => applyProjectBatch(d, batch(secret), ctx))
  const key = randomBytes(32)
  const record = { id: randomBytes(16).toString('hex'), kind: 'project' } as unknown as DomainRecord
  // The file: the whole project is one sealed blob (src/main/projects.ts writeProtectedProject).
  const file = JSON.stringify(sealProject(key, record, p), null, 2)
  assert.equal(file.includes('SECRET-PLAN'), false)
  assert.equal(file.includes('harbour'), false)
  assert.equal((openEnvelope(key, JSON.parse(file)) as Project).notes, secret)
  // The autosave: the same project inside the session data, sealed the same way (writeSession).
  const session = JSON.stringify({ version: 3, sealed: sealProject(key, record, { project: p, filePath: null }) })
  assert.equal(session.includes('SECRET-PLAN'), false)
})

/** Notes are read only where they are edited, shown, saved or exported by the user: nowhere that feeds recents, tooltips, titles, search indexes or the export. */
test('only the notes code touches project.notes', () => {
  const allowed = new Set(['shared/montage/notes.ts', 'shared/montage/migrate.ts', 'shared/oplayer/defs.ts', 'shared/oplayer/plan.ts','shared/types.ts', 'renderer/src/store/notesEdits.ts', 'renderer/src/components/NotesPanel.tsx', 'renderer/src/components/montageSections.tsx', 'shared/music/postCueSheet.ts' /* a cue's own `notes` text in the user's cue sheet, not project.notes */])
  const root = path.join(process.cwd(), 'src')
  const hits: string[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (/\.tsx?$/.test(name) && /\b(project|d|state)\.notes\b|\bnotes\?: string/.test(readFileSync(full, 'utf8'))) hits.push(path.relative(root, full).replace(/\\/g, '/'))
    }
  }
  walk(root)
  assert.deepEqual(hits.filter((h) => !allowed.has(h)), [])
})
