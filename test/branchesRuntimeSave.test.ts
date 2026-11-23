import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { MAIN_BRANCH, MAX_BRANCHES, cleanBranches, createBranch } from '../src/shared/branches/model'
import { generateArrangement } from '../src/shared/montage/generate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const dir = mkdtempSync(path.join(tmpdir(), 'mm-brsave-'))
process.env.MM_STUB_USERDATA = path.join(dir, 'data')
const { snapshotOnSave, snapshotDirFor, writeProjectFile, readProjectFile } = await import('../src/main/storage')
const { listSnapshots } = await import('../src/main/snapshots')
const { createBranchFile, defaultSafety } = await import('../src/main/branches')

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function master(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

// Runtime path: the renderer store edits the draft, autosave goes through writeProjectTo (src/main/index.ts), which does
// rollingBackupProject + snapshotOnSave and then one atomic writeProjectFile. This is that same sequence on real storage.
test('runtime save sequence: the previous file (with its branches) is snapshotted, the write is atomic', async () => {
  const file = path.join(dir, 'p.mmproj')
  const v1 = createBranch(master(), { id: 'b1', name: 'Alt', now: 1 })!
  await writeProjectFile(file, v1, true)
  await snapshotOnSave(file, 20)
  const v2 = createBranch(v1, { id: 'b2', name: 'Alt 2', now: 2 })!
  await writeProjectFile(file, v2, true)
  const snaps = await listSnapshots(snapshotDirFor(file))
  assert.ok(snaps.some((s) => s.kind === 'save'))
  const old = JSON.parse(readFileSync(path.join(snapshotDirFor(file), snaps.find((s) => s.kind === 'save')!.id), 'utf8')) as Project
  assert.equal(old.branches?.branches.length, 2, 'snapshot holds the pre-save branches')
  assert.equal(((await readProjectFile(file)) as Project).branches?.branches.length, 3)
  assert.deepEqual(readdirSync(dir).filter((n) => n.includes('.tmp')), [], 'no temp file left behind')
})

test('createBranchFile with the real defaultSafety takes a before-operation snapshot, then writes once', async () => {
  const file = path.join(dir, 'q.mmproj')
  const m = master()
  writeFileSync(file, JSON.stringify(m))
  const out = await createBranchFile(file, m, { id: 'b1', name: 'Try', now: 5 } as { id: string; name: string }, { write: (f, v) => writeProjectFile(f, v, true), safety: defaultSafety })
  const snaps = await listSnapshots(snapshotDirFor(file))
  assert.ok(snaps.some((s) => s.kind === 'before-operation'))
  assert.equal(out.project.branches?.branches.length, 2)
  assert.equal(((await readProjectFile(file)) as Project).branches?.branches.length, 2)
})

test('L1: branches beyond the cap and invalid ones are kept under "unreadable", never dropped on save', () => {
  const many = Array.from({ length: MAX_BRANCHES + 3 }, (_, i) => ({ id: i === 0 ? MAIN_BRANCH : `b${i}`, name: `n${i}`, parent: null, created: i }))
  const raw = { v: 1, active: MAIN_BRANCH, branches: [...many, { junk: true }], history: [] }
  const once = cleanBranches(raw)!
  assert.equal(once.branches.length, MAX_BRANCHES)
  assert.equal((once.unreadable as unknown[]).length, 4)
  const twice = cleanBranches(JSON.parse(JSON.stringify(once)))!
  assert.equal((twice.unreadable as unknown[]).length, 4, 'stable across repeated load/save')
  assert.equal(twice.branches.length, MAX_BRANCHES)
  assert.equal(cleanBranches({ branches: [{ id: 'main', name: 'main' }, { id: 'a', name: 'a' }] })?.unreadable, undefined, 'clean data adds nothing')
})
