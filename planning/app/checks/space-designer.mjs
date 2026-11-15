// check: regression owner=FEATURE-acoustic-space-designer-ui retire-after=never
// Acoustic Space Designer in "Effects on <track>": a convolution reverb's IR panel → Measure a room… → Level check (1 s sweep,
// verdict) → Sweep (3 s) → Result (peak overview, Reverse = live preview from main) → name → Save space. The "room" is the
// null test device with a simulated 10 ms cable (audio:debugNull loopbackDelayFrames), so the measurement is real end to end
// (native sweep, round-trip capture, deconvolution in main); real hardware is not used here. After Save the reverb plays the
// space (picker shows it, readout names it), and the undo step is "Save space". Shots: every step in all themes (all-themes
// gate). Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/space-designer.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-space-designer')
mkdirSync(dir, { recursive: true })

/** 16-bit stereo WAV, 2 s of a quiet tone: the clip that makes the track the reverb sits on. */
function toneWav(file) {
  const sr = 48000, frames = sr * 2, bpf = 4
  const buf = Buffer.alloc(44 + frames * bpf)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * bpf, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * bpf, 28); buf.writeUInt16LE(bpf, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * bpf, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin(i * 0.05) * 6000); buf.writeInt16LE(v, 44 + i * bpf); buf.writeInt16LE(v, 46 + i * bpf) }
  writeFileSync(file, buf)
}
const clip = path.join(dir, 'Guitar take.wav')
toneWav(clip)

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const tag = 'space-designer'

// wizard + panel state; `inside` = the dialog fits the window (taskbar-safe)
const state = `const d = document.querySelector('.space-designer'); const t = (s) => document.querySelector(s)?.textContent?.trim() ?? null;
  const r = d?.getBoundingClientRect(); const sel = document.querySelector('[data-testid="conv-ir-space"]');
  return { open: !!d, step: ['level', 'sweep', 'result'].find((s) => document.querySelector('[data-testid="space-step-' + s + '"]')) ?? null,
    edges: r ? [Math.round(r.left), Math.round(r.right)] : null,
    inside: !!r && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1,
    verdict: t('[data-testid="space-verdict"]'), level: document.querySelector('[data-testid="space-verdict"]')?.dataset.level ?? null,
    next: document.querySelector('[data-testid="space-next"]')?.disabled ?? null, bars: document.querySelector('[data-testid="space-overview"]')?.children.length ?? null,
    firstBar: document.querySelector('[data-testid="space-overview"]')?.firstElementChild?.style.height ?? null,
    info: t('[data-testid="space-result-info"]'), error: t('[data-testid="space-error"]'),
    picker: sel ? { value: sel.value, label: sel.selectedOptions[0]?.textContent ?? null, options: [...sel.options].map((o) => o.textContent) } : null,
    file: t('[data-testid="conv-ir-file"]'), measureBtn: !!document.querySelector('[data-testid="conv-ir-measure"]') }`
const waitFor = (cond, ms) => `for (let i = 0; i < ${Math.round(ms / 200)}; i++) { if (${cond}) return true; await new Promise((r) => setTimeout(r, 200)) } return false`

