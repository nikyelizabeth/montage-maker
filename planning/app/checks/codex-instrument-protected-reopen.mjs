// check: oneoff owner=codex-instrument-protected-reopen retire-after=never
// DAW-D8c 7c harness part. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-instrument-protected-reopen.mjs
// (or: node --import ./test/ts-hooks.mjs planning/app/checks/codex-instrument-protected-reopen.mjs)
// A real app + real protected project holding an instrument track and a MIDI clip: unlock, reopen, identical score, no plaintext on disk.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { writeFileSync } from 'node:fs'
await import('../../../test/ts-hooks.mjs') // so this runs under planning/hw.ps1 (plain node)
const { keyring } = await import('../../../src/main/keyring.ts')
const { sealProject, openEnvelope } = await import('../../../src/main/projectFile.ts')
const { buildInstrumentScore } = await import('../../../src/shared/music/instrumentScore.ts')
const { readMusic } = await import('../../../src/shared/music/model.ts')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const MARKERS = ['Zebra Lead 7731', 'zinst1', 'zclip1']
const scratch = path.join(tmpdir(), `mm-codex-instrument-reopen-${Date.now()}`)
mkdirSync(scratch, { recursive: true })
const app = await startFresh({ port: 9386, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
function scan(dir, hits = []) {
  let entries = []
  try { entries = readdirSync(dir) } catch { return hits }
  for (const name of entries) {
    const p = path.join(dir, name)
    let st; try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) { scan(p, hits); continue }
    if (st.size > 64 * 1024 * 1024) continue
    let buf; try { buf = readFileSync(p) } catch { continue }
    for (const m of MARKERS) if (buf.includes(Buffer.from(m))) hits.push(`${p}: ${m}`)
  }
  return hits
}
try {
  const file = await app.makeProject({ name: 'instrument-reopen', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'zinst1', type: 'instrument', name: 'Zebra Lead 7731', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'zclip1', trackId: 'zinst1', startTick: 0, lengthTicks: 1920, events: [{ id: 'zev1', tick: 0, channel: 0, type: 'program', value: 5 }], notes: [
      { id: 'zn1', tick: 0, duration: 480, channel: 0, pitch: 61, velocity: 100 },
      { id: 'zn2', tick: 480, duration: 480, channel: 0, pitch: 63, velocity: 90 }] }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  await app.open(file) // opened without the marker text; only the sealed envelope ever carries it
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const made = await keyring.create('project', 'Isolated-project-password-1!')
  const secret = Buffer.from(keyring.keyFor(made.record.id, 'project'))
  const envelope = JSON.stringify(sealProject(secret, made.record, project))
  writeFileSync(file, envelope)
  const before = buildInstrumentScore(music, 0, 48000 * 4)
  check('score builds for the instrument section', before.ok === true, before.reason)
  check('sealed file holds no readable track, clip or note text', !MARKERS.some((m) => envelope.includes(m)))

  const asked = await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)
  check('opening asks for the project password', !!asked?.locked)
  const unlocked = await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)
  check('project unlocks through the real app', unlocked?.protection?.id === made.record.id, unlocked?.error)
  await app.ev(`return await window.api.project.lock('${made.record.id}')`)
  const asked2 = await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)
  check('after a lock the project asks for its password again', !!asked2?.locked)
  const again = await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)
  check('lock then reopen works', again?.protection?.id === made.record.id, again?.error)
  await wait(500)

  const reopened = openEnvelope(secret, JSON.parse(readFileSync(file, 'utf8')))
  const read = readMusic(reopened.music)
  check('music section reads back ok', read.status === 'ok', read.status)
  const after = read.status === 'ok' ? buildInstrumentScore(read.section, 0, 48000 * 4) : null
  check('identical instrument score after reopen', JSON.stringify(after) === JSON.stringify(before))
  check('file on disk is still the protected envelope', JSON.parse(readFileSync(file, 'utf8')).record?.kind === 'project')

  await app.ev(`return await window.api.project.lock('${made.record.id}')`)
  const hits = [...scan(app.data), ...scan(scratch), ...scan(path.join(tmpdir(), 'montage-maker'))]
  check('no plaintext track/clip/note text in the profile data, scratch or TEMP app folders', hits.length === 0, hits.slice(0, 5))
  await app.shot(path.join(shotsDir, 'codex-instrument-protected-reopen.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'codex-instrument-protected-reopen-failure.png')).catch(() => {})
} finally { await app.stop(); keyring.lockAll(); keyring.setKdf(null) }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
