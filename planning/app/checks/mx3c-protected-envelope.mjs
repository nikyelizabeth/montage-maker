// check: oneoff owner=mx3c-protected-envelope retire-after=never
// MX-3c protected-profile proof of the clip gain envelope: new music project + 6 s tone clip, Alt+click draws an envelope, Ctrl+S saves,
// the project is then protected with its own password (project:protect seals the saved file), Mix as WAV renders (must produce ONLY an
// encrypted .mmenc), the app restarts and reopens the sealed file through the real unlock dialog: envelope points identical, the file on
// disk holds no plain `gainEnv`, a second render has the same size as the first (the encrypted file is not compared byte by byte: the
// nonce differs), Remove / Undo / Redo give null / "2" / null.
// Run via planning/hw.ps1 check planning/app/checks/mx3c-protected-envelope.mjs after `npm run build`.
import { startFresh, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PW = 'Isolated-project-password-1!'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mx3c-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'mx3c.montage.json')
const outWav = path.join(scratch, 'Env mix.wav')
const sr = 48000
{
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: outWav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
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
const envPoints = () => app.ev(`return document.querySelector('[data-testid="clip-envelope"]')?.dataset.points ?? null`)
const encFiles = () => readdirSync(scratch).filter((n) => n.endsWith('.mmenc')).map((n) => ({ n, size: statSync(path.join(scratch, n)).size }))
const renderMix = async () => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as WAV')); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await click('[data-testid="render-start"]', 9000)
  return app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ status: x.status, error: x.error ?? null }))`)
}
const selectClip = () => app.ev(`
  const el = document.querySelector('[data-testid="music-clip"]')
  const r = el.getBoundingClientRect()
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
  await new Promise((r) => setTimeout(r, 500)); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  await selectClip()
  await app.ev(`
    const w = document.querySelector('[data-testid="clip-wave"]')
    const r = w.getBoundingClientRect()
    const p = { bubbles: true, cancelable: true, button: 0, altKey: true, isPrimary: true, pointerId: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.4 }
    w.dispatchEvent(new PointerEvent('pointerdown', p)); w.dispatchEvent(new PointerEvent('pointerup', p))
    await new Promise((r) => setTimeout(r, 800)); return true`)
  out.pointsDrawn = await envPoints()
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  out.plainBeforeProtect = existsSync(file) ? readFileSync(file, 'utf8').includes('gainEnv') : null
  out.protect = await app.ev(`const r = await window.api.project.protect(${JSON.stringify(PW)}, false, ${JSON.stringify(file)}); return r?.record ? { ok: true, id: r.record.id } : r`, 120000)
  await wait(1500)
  const disk = readFileSync(file, 'utf8')
  out.sealedOnDisk = (() => { try { return JSON.parse(disk).record?.kind === 'project' } catch { return false } })()
  out.plainGainEnvOnDisk = disk.includes('gainEnv')
  out.pointsAfterProtect = await envPoints()
  out.jobs1 = await renderMix()
  out.enc1 = encFiles()
  out.plainWav1 = existsSync(outWav)
  // restart and reopen the sealed file through the real unlock dialog
  const opening = app.open(file, { music: true }).then(() => 'opened', (e) => 'open-error ' + String(e).slice(0, 200))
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
  out.open = await opening
  await wait(2500)
  out.pointsAfterReopen = await envPoints()
  out.jobs2 = await renderMix()
  out.enc2 = encFiles()
  out.plainWav2 = existsSync(outWav)
  const a = out.enc1[0], b = out.enc2[0]
  out.rendersSameSize = !!a && !!b && out.enc2.length >= 1 && a.size === b.size
  await selectClip()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  await click('[data-testid="insp-clip-envelope-remove"]', 800)
  out.pointsAfterRemove = await envPoints()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, code: "KeyZ"', 900)
  out.pointsAfterUndo = await envPoints()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, shiftKey: true, code: "KeyZ"', 900)
  out.pointsAfterRedo = await envPoints()
  out.finalPlainGainEnvOnDisk = readFileSync(file, 'utf8').includes('gainEnv')
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
