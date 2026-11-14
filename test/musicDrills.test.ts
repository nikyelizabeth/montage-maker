// DAW-B10c failure drills that need no native service: corrupt music section, newer music version, crash between edits
// (autosave recovery) and the device-unplugged decision. The drills that need the real service are in
// test/native/musicDrillsNative.test.ts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { writeAtomic } from '../src/main/atomic'
import { normalizeProject, normalizeSession } from '../src/shared/montage/migrate'
import { applyMusicCommand, MUSIC_VERSION, musicEditBlock, readMusic, type MusicSection } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'
import { decideAuthority, deviceHealthFrom, NOTICE_DEVICE_LOST } from '../src/shared/music/transportAuthority'
import { emptyProject } from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

function projectWith(music: unknown): Project {
  return { ...emptyProject(DEFAULT_RENDER_SETTINGS), music: music as Project['music'] }
}

test('corrupt music section: the project opens, the raw data is kept, music editing is off with a notice', async () => {
  const good = starterMusicSection({ bpm: 100 })
  const broken = clone(good) as unknown as Record<string, unknown>
  broken['sampleRate'] = 12345 // fails the model check
  broken['futureKey'] = { keep: 'me' }
  assert.equal(readMusic(broken).status, 'corrupt')

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-drill-corrupt-'))
  try {
    const file = path.join(dir, 'p.montage')
    await writeAtomic(file, JSON.stringify(projectWith(broken)))
    const opened = normalizeProject(JSON.parse(fs.readFileSync(file, 'utf8')))
    assert.deepEqual(opened.music, broken, 'the corrupt section is carried through open unchanged')
    const r = readMusic(opened.music)
    assert.equal(r.status, 'corrupt')
    assert.match(musicEditBlock(opened.music) ?? '', /kept unchanged/)
    // Editing is refused with the notice, and never changes the stored value.
    const before = JSON.stringify(opened.music)
    const edit = applyMusicCommand(opened.music, { op: 'setMaster', gainDb: -3 })
    assert.equal(edit.ok, false)
    assert.equal(JSON.stringify(opened.music), before)
    // Saving the opened project again keeps the raw bytes of the section.
    const again = normalizeProject(JSON.parse(JSON.stringify(opened)))
    assert.deepEqual(again.music, broken)
    // A non-object and a bad version are also kept, not dropped.
    for (const junk of [{ version: 'x', tracks: [] }, { version: 0 }, { version: 1.5 }]) {
      assert.equal(readMusic(junk).status, 'corrupt')
      assert.deepEqual(normalizeProject(clone(projectWith(junk))).music, junk)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('newer music version: read-only notice, data kept byte for byte, no command runs', () => {
  const newer = { ...clone(starterMusicSection()), version: MUSIC_VERSION + 1, shinyNewField: { a: [1, 2, 3] } }
  const r = readMusic(newer)
  assert.equal(r.status, 'newer')
  assert.match(musicEditBlock(newer) ?? '', /newer version.*read-only/)
  const p = normalizeProject(clone(projectWith(newer)))
  assert.deepEqual(p.music, newer, 'open keeps the newer section unchanged')
  assert.equal(applyMusicCommand(p.music, { op: 'setMaster', gainDb: -3 }).ok, false)
  assert.deepEqual(normalizeProject(clone(p)).music, newer, 'a second round trip is identical')
})

test('crash between edits: the autosave holds the last edit, the saved file is still the older state', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-drill-autosave-'))
  try {
    const saved = starterMusicSection({ bpm: 120 })
    const projectFile = path.join(dir, 'song.montage')
    await writeAtomic(projectFile, JSON.stringify(projectWith(saved)))

    // The user edits (fader, then pan on the first track); the window autosaves after each edit; then the app dies.
    const t1 = saved.tracks[0]!.id
    let live: MusicSection = saved
    const sessionFile = path.join(dir, 'session.json')
    for (const cmd of [{ op: 'setTrack', id: t1, gainDb: -4.5 }, { op: 'setTrack', id: t1, pan: 0.25 }, { op: 'setMaster', gainDb: -2 }] as const) {
      const r = applyMusicCommand(live, cmd)
      assert.ok(r.ok, r.ok ? '' : r.reason)
      live = r.section
      const session = { version: 3, project: projectWith(live), filePath: projectFile, dirty: true, savedAt: Date.now() }
      await writeAtomic(sessionFile, JSON.stringify(session)) // the same atomic write the app uses for the session
    }
    // ---- crash: everything in memory is gone. Next start reads the session and the file.
    const recovered = normalizeSession(JSON.parse(fs.readFileSync(sessionFile, 'utf8')), DEFAULT_RENDER_SETTINGS)
    assert.ok(recovered)
    assert.equal(recovered.dirty, true, 'offered as unsaved work')
    assert.equal(recovered.filePath, projectFile)
    const rm = readMusic(recovered.project.music)
    assert.equal(rm.status, 'ok')
    assert.deepEqual((rm as { section: MusicSection }).section, live, 'every music edit up to the crash is restored')
    const track = (rm as { section: MusicSection }).section.tracks[0]!
    assert.deepEqual([track.gainDb, track.pan], [-4.5, 0.25])
    // The file on disk was never half-written and is still the last saved state.
    const onDisk = normalizeProject(JSON.parse(fs.readFileSync(projectFile, 'utf8')))
    assert.deepEqual(onDisk.music, saved)
    assert.deepEqual(fs.readdirSync(dir).filter((n) => n.endsWith('.tmp') || n.endsWith('.part')), [], 'no temp files left by the atomic writes')

    // A torn autosave (power cut mid-write of a NON-atomic copy) must not break start: unreadable means no recovery, file stays.
    fs.writeFileSync(sessionFile, '{"version":3,"project":{"mus')
    let torn: unknown = 'unset'
    try { torn = normalizeSession(JSON.parse(fs.readFileSync(sessionFile, 'utf8')), DEFAULT_RENDER_SETTINGS) } catch { torn = null }
    assert.equal(torn, null)
    assert.deepEqual(normalizeProject(JSON.parse(fs.readFileSync(projectFile, 'utf8'))).music, saved)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('device unplugged: playback stays on the service clock, silent, with a notice; sound returns when it is back', () => {
  // The service reports clockSource 'null' after the device went away (native: test/native/audioServiceNative.test.ts).
  assert.equal(deviceHealthFrom({ clockSource: 'null' }, true), 'lost')
  const lost = decideAuthority({ kind: 'music', service: 'ready', device: deviceHealthFrom({ clockSource: 'null' }, true) })
  assert.deepEqual([lost.master, lost.clockSource, lost.silent, lost.notice, lost.startService], ['audio-service', 'null', true, NOTICE_DEVICE_LOST, false])
  const back = decideAuthority({ kind: 'music', service: 'ready', device: deviceHealthFrom({ clockSource: 'device' }, true) })
  assert.deepEqual([back.clockSource, back.silent, back.notice], ['device', false, null])
  // The same for a combined project, and video-only never gets a music notice.
  assert.equal(decideAuthority({ kind: 'combined', service: 'ready', device: 'lost' }).notice, NOTICE_DEVICE_LOST)
  assert.equal(decideAuthority({ kind: 'video-only', service: 'idle', device: 'lost' }).notice, null)
})
