import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { createBranchFile, deleteBranchFile, renameBranchFile, switchBranchFile, type BranchDeps } from '../src/main/branches'
import { openEnvelope, sealProject } from '../src/main/projectFile'
import { createSnapshot } from '../src/main/snapshots'
import { diffDocs } from '../src/shared/branches/diff'
import { BRANCHES_FEATURE, MAIN_BRANCH, activeBranchId, branchHistory, cleanBranches, createBranch, deleteBranch, docOf, listBranches, renameBranch, switchBranch } from '../src/shared/branches/model'
import { generateArrangement } from '../src/shared/montage/generate'
import { newerFileReason, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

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
const editClip = (p: Project, id: string, patch: Record<string, unknown>): Project => {
  const c = copy(p)
  for (const s of c.arrangement.scenes) for (const pn of s.panels) for (const k of pn.clips) if (k.id === id) Object.assign(k, patch)
  return c
}
const firstClipId = (p: Project): string => p.arrangement.scenes[0].panels[0].clips[0].id
const stripBranches = (p: Project): string => {
  const { branches: _b, requires: _r, ...rest } = p
  void _b
  void _r
  return J(rest)
}

test('diff kinds: added / removed / changed / moved for tracks, clips and the mix', () => {
  const m = master()
  const a = docOf(m)
  assert.deepEqual(diffDocs(a, a), [])
  const b = copy(a)
  const s0 = b.arrangement.scenes[0]
  const moved = s0.panels[0].clips.shift()!
  s0.panels[1].clips.push(moved)
  s0.panels[1].clips[0] = { ...s0.panels[1].clips[0], speed: 2 }
  const removedId = s0.panels[1].clips.find((c) => c.id !== moved.id && c.id !== s0.panels[1].clips[0].id)?.id
  if (removedId) s0.panels[1].clips = s0.panels[1].clips.filter((c) => c.id !== removedId)
  s0.panels[0] = { ...s0.panels[0], opacity: 0.5 }
  const newPanel = { ...copy(s0.panels[0]), id: 'newp', clips: [] }
  s0.panels.push(newPanel)
  b.audioMix = { ...(m.render.audioMix ?? ({} as never)), musicGain: 0.5 } as never
  const d = diffDocs(a, b)
  const kinds = (unit: string): string[] => d.filter((e) => e.unit === unit).map((e) => e.kind)
  assert.ok(d.some((e) => e.key === `clip:${moved.id}` && e.kind === 'moved'))
  assert.ok(d.some((e) => e.unit === 'clip' && e.kind === 'changed'))
  if (removedId) assert.ok(d.some((e) => e.key === `clip:${removedId}` && e.kind === 'removed'))
  assert.ok(kinds('track').includes('changed') && kinds('track').includes('added'))
  assert.deepEqual(kinds('mix'), [m.render.audioMix ? 'changed' : 'added'])
  assert.deepEqual(diffDocs(a, b), diffDocs(a, b), 'deterministic')
})

test('create / switch / rename / delete round-trip; media untouched; main undeletable', () => {
  const m = master()
  const mediaBefore = J(m.media)
  const withB = createBranch(m, { id: 'b1', name: 'Alt cut', now: 10 })!
  assert.equal(activeBranchId(withB), MAIN_BRANCH)
  assert.deepEqual(listBranches(withB).map((b) => b.name), ['main', 'Alt cut'])
  assert.equal(createBranch(withB, { id: 'b2', name: 'alt CUT', now: 11 }), null, 'duplicate name refused')
  // edit main, then switch to the branch (the original content) and back
  const edited = editClip(withB, firstClipId(m), { speed: 3 })
  const onB = switchBranch(edited, 'b1', 20)!
  assert.equal(activeBranchId(onB), 'b1')
  assert.equal(stripBranches(onB), stripBranches(m), 'the branch holds the content it was forked from')
  const back = switchBranch(onB, MAIN_BRANCH, 30)!
  assert.equal(stripBranches(back), stripBranches(edited), 'main comes back exactly')
  assert.equal(J(back.media), mediaBefore)
  assert.equal(switchBranch(back, MAIN_BRANCH, 31), null, 'already active')
  assert.equal(switchBranch(back, 'nope', 31), null)
  // rename / delete rules
  const renamed = renameBranch(back, 'b1', 'Shorter', 40)!
  assert.equal(listBranches(renamed)[1].name, 'Shorter')
  assert.equal(renameBranch(renamed, 'b1', 'main', 41), null)
  assert.equal(deleteBranch(renamed, MAIN_BRANCH, 50), null, 'main undeletable')
  assert.equal(deleteBranch(onB, 'b1', 50), null, 'active branch undeletable')
  const gone = deleteBranch(renamed, 'b1', 50)!
  assert.equal(gone.branches, undefined, 'back to a plain project once only main is left')
  assert.equal(J(gone.media), mediaBefore)
  assert.deepEqual(branchHistory(renamed).map((e) => e.op), ['rename', 'switch', 'switch', 'create'])
})

test('requires stamp, defensive read, and an untouched project never grows the key', () => {
  const m = master()
  assert.equal(normalizeProject(copy(m)).branches, undefined)
  assert.ok(!(withRequires(m).requires ?? []).includes(BRANCHES_FEATURE))
  const withB = withRequires(createBranch(m, { id: 'b1', name: 'A', now: 1 })!)
  assert.ok(withB.requires?.includes(BRANCHES_FEATURE))
  assert.equal(newerFileReason(copy(withB)), null)
  assert.equal(J(normalizeProject(copy(withB)).branches), J(withB.branches), 'round-trips through load')
  assert.equal(cleanBranches({ branches: [{ id: 'main', name: 'main' }] }), undefined)
  assert.equal(cleanBranches('junk'), undefined)
  assert.equal(newerFileReason({ version: 4, requires: ['project-branches-v9'] }) !== null, true)
})

test('200-clip bound: a branch costs about one more document; media is not copied', () => {
  const m = master()
  const panel = m.arrangement.scenes[0].panels[0]
  const proto = panel.clips[0]
  panel.clips = Array.from({ length: 200 }, (_, i) => ({ ...proto, id: `big${i}`, start: i * 2 }))
  const one = createBranch(m, { id: 'b1', name: 'A', now: 1 })!
  const base = J(m).length
  const withOne = J(one).length
  assert.ok(withOne < base * 3.2, `size ${withOne} vs ${base}`)
  assert.equal(J(one.media), J(m.media))
  assert.ok(!J(one.branches).includes('C:/lib/'), 'no media path copied into the branch block')
})

function tmpFile(m: Project): { dir: string; file: string; before: string } {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-br-'))
  const file = path.join(dir, 'p.montage.json')
  writeFileSync(file, J(m))
  return { dir, file, before: readFileSync(file, 'utf8') }
}
const realDeps = (extra: Partial<BranchDeps> = {}): BranchDeps => ({ write: async (f, v) => writeAtomic(f, J(v)), now: () => 5, ...extra })

test('file operations: one atomic write, undo returns the previous project', async () => {
  const m = master()
  const { file } = tmpFile(m)
  const created = await createBranchFile(file, m, { id: 'b1', name: 'Alt' }, realDeps())
  assert.equal(J(created.undo), J(m))
  assert.ok(JSON.parse(readFileSync(file, 'utf8')).requires.includes(BRANCHES_FEATURE))
  const sw = await switchBranchFile(file, created.project, 'b1', realDeps())
  assert.equal(activeBranchId(JSON.parse(readFileSync(file, 'utf8')) as Project), 'b1')
  const ren = await renameBranchFile(file, sw.project, MAIN_BRANCH, 'Original', realDeps())
  assert.equal(listBranches(ren.project)[0].name, 'Original')
  const sw2 = await switchBranchFile(file, ren.project, MAIN_BRANCH, realDeps())
  const del = await deleteBranchFile(file, sw2.project, 'b1', realDeps())
  assert.equal(del.project.branches, undefined)
  assert.equal(stripBranches(del.project), stripBranches(m))
  await assert.rejects(deleteBranchFile(file, sw2.project, MAIN_BRANCH, realDeps()))
})

test('kill / lock / safety failure mid-switch leave the file byte-identical and loadable', async () => {
  const m = master()
  const withB = createBranch(m, { id: 'b1', name: 'A', now: 1 })!
  const { file, before } = tmpFile(withB)
  const dying: BranchDeps = realDeps({ write: async () => { throw new Error('killed before rename') } })
  await assert.rejects(switchBranchFile(file, withB, 'b1', dying), /killed/)
  await assert.rejects(switchBranchFile(file, withB, 'b1', realDeps({ unlocked: () => false })), /locked/)
  // the lock goes away DURING the safety copy: still no write
  let locked = false
  await assert.rejects(switchBranchFile(file, withB, 'b1', realDeps({ safety: async () => { locked = true }, unlocked: () => !locked })), /locked/)
  await assert.rejects(switchBranchFile(file, withB, 'b1', realDeps({ safety: async () => { throw new Error('disk full') } })), /disk full/)
  assert.equal(readFileSync(file, 'utf8'), before)
  assert.equal(normalizeProject(JSON.parse(readFileSync(file, 'utf8'))).branches?.branches.length, 2)
})

test('protected: names stay inside the sealed envelope; snapshot copies carry no label or branch name', async () => {
  const SECRET = 'Zebra secret branch name 9921'
  const m = master()
  const saved = createBranch(m, { id: 'b1', name: SECRET, now: 1 })!
  const { Keyring } = await import('../src/main/keyring')
  const ring = new Keyring()
  ring.setKdf({ N: 1024, r: 8, p: 1 })
  const created = await ring.create('project', 'project pass 01')
  const env = sealProject(ring.keyFor(created.record.id)!, created.record, saved)
  assert.ok(!J(env).includes(SECRET) && !J(env).includes('project-branches'))
  assert.deepEqual(openEnvelope(ring.keyFor(created.record.id)!, env), copy(saved))
  // the safety copy is a verbatim file copy with no label sidecar
  const { dir, file } = tmpFile(saved)
  const snapDir = path.join(dir, 'snaps')
  const out = await switchBranchFile(file, saved, 'b1', realDeps({ safety: async (f) => void (await createSnapshot(f, snapDir, 'before-operation')) }))
  assert.ok(out.project.branches)
  const names = readdirSync(snapDir)
  assert.equal(names.length, 1)
  assert.ok(!names.some((n) => n.endsWith('.label')) && !names.some((n) => n.includes(SECRET)))
})
