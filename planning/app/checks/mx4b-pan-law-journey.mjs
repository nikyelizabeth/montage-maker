// check: oneoff owner=mx4b-pan-law-journey retire-after=never
// MX-4b cp2 journey proof of the project pan law, real app, isolated data: new music project + a MONO tone clip, Save, Mix as WAV at the
// default law (A), set -6 dB on the Mixer master strip, Mix as WAV (B: must differ from A), Undo (C: byte-identical to A = a project that
// never had a law exports as before), Redo, Save, restart and reopen (law still -6, export D byte-identical to B), then protect the
// project with its own password and reopen through the real unlock dialog (law still -6, export is ONLY an encrypted .mmenc, no plain
// panLawDb on disk).
// Run via planning/hw.ps1 check planning/app/checks/mx4b-pan-law-journey.mjs after `npm run build`.
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
import { writeFileSync, mkdtempSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'

const PW = 'Isolated-project-password-1!'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mx4b-'))
const wav = path.join(scratch, 'mono.wav')
const file = path.join(scratch, 'mx4b.montage.json')
const outWav = path.join(scratch, 'Pan mix.wav')
const sr = 48000
{
  const frames = sr * 3
  const buf = Buffer.alloc(44 + frames * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 2, 40)
  for (let i = 0; i < frames; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767), 44 + i * 2)
  writeFileSync(wav, buf)
}
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16)

const out = {}
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: outWav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const keyOn = (sel, k, extra = '', ms = 700) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('no focus target for key ' + ${JSON.stringify(k)})
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const law = () => app.ev(`return document.querySelector('[data-testid="mixer-pan-law"]')?.value ?? null`)
const setLaw = (v) => app.ev(`const s = document.querySelector('[data-testid="mixer-pan-law"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '${v}'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return s.value`)
const encFiles = () => readdirSync(scratch).filter((n) => n.endsWith('.mmenc')).map((n) => ({ n, size: statSync(path.join(scratch, n)).size }))
const renderMix = async () => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as WAV')); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await click('[data-testid="render-start"]', 9000)
  const jobs = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status)`)
  return jobs[jobs.length - 1] ?? null
}
const wavNow = () => (existsSync(outWav) ? sha(outWav) : null)
const reopen = async (unlock) => {
  const opening = app.open(file, { music: true }).then(() => 'opened', (e) => 'open-error ' + String(e).slice(0, 200))
  if (unlock) {
    let filled = false
    for (let i = 0; i < 60 && !filled; i++) {
      await wait(500)
      filled = await app.ev(`
        const input = document.querySelector('#proj-unlock-form input')
        if (!input) return false
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(PW)})
        input.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((r) => setTimeout(r, 300))
        document.querySelector('button[form="proj-unlock-form"]').click()
        return true`, 20000).catch(() => false)
    }
    out.unlockDialogSeen = filled
  }
  const r = await opening
  await wait(2500)
  return r
}
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'mx4b', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const pitches = [60, 64, 67, 72, 67, 64, 60, 55]
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = { ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0.5, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: pitches.map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] } }
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  out.saved = existsSync(file)
  out.defaultLaw = await law()
  out.jobA = await renderMix(); const A = wavNow()
  out.setLaw = await setLaw('-6')
  out.jobB = await renderMix(); const B = wavNow()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, code: "KeyZ"', 900)
  out.lawAfterUndo = await law()
  out.jobC = await renderMix(); const C = wavNow()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, shiftKey: true, code: "KeyZ"', 900)
  out.lawAfterRedo = await law()
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.panLawOnDiskPlain = readFileSync(file, 'utf8').includes('"panLawDb":-6') || /"panLawDb":\s*-6/.test(readFileSync(file, 'utf8'))
  out.open1 = await reopen(false)
  out.lawAfterReopen = await law()
  out.jobD = await renderMix(); const D = wavNow()
  out.hashes = { A, B, C, D }
  // protected profile: seal with its own password, reopen through the unlock dialog
  out.protect = await app.ev(`const r = await window.api.project.protect(${JSON.stringify(PW)}, false, ${JSON.stringify(file)}); return r?.record ? { ok: true } : r`, 120000)
  await wait(1500)
  const disk = readFileSync(file, 'utf8')
  out.sealedOnDisk = (() => { try { return JSON.parse(disk).record?.kind === 'project' } catch { return false } })()
  out.plainPanLawAfterProtect = disk.includes('panLawDb')
  out.open2 = await reopen(true)
  out.lawAfterProtectedReopen = await law()
  const before = existsSync(outWav) ? statSync(outWav).mtimeMs : 0
  out.jobE = await renderMix()
  out.encAfterProtectedRender = encFiles()
  out.plainWavRewritten = existsSync(outWav) && statSync(outWav).mtimeMs !== before
  out.pass = {
    defaultIsMinus3: out.defaultLaw === '-3',
    renderedAll: [out.jobA, out.jobB, out.jobC, out.jobD].every((s) => s === 'done' || s === 'completed' || s === 'succeeded'),
    minus6Differs: !!A && !!B && A !== B,
    undoByteIdenticalToDefault: !!A && A === C && out.lawAfterUndo === '-3',
    redoMinus6: out.lawAfterRedo === '-6',
    reopenKeepsLaw: out.lawAfterReopen === '-6' && !!B && B === D,
    sealed: out.sealedOnDisk && out.plainPanLawAfterProtect === false && out.unlockDialogSeen === true,
    protectedKeepsLaw: out.lawAfterProtectedReopen === '-6',
    protectedExportEncryptedOnly: out.encAfterProtectedRender.length >= 1 && out.plainWavRewritten === false
  }
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
