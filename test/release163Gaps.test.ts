// 1.6.3 QA gaps: an unused notes/markers/keyframes/speed feature leaves the export unchanged; protected projects
// carrying them are never plaintext on disk; a file that uses them is stamped so a 1.6.2 build won't save over it.
import assert from 'node:assert/strict'
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { Keyring } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, sealProject } from '../src/main/projectFile'
import { sceneGraph } from '../src/main/sceneGraph'
import { segmentKey, segmentPicture } from '../src/main/segmentGraph'
import type { Look } from '../src/main/graphs'
import { KNOWN_FEATURES, deriveRequires, newerFileReason, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import type { Arrangement } from '../src/shared/montage/model'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'
import { scenePlans } from './sceneFixture'

const empties = (p: Project): Project => ({
  ...p,
  notes: '',
  arrangement: {
    ...p.arrangement,
    markers: [],
    scenes: p.arrangement.scenes.map((s) => ({
      ...s,
      panels: s.panels.map((pn) => ({ ...pn, kf: {}, clips: pn.clips.map((c) => ({ ...c, kf: {}, speed: 1 })) }))
    }))
  }
})

const look: Look = { cw: 960, ch: 540, fit: 'contain', focusX: 0.5, focusY: 0.5, letterbox: 'color', background: '#000000' }

function graphs(decorate?: (p: Project) => Project): unknown {
  const out: unknown[] = []
  for (const [templates, panels] of [[['2x1'], 2], [['2x2'], 4]] as const) {
    const { project, plans, files } = scenePlans({}, [...templates], panels, decorate)
    const s = { ...DEFAULT_RENDER_SETTINGS, ...project.render }
    plans.forEach((plan, i) => {
      out.push(sceneGraph(plan, files[i], project.render))
      for (const lane of plan.timeline.lanes)
        for (const clip of lane.clips) {
          const frames = Math.max(1, Math.round(clip.duration * s.fps))
          out.push(segmentKey(clip, frames, frames, s, look, 'sig', ''))
          if (clip.item) out.push(segmentPicture({ clip, look, play: frames, skip: 0, lead: 0 }, s.fps, () => ''))
        }
    })
  }
  return out
}

test('golden: empty keyframes, markers, notes and speed 1 give the same segment graphs and cache keys as a plain project', () => {
  const plain = graphs()
  assert.ok((plain as unknown[]).length > 10)
  assert.deepEqual(graphs(empties), plain)
})

test('golden: normalizing a project with those empty values equals the plain one, and stamps nothing', () => {
  const { project } = scenePlans({}, ['2x1'], 2)
  const dirty = normalizeProject(empties(project) as never)
  const clean = normalizeProject(project as never)
  // Speed 1 is a legal stored value (kept), everything else empty is dropped.
  assert.equal(dirty.notes, undefined)
  assert.equal(dirty.arrangement.markers, undefined)
  assert.deepEqual(deriveRequires(dirty), [])
  assert.deepEqual(withRequires(dirty).requires, undefined)
  assert.deepEqual(
    JSON.parse(JSON.stringify(dirty.arrangement.scenes.map((s) => s.panels.map((p) => p.clips.map((c) => ({ ...c, speed: undefined })))))),
    JSON.parse(JSON.stringify(clean.arrangement.scenes.map((s) => s.panels.map((p) => p.clips.map((c) => ({ ...c, speed: undefined }))))))
  )
})

// ---------- protected project on disk ----------

const FAST = { N: 1024, r: 8, p: 1 }
const SECRETS = ['Quokka private note 4417', 'Marker called Walrus 9921', 'zebra-keyframe-clip-id']

function secretProject(): Project {
  const { project } = scenePlans({}, ['2x1'], 2)
  const a: Arrangement = JSON.parse(JSON.stringify(project.arrangement))
  const clip = a.scenes[0].panels[0].clips[0]
  clip.id = SECRETS[2]
  clip.kf = { scale: [{ t: 0, v: 1, e: { k: 'linear' } }, { t: 1, v: 1.5, e: { k: 'linear' } }] }
  clip.speed = 2
  a.markers = [{ id: 'mk1', t: 1, name: SECRETS[1], color: '#f5a524' }]
  return withRequires({ ...project, notes: SECRETS[0], arrangement: a })
}

test('a protected project with notes, markers and keyframes is not plaintext in the file, the autosave or a backup copy', async () => {
  const ring = new Keyring()
  ring.setKdf(FAST)
  const { record } = await ring.create('project', 'project pass 01', { recovery: true })
  const key = ring.keyFor(record.id)!
  const value = secretProject()
  assert.deepEqual(value.requires, ['notes', 'markers', 'keyframes', 'speed'])
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-163-'))
  try {
    const file = path.join(dir, 'p.montage')
    // Same serialisations as projects.ts: the file (writeEnvelope), the autosave (writeSession) and a backup (raw copy of the file).
    await writeAtomic(file, JSON.stringify(sealProject(key, record, value), null, 2))
    const session = path.join(dir, 'session.json')
    await writeAtomic(session, JSON.stringify({ version: 3, sealed: sealProject(key, record, { version: 3, project: value, filePath: file, dirty: true }) }))
    const backup = path.join(dir, 'backup.json')
    await copyFile(file, backup)
    for (const f of [file, session, backup]) {
      const text = await readFile(f, 'utf8')
      for (const secret of [...SECRETS, 'notes', 'markers', 'keyframes', 'Quokka', 'Walrus', '"kf"', '"speed"']) assert.ok(!text.includes(secret), `${path.basename(f)} leaks ${secret}`)
    }
    const env = JSON.parse(await readFile(file, 'utf8'))
    assert.ok(isProtectedEnvelope(env))
    assert.deepEqual(openEnvelope(key, env), value)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ---------- feature stamp ----------

test('files using notes, markers, keyframes or speed are stamped; a build that does not know them refuses to save over', () => {
  for (const f of ['notes', 'markers', 'keyframes', 'speed']) assert.ok(KNOWN_FEATURES.includes(f), f)
  const { project } = scenePlans({}, ['2x1'], 2)
  assert.deepEqual(deriveRequires(project), [])
  const one = (patch: (a: Arrangement) => void, extra: Partial<Project> = {}): string[] => {
    const a: Arrangement = JSON.parse(JSON.stringify(project.arrangement))
    patch(a)
    return deriveRequires({ ...project, ...extra, arrangement: a })
  }
  assert.deepEqual(one(() => {}, { notes: 'x' }), ['notes'])
  assert.deepEqual(one((a) => (a.markers = [{ id: 'm', t: 0, name: '', color: '#000000' }])), ['markers'])
  assert.deepEqual(one((a) => (a.scenes[0].panels[0].clips[0].kf = { x: [{ t: 0, v: 0, e: { k: 'linear' } }] })), ['keyframes'])
  assert.deepEqual(one((a) => (a.scenes[0].panels[0].kf = { opacity: [{ t: 0, v: 1, e: { k: 'linear' } }] })), ['keyframes'])
  assert.deepEqual(one((a) => (a.scenes[0].panels[0].clips[0].reverse = true)), ['speed'])
  assert.deepEqual(one((a) => (a.scenes[0].panels[0].clips[0].speed = 2)), ['speed'])
  assert.deepEqual(one((a) => (a.scenes[0].panels[0].clips[0].speed = 1)), [])

  // Written by this build: the stamp is in the file. A 1.6.2 build knows none of the four (KNOWN_FEATURES was empty).
  const saved = JSON.parse(JSON.stringify(withRequires({ ...project, notes: 'plan' })))
  assert.deepEqual(saved.requires, ['notes'])
  assert.equal(newerFileReason(saved), null) // this build may save over it
  const known162: string[] = []
  assert.ok((saved.requires as string[]).some((f) => !known162.includes(f))) // an old build sees an unknown feature and refuses
  assert.match(newerFileReason({ ...saved, requires: ['notes', 'hologram'] }) ?? '', /hologram/)
  // Recomputed on every save: removing the notes drops the stamp.
  assert.equal(withRequires({ ...withRequires({ ...project, notes: 'plan' }), notes: '' }).requires, undefined)
  // A file read back keeps its stamp through normalizeProject (it is rewritten on save).
  assert.deepEqual(normalizeProject(saved).requires, ['notes'])
})
