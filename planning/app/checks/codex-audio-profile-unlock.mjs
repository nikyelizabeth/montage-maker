// check: oneoff owner=codex-audio-profile-unlock retire-after=never
// Run with: node --import ./test/ts-hooks.mjs planning/app/checks/codex-audio-profile-unlock.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { keyring } from '../../../src/main/keyring.ts'
import { sealProject, openEnvelope } from '../../../src/main/projectFile.ts'
import { decryptChunked, parseHeader } from '../../../src/main/chunked.ts'
import { emptyMusicSection, applyMusicCommand } from '../../../src/shared/music/model.ts'

const scratch = path.join(tmpdir(), `mm-codex-audio-profile-${Date.now()}`)
mkdirSync(scratch, { recursive: true })
const output = path.join(scratch, 'protected-mix.wav')
const app = await startFresh({ port: 9385, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: output } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
async function poll(body, timeout = 15000) {
  for (const end = Date.now() + timeout; Date.now() < end;) { const value = await app.ev(body); if (value) return value; await wait(200) }
  return null
}
try {
  const file = await app.makeProject({ name: 'locked-audio-project', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const source = path.join(scratch, 'original.wav')
  const wav = Buffer.alloc(44 + 4800 * 4)
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22)
  wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(192000, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34)
  wav.write('data', 36); wav.writeUInt32LE(wav.length - 44, 40)
  for (let i = 44; i < wav.length; i += 2) wav.writeInt16LE((i * 7919 % 50000) - 25000, i)
  writeFileSync(source, wav)
  const managed = path.join(app.data, 'recordings', 'media')
  mkdirSync(managed, { recursive: true })
  writeFileSync(path.join(managed, 'profile-original.wav'), wav)
  let music = emptyMusicSection()
  const track = applyMusicCommand(music, { op: 'addTrack', id: 'track', name: 'Track', type: 'audio' }); if (!track.ok) throw Error(track.reason)
  music = track.section
  const clip = applyMusicCommand(music, { op: 'addClip', trackId: 'track', clip: { id: 'clip', media: { kind: 'music', id: 'original' }, start: 0, length: 4800 }, source: { id: 'original', ref: source, name: 'Original', duration: 0.1, channels: 2, sampleRate: 48000 } }); if (!clip.ok) throw Error(clip.reason)
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = clip.section
  writeFileSync(file, JSON.stringify(project))
  await app.open(file)
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  const made = await keyring.create('project', 'Isolated-project-password-1!')
  const secret = Buffer.from(keyring.keyFor(made.record.id, 'project'))
  const envelope = JSON.stringify(sealProject(secret, made.record, project))
  writeFileSync(file, envelope)
  check('the locked fixture is a valid independently protected project', JSON.parse(envelope).record.kind === 'project')
  const setup = await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`)
  check('isolated profile lock enabled', setup?.ok, setup?.error)
  const encrypted = await app.ev(`return await window.api.security.setEncrypted('7391', true)`)
  check('profile encryption enabled', encrypted?.ok, encrypted?.error)
  const pending = await poll(`return (await window.api.project.pendingAudioProjects(null)) > 0`)
  check('the locked project stays on the durable pending list', !!pending)
  check('profile protection leaves the locked project bytes intact', readFileSync(file, 'utf8') === envelope)
  check('the pending list is encrypted on disk', readFileSync(path.join(app.data, 'protected-audio', '0'.repeat(32), 'pending-projects.mmenc')).subarray(0, 6).toString() === 'MMENC2')
  const asked = await app.ev(`return await window.api.openRecent(${JSON.stringify(file)})`)
  check('opening the file asks for its own password', !!asked?.locked)
  const unlocked = await app.ev(`return await window.api.project.unlockFile(${JSON.stringify(file)}, 'Isolated-project-password-1!')`)
  check('the project unlocks through its project-kind key', unlocked?.protection?.id === made.record.id, unlocked?.error)
  const migrated = await poll(`const originals = await window.api.project.audioOriginals('${made.record.id}'); return originals.find((x) => x.ref.startsWith('mmaudio:')) ?? null`)
  check('deferred migration resumes after project unlock', !!migrated?.ref)
  check('the pending entry clears after successful migration', !!await poll(`return (await window.api.project.pendingAudioProjects(null)) === 0`))
  const protectedProject = openEnvelope(secret, JSON.parse(readFileSync(file, 'utf8')))
  check('the saved project now references its own encrypted source', protectedProject.music.sources[0].ref.startsWith(`mmaudio:${made.record.id}:`))
  const removal = await app.ev(`try { return await window.api.project.unprotect(${JSON.stringify(made.record)}, 'Isolated-project-password-1!', ${JSON.stringify(file)}) } catch (error) { return { refused: String(error) } }`)
  check('password removal keeps the only wrapped audio key', !!removal?.refused?.includes('key is not lost'), removal?.error)
  const noLock = await app.ev(`return await window.api.security.setPrimary('7391', 'off', '')`)
  check('removing the profile lock cannot destroy encrypted audio keys', noLock?.ok === false && /key is not lost/.test(noLock?.error ?? ''), noLock?.error)
  const ref = protectedProject.music.sources[0].ref
  const render = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(protectedProject.music)}, { 'music:original': ${JSON.stringify(ref)} }, { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 32, dither: 'none' })`)
  check('protected offline mix starts', render?.ok === true, render?.error)
  const finished = render?.id && await poll(`const job = (await window.api.jobs.list()).find((x) => x.id === '${render.id}'); return job && ['done','failed','cancelled'].includes(job.status) ? job : null`)
  check('protected offline mix finishes with no missing source', finished?.status === 'done', finished?.error)
  const sealed = readFileSync(output + '.mmenc')
  check('mix output and partials never use a plaintext WAV', !existsSync(output) && !existsSync(output + '.mmenc.part') && parseHeader(sealed).domain.toString('hex') === made.record.id)
  const mixed = decryptChunked(secret, sealed)
  const at = mixed.indexOf(Buffer.from('data')) + 8
  let exact = mixed.subarray(0, 4).toString() === 'RIFF'
  for (let i = 0; i < 512 && exact; i++) exact = mixed.readFloatLE(at + i * 4) === wav.readInt16LE(44 + i * 2) / 32768
  check('encrypted mix decrypts to the exact real source samples', exact)
  await app.ev(`return await window.api.project.lock('${made.record.id}')`)
  const peaks = await app.ev(`return await window.api.audio.playback.peaks(${JSON.stringify(ref)}, 'original', 2, 48000)`)
  check('a project lock refuses the protected source without falling back to the original', peaks?.ok === false, peaks?.error)
  check('all unencrypted originals remain intact without confirmation', readFileSync(source).equals(wav))
  await app.shot(path.join(shotsDir, 'codex-audio-profile-unlock.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'codex-audio-profile-unlock-failure.png')).catch(() => {})
} finally { await app.stop(); keyring.lockAll(); keyring.setKdf(null) }
console.log(`${results.filter((result) => result.pass).length}/${results.length} passed`)
process.exit(results.every((result) => result.pass) ? 0 : 1)
