// check: oneoff owner=AU-mix-tools retire-after=AU-mix-tools-ui
// AU-mix-tools in-app check: Mix assistant under Mixer > Tools. With no analysis it says so honestly and shows no Apply/Undo. After
// feeding in-memory level analysis for the clip, a Level suggestion appears (preview), Apply is ONE undo step, Undo takes it back.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mix-tools-ui.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mix-tools')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE || '1280x800'
const app = await startFresh({ port: 9383, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const text = (sel) => app.ev(`return document.querySelector('${sel}')?.textContent?.trim() ?? null`)
const exists = (sel) => app.ev(`return !!document.querySelector('${sel}')`)
const disabled = (sel) => app.ev(`const e = document.querySelector('${sel}'); return e ? e.disabled === true || e.getAttribute('aria-disabled') === 'true' : null`)
const out = { size }
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await wait(500)
  await click('[data-testid="nm-create"]')
  await wait(2200)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 600)); return true`)

  out.panel = await exists('[data-testid="mix-assistant"]')
  out.noneText = await text('[data-testid="mix-assistant-none"]')
  out.applyBefore = await exists('[data-testid="mix-assistant-apply"]')
  out.undoBefore = await exists('[data-testid="mix-assistant-undo"]')
  out.hook = await app.ev(`return typeof window.__mmMixTools?.put === 'function'`)

  // Feed in-memory analysis: loudest hop -2 dBFS, so the Level suggestion lowers the fader to leave 6 dB (neutral).
  out.fed = await app.ev(`const h = window.__mmMixTools; const ids = h?.mediaIds?.() ?? [];
    ids.forEach((id) => h.put(id, { sampleRate: 48000, hopSize: 1024, rms: [-12, -2, -8, -14] }));
    await new Promise((r) => setTimeout(r, 500)); return ids.length`)
  out.steps = await app.ev(`return [...document.querySelectorAll('[data-testid^="mix-assistant-step-"]')].map((e) => e.textContent.trim())`)
  out.applyEnabled = (await disabled('[data-testid="mix-assistant-apply"]')) === false
  await app.ev(`document.querySelector('[data-testid="mix-assistant"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await app.shot(path.join(shotsDir, `mix-tools-preview-${size}.png`))

  await click('[data-testid="mix-assistant-apply"]')
  out.status = await text('[data-testid="mix-assistant-status"]')
  out.undoEnabled = (await disabled('[data-testid="mix-assistant-undo"]')) === false
  // M2: confirmation + Undo visible in the docked Tools pane without scrolling (inside the viewport and the scroll parent)
  out.visibleAfterApply = await app.ev(`const vis = (sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect();
      let p = e.parentElement; while (p && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
      const b = p ? p.getBoundingClientRect() : { top: 0, bottom: innerHeight };
      return r.top >= Math.max(0, b.top) && r.bottom <= Math.min(innerHeight, b.bottom) };
    return { status: vis('[data-testid="mix-assistant-status"]'), undo: vis('[data-testid="mix-assistant-undo"]') }`)
  await app.shot(path.join(shotsDir, `mix-tools-applied-${size}.png`))
  await click('[data-testid="mix-assistant-undo"]')
  out.statusAfterUndo = await text('[data-testid="mix-assistant-status"]')
  out.stepsAfterUndo = await app.ev(`return document.querySelectorAll('[data-testid^="mix-assistant-step-"]').length`)

  out.pass = {
    panelShown: out.panel === true,
    honestWhenNoAnalysis: /cannot run yet/i.test(out.noneText ?? '') && !/analyse the clips first/i.test(out.noneText ?? '') && out.applyBefore === false && out.undoBefore === false,
    hookUnderTestHooks: out.hook === true,
    suggestsLevel: out.steps.some((s) => /^Level · .+: .+ → .+ dB/.test(s)),
    appliedOneStep: /one step/.test(out.status ?? '') && /Ctrl\+Z/.test(out.status ?? '') && out.undoEnabled,
    visibleAfterApply: out.visibleAfterApply?.status === true && out.visibleAfterApply?.undo === true,
    undone: out.statusAfterUndo === 'Mix suggestions undone.' && out.stepsAfterUndo >= 1
  }
} catch (e) {
  out.error = String(e)
} finally {
  console.log(JSON.stringify(out, null, 1))
  await app.stop()
}
