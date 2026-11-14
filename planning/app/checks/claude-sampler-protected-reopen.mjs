// check: oneoff owner=claude-sampler-protected-reopen retire-after=never
// DAW-D11b cp3. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-sampler-protected-reopen.mjs
// A real protected project holding a relinked sampler plan (zone -> registered source): unlock, lock, reopen, identical sampler plan,
// and no plaintext track name / sample name / zone source id in the isolated profile data, scratch or TEMP app folders.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { keyring } = await import('../../../src/main/keyring.ts')
const { sealProject, openEnvelope } = await import('../../../src/main/projectFile.ts')
const { readMusic } = await import('../../../src/shared/music/model.ts')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { samplerFromInstrument } = await import('../../../src/shared/music/instrumentSampler.ts')

const SRC_ID = 'zsrc-7731-relinked'
const MARKERS = ['Zebra Sampler 7731', 'zebra-sample-7731', SRC_ID, 'zclip1']
const scratch = path.join(tmpdir(), `mm-claude-sampler-reopen-${Date.now()}`)
mkdirSync(scratch, { recursive: true })
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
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
  const file = await app.makeProject({ name: 'sampler-reopen', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    sources: [{ id: SRC_ID, ref: path.join(scratch, 'zebra-sample-7731.wav'), name: 'zebra-sample-7731.wav', duration: 1, channels: 1, sampleRate: 48000 }],
    tracks: [...start.tracks, { id: 'zinst1', type: 'midi', name: 'Zebra Sampler 7731', gainDb: 0, pan: 0, mute: false, solo: false,
      instrument: { preset: 'builtin.init', sampler: { voices: 8, zones: [{ media: SRC_ID, rootNote: 60, lowNote: 0, highNote: 127 }] } } }],
    midi: { formatVersion: 1, clips: [{ id: 'zclip1', trackId: 'zinst1', startTick: 0, lengthTicks: 1920, events: [], notes: [{ id: 'zn1', tick: 0, duration: 480, channel: 0, pitch: 61, velocity: 100 }] }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  await app.open(file)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const made = await keyring.create('project', 'Isolated-project-password-1!')
  const secret = Buffer.from(keyring.keyFor(made.record.id, 'project'))
  const envelope = JSON.stringify(sealProject(secret, made.record, project))
  writeFileSync(file, envelope)
  check('sealed file holds no readable track, sample or source text', !MARKERS.some((m) => envelope.includes(m)))

  const asked = await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)
  check('opening asks for the project password', !!asked?.locked)
  const unlocked = await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)
  check('project unlocks through the real app', unlocked?.protection?.id === made.record.id, unlocked?.error)
  await wait(800)
  const live = unlocked?.project?.music?.tracks?.find((t) => t.id === 'zinst1')?.instrument?.sampler
  check('the unlocked project keeps the sampler plan', live?.zones?.[0]?.media === SRC_ID && live.voices === 8, { keys: Object.keys(unlocked ?? {}), live })
  await app.ev(`return await window.api.project.lock('${made.record.id}')`)
  const asked2 = await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)
  check('after a lock the project asks for its password again', !!asked2?.locked)
  const again = await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)
  check('lock then reopen works', again?.protection?.id === made.record.id, again?.error)

  const read = readMusic(openEnvelope(secret, JSON.parse(readFileSync(file, 'utf8'))).music)
  const plan = read.status === 'ok' ? samplerFromInstrument(read.section.tracks.find((t) => t.id === 'zinst1')?.instrument) : null
  check('the file on disk reads back with the same sampler plan', read.status === 'ok' && plan?.zones?.[0]?.media === SRC_ID && read.section.sources?.length === 1, plan)
  check('file on disk is still the protected envelope', JSON.parse(readFileSync(file, 'utf8')).record?.kind === 'project')

  await app.ev(`return await window.api.project.lock('${made.record.id}')`)
  const hits = [...scan(app.data), ...scan(scratch), ...scan(path.join(tmpdir(), 'montage-maker'))]
  check('no plaintext track/sample/source text in the profile data, scratch or TEMP app folders', hits.length === 0, hits.slice(0, 5))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'claude-sampler-protected-reopen-failure.png')).catch(() => {})
} finally { await app.stop(); keyring.lockAll(); keyring.setKdf(null) }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