const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: clip, MM_TEST_WINDOW_SIZE: size } })
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
const shoot = async (step, themes, focus = '.space-designer') => {
  const files = []
  for (const t of themes) {
    await app.ev(look(t))
    // panel shots: focus returned to "Measure a room…" shows its tooltip over the picker; blur so the panel is visible
    await app.ev(`${focus === '.space-designer' ? '' : 'document.activeElement?.blur();'} document.querySelector('${focus}')?.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 300)); return true`)
    const f = path.join(shotsDir, `${tag}-${step}-${t.id}-${size}.png`)
    await app.shot(f)
    files.push(path.relative(process.cwd(), f))
  }
  await app.ev(look(THEMES[0]))
  return files
}
const out = { size }
try {
  await wait(1500)
  await click('[data-hub="new-music"]')
  await click('[data-testid="nm-create"]')
  await wait(2000)
  await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
  await wait(3500)
  out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  out.added = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'convReverb')
  // the simulated cable is (re)opened right before each measurement: the music session may reopen its own device meanwhile
  const cable = () => app.ev(`const r = await window.api.audio.debugNull(2, { loopbackDelayFrames: 480 }); await new Promise((x) => setTimeout(x, 400)); return r`)
  out.panel = await app.ev(state)
  out.shotsPanel = await shoot('panel', THEMES.slice(0, 2), '[data-testid="conv-ir"]')
  out.wizard = await click('[data-testid="conv-ir-measure"]')
  out.level0 = await app.ev(state)
  out.shotsLevel = await shoot('level', THEMES)
  out.cable = await cable()
  await click('[data-testid="space-check"]')
  await app.ev(waitFor(`document.querySelector('[data-testid="space-verdict"], [data-testid="space-error"]')`, 15000))
  out.level = await app.ev(state)
  out.shotsVerdict = await shoot('verdict', THEMES)
  await click('[data-testid="space-next"]')
  out.lengthSet = await app.ev(`const b = [...document.querySelectorAll('[data-testid="space-step-sweep"] [role="tab"], [data-testid="space-step-sweep"] button')].find((x) => x.textContent.trim() === '3 s'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.sweepStep = await app.ev(state)
  // the null clock runs faster than real time, so the sweep step is shot before Start (no "measuring" frame to catch)
  out.shotsSweep = await shoot('sweep', THEMES)
  out.cable2 = await cable()
  await click('[data-testid="space-sweep"]')
  await app.ev(waitFor(`document.querySelector('[data-testid="space-step-result"], [data-testid="space-error"]')`, 30000))
  out.result = await app.ev(state)
  out.shotsResult = await shoot('result', THEMES)
  await click('[data-testid="space-reverse"]')
  await wait(800)
  out.reversed = await app.ev(state)
  await click('[data-testid="space-reverse"]')
  await wait(800)
  out.axe = await app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) }
    const root = document.querySelector('.space-designer'); if (!root) return 'no root';
    const r = await window.axe.run(root, { resultTypes: ['violations'] });
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)
  out.named = await app.ev(`const n = document.querySelector('[data-testid="space-name"]'); if (!n) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(n, 'Test room'); n.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 200)); return true`)
  await click('[data-testid="space-save"]')
  await app.ev(waitFor(`!document.querySelector('.space-designer') || document.querySelector('[data-testid="space-error"]')`, 15000))
  await wait(800)
  out.saved = await app.ev(state)
  out.undo = await app.ev(`return [...document.querySelectorAll('[data-testid="undo-history"] li, [data-undo-label]')].map((x) => x.textContent.trim()).slice(-3)`)
  out.music = await app.ev(`const s = window.__mmStore?.getState?.().project?.music; return s ? { spaces: (s.spaces ?? []).map((p) => p.name), sources: (s.sources ?? []).length } : null`)
  out.shotsSaved = await shoot('saved', THEMES, '[data-testid="conv-ir"]')
} finally {
  await app.stop()
}
const ok = out.added && out.cable?.ok !== false && out.panel?.measureBtn === true && out.level0?.step === 'level' && out.level0?.next === true &&
  out.level?.level === 'ok' && out.level?.next === false && out.sweepStep?.step === 'sweep' && out.lengthSet === true &&
  out.result?.step === 'result' && out.result?.bars === 240 && out.result?.inside === true && out.level?.inside === true &&
  // the cable's single tap sits at the start; reversed (live preview from main) it no longer does
  out.result?.firstBar === '100%' &&
  // one dialog width through every step (the footer does not jump)
  JSON.stringify(out.level0?.edges) === JSON.stringify(out.sweepStep?.edges) && JSON.stringify(out.sweepStep?.edges) === JSON.stringify(out.result?.edges) && out.reversed?.bars === 240 && out.reversed?.firstBar !== '100%' &&
  Array.isArray(out.axe) && !out.axe.some((v) => v.impact === 'critical') &&
  out.saved?.open === false && out.saved?.picker?.label === 'Test room' && /Test room/.test(out.saved?.file ?? '')
out.pass = !!ok
console.log(JSON.stringify(out, null, 1))
if (!ok) process.exitCode = 1
