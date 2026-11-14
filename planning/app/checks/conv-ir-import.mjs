// check: regression owner=FEATURE-convolution-reverb-user-ir-finish retire-after=never
// Convolution reverb with the user's own impulse response, in "Effects on <track>": choose Own file (no file yet: the
// fallback reason shows), Import impulse response… with a generated 1.5 s stereo WAV IR (readout name · length · layout),
// then in a second fresh run a 3-channel WAV that is refused inline. Shots: Mirage + Light at the given size, every other
// theme too (all-themes gate). Fresh isolated profiles, desktop window mode. IR files are written by this check to %TEMP%.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/conv-ir-import.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const dir = path.join(os.tmpdir(), 'mm-conv-ir-import')
mkdirSync(dir, { recursive: true })

/** 16-bit PCM WAV of a decaying noise burst (a plausible room IR); deterministic noise. */
function irWav(file, channels, seconds) {
  const sr = 48000
  const frames = Math.round(sr * seconds)
  const bpf = channels * 2
  const buf = Buffer.alloc(44 + frames * bpf)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * bpf, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * bpf, 28); buf.writeUInt16LE(bpf, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * bpf, 40)
  let seed = 12345
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1
  for (let i = 0; i < frames; i++) {
    const env = Math.exp((-6.9 * i) / frames) * 0.8
    for (let c = 0; c < channels; c++) buf.writeInt16LE(Math.round(rnd() * env * 32767), 44 + i * bpf + c * 2)
  }
  writeFileSync(file, buf)
}
const stereo = path.join(dir, 'Hall IR stereo.wav')
const three = path.join(dir, 'Three channel IR.wav')
irWav(stereo, 2, 1.5)
irWav(three, 3, 0.5)

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const tag = 'conv-ir'

// panel state: what the IR panel shows and whether it fits inside the editor and the window
const state = `const e = document.querySelector('[data-testid="fx-editor"][data-insert-type="convReverb"]'); if (!e) return null;
  const p = e.querySelector('[data-testid="conv-ir"]'); p?.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 200));
  const t = (s) => e.querySelector(s)?.textContent?.trim() ?? null; const er = e.getBoundingClientRect(); const pr = p?.getBoundingClientRect();
  const src = e.querySelector('[data-key="source"]');
  return { panel: !!p, inside: !!pr && pr.left >= er.left - 1 && pr.right <= er.right + 1 && pr.right <= innerWidth + 1 && pr.bottom <= innerHeight + 1,
    source: src ? (src.querySelector('[aria-selected="true"], [aria-checked="true"]')?.textContent?.trim() ?? src.querySelector('select')?.selectedOptions?.[0]?.textContent ?? null) : null,
    file: t('[data-testid="conv-ir-file"]'), fallback: t('[data-testid="conv-ir-fallback"]'), refused: t('[data-testid="conv-ir-refused"]'), button: t('[data-testid="conv-ir-import"]') }`
// choose "Own file" in the editor's IR source control (segmented tabs, radio-like buttons or a select)
const ownFile = `const s = document.querySelector('[data-testid="fx-editor"] [data-key="source"]'); if (!s) return 'no source control';
  const sel = s.querySelector('select');
  if (sel) { const o = [...sel.options].find((x) => /own file/i.test(x.textContent)); if (!o) return 'no Own file option';
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, o.value); sel.dispatchEvent(new Event('change', { bubbles: true })) }
  else { const b = [...s.querySelectorAll('[role="tab"], [role="radio"], button')].find((x) => /own file/i.test(x.textContent)); if (!b) return 'no Own file choice'; b.click() }
  await new Promise((r) => setTimeout(r, 700)); return true`

async function run(pickFile, name, shots) {
  const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: pickFile, MM_TEST_WINDOW_SIZE: size } })
  const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.focus(); e.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
    s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  const shoot = async (step, themes) => {
    const files = []
    for (const t of themes) {
      await app.ev(look(t))
      await app.ev(`document.querySelector('[data-testid="conv-ir"]')?.scrollIntoView({ block: 'nearest' }); return true`)
      const f = path.join(shotsDir, `${tag}-${step}-${t.id}-${size}.png`)
      await app.shot(f)
      files.push(path.relative(process.cwd(), f))
    }
    await app.ev(look(THEMES[0]))
    return files
  }
  const out = {}
  try {
    await wait(1500)
    await click('[data-hub="new-music"]')
    await click('[data-testid="nm-create"]')
    await wait(2000)
    // a track to put the reverb on (the picked file is also its clip; the IR import then reuses that project source)
    await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')
    await wait(3500)
    out.opened = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
    out.added = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'convReverb')
    out.builtin = await app.ev(state)
    out.ownFile = await app.ev(ownFile)
    out.chosen = await app.ev(state)
    if (shots.fallback) out.shotsFallback = await shoot(`${name}-nofile`, shots.fallback)
    out.imported = await click('[data-testid="conv-ir-import"]')
    await wait(3000)
    out.after = await app.ev(state)
    out.undo = await app.ev(`return [...document.querySelectorAll('[data-testid="undo-history"] li, [data-undo-label]')].map((x) => x.textContent.trim()).slice(-3)`)
    out.shots = await shoot(name, shots.result)
  } finally {
    await app.stop()
  }
  return out
}

const all = THEMES
const main = THEMES.slice(0, 2)
const result = {
  size,
  stereo: await run(stereo, 'stereo', { fallback: main, result: all }),
  // Add audio takes every listed file (the stereo one makes the track), the IR picker takes the first (the 3-channel one)
  threeChannel: await run(`${three}|${stereo}`, 'refused', { result: main })
}
const ok = result.stereo.after?.file?.includes('Hall IR stereo') && /stereo/i.test(result.stereo.after.file) && !result.stereo.after.refused &&
  /3 channels/.test(result.threeChannel.after?.refused ?? '') && !!result.stereo.chosen?.fallback && result.stereo.after.inside && result.threeChannel.after.inside
result.pass = !!ok
console.log(JSON.stringify(result, null, 1))
if (!ok) process.exitCode = 1
