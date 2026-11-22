// check: regression owner=R12b-reference-match retire-after=1.6.14
// Reference match in the real app (Mixer › Tools › Mastering): a reference WAV and a mix WAV are made in the page and handed to
// the two file pickers; the panel measures both, lists the differences and the suggested moves (Low end up, Air down, Master
// volume, Width). Preview moves = one undo step: the saved project has the refmatch EQ + Utility on Master and the new master
// volume; Undo match takes it back; Preview again + Ctrl Z takes it back too. Shots of the panel in 7 themes.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reference-match.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-refmatch-'))
const wav = path.join(scratch, 'tone.wav')
const projectFile = path.join(scratch, 'refmatch.montage.json')
const SR = 48000
{
  const frames = SR * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / SR) * 0.25 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9411 : 9412, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
async function saved() {
  const was = existsSync(projectFile) ? readFileSync(projectFile, 'utf8') : null
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  for (let i = 0; i < 60; i++) {
    await wait(300)
    if (!existsSync(projectFile)) continue
    const now = readFileSync(projectFile, 'utf8')
    if (now !== was) { try { return JSON.parse(now) } catch { /* still being written */ } }
  }
  return was ? JSON.parse(was) : null
}
const P = '[data-testid="reference-match"]'
const click = (testid) => app.ev(`const b = document.querySelector('${P} [data-testid="${testid}"]'); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
const undoKey = () => app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 800)); return true`)
const showPanel = `const t = document.querySelector('[data-testid="mixer-tools"]'); if (t && !t.open) { t.open = true; await new Promise((r) => setTimeout(r, 400)) }
  const p = document.querySelector('${P}'); if (!p) return false; p.scrollIntoView({ block: 'start' })
  document.querySelector('${P} [data-testid="reference-match-undo"]')?.scrollIntoView({ block: 'end' }); await new Promise((r) => setTimeout(r, 400)); return true`
// The top of the box in view (heading, reference / mix lines, the three buttons) and what it shows
const showTop = `const t = document.querySelector('[data-testid="mixer-tools"]'); if (t && !t.open) { t.open = true; await new Promise((r) => setTimeout(r, 400)) }
  document.querySelector('${P}')?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 400)); return true`
const topInfo = `const p = document.querySelector('${P}'); if (!p) return null;
  return { lines: [...p.querySelectorAll(':scope > p.muted')].map((x) => x.textContent.replace(/\\s+/g, ' ').trim()), buttons: [...p.querySelectorAll(':scope > button')].map((b) => b.textContent.trim()) }`
// A float WAV made in the page: sines of [Hz, amplitude] on both channels plus a 700 Hz anti-phase (side) part.
const giveFile = (testid, name, parts, side) => app.ev(`
  const n = ${SR} * 6, b = new ArrayBuffer(44 + n * 8), v = new DataView(b)
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true)
  v.setUint32(24, ${SR}, true); v.setUint32(28, ${SR} * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); w(36, 'data'); v.setUint32(40, n * 8, true)
  const parts = ${JSON.stringify(parts)}
  for (let i = 0; i < n; i++) {
    let x = 0; for (const [h, a] of parts) x += a * Math.sin(2 * Math.PI * h * i / ${SR})
    const s = ${side} * Math.sin(2 * Math.PI * 700 * i / ${SR})
    v.setFloat32(44 + i * 8, x + s, true); v.setFloat32(48 + i * 8, x - s, true)
  }
  const input = document.querySelector('${P} [data-testid="${testid}"]'); if (!input) return false
  const dt = new DataTransfer(); dt.items.add(new File([b], ${JSON.stringify(name)}, { type: 'audio/wav' }))
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); return true`, 60000)
const master = (p) => ({ gain: p?.music?.master?.gainDb, inserts: (p?.music?.master?.inserts ?? []).map((i) => i.id) })

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  let p = await saved()
  check('music project with one audio track saved', (p?.music?.tracks ?? []).some((t) => (t.clips ?? []).length > 0))
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-tools"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Reference match panel shown under Mixer › Tools › Mastering', await poll(showPanel, 10000))
  // R3: the top of the box (reference / mix lines, Choose reference…, Capture mix while playing, Mix from file…) before anything
  // is measured, in every theme
  out.topBefore = await app.ev(topInfo)
  check('R3 top of the box before measuring: both lines + the three buttons', out.topBefore?.buttons?.join('|') === 'Choose reference…|Capture mix while playing|Mix from file…' && out.topBefore.lines.length === 2, out.topBefore)
  for (const t of THEMES) { await app.ev(look(t)); await app.ev(showTop); await app.shot(path.join(shotsDir, `reference-match-top-${t.id}-${size}.png`)) }
  await app.ev(look(THEMES[0]))

  const flat = [[60, 0.05], [250, 0.05], [1000, 0.05], [2500, 0.05], [6000, 0.05], [12000, 0.05]]
  const refParts = [[60, 0.16], [250, 0.08], [1000, 0.08], [2500, 0.08], [6000, 0.08], [12000, 0.04]]
  check('reference file handed to the picker', await giveFile('reference-match-file', 'reference.wav', refParts, 0.03))
  check('reference measured', await poll(`return !/not measured/.test(document.querySelector('${P} [data-testid="reference-match-ref"]')?.textContent ?? 'not measured')`, 30000))
  check('mix file handed to the picker', await giveFile('reference-match-mix-file', 'mix.wav', flat, 0.005))
  check('mix measured, compare shown', await poll(`return !!document.querySelector('${P} [data-testid="reference-match-compare"]')`, 30000))
  out.ref = await app.ev(`return document.querySelector('${P} [data-testid="reference-match-ref"]')?.textContent`)
  out.mix = await app.ev(`return document.querySelector('${P} [data-testid="reference-match-mix"]')?.textContent`)
  out.compare = await app.ev(`return [...document.querySelectorAll('${P} [data-testid="reference-match-compare"] tr')].map((r) => r.textContent)`)
  out.moves = await app.ev(`return [...document.querySelectorAll('${P} [data-testid="reference-match-moves"] li')].map((l) => l.dataset.testid + ': ' + l.textContent.slice(0, 80))`)
  const has = (id) => (out.moves ?? []).some((m) => m.startsWith(`reference-match-move-${id}:`))
  check('suggested moves: Low end, Air, Master volume, Width', has('eq-low') && has('eq-air') && has('gain') && has('width'), out.moves)
  // R1: header row, left-aligned regular-weight row headings; R2: one short line per move, detail behind "?", no bullets
  out.table = await app.ev(`const t = document.querySelector('${P} [data-testid="reference-match-compare"]'); const th = t.querySelector('tbody th'); const cs = getComputedStyle(th);
    return { head: [...t.querySelectorAll('thead th')].map((x) => x.textContent), weight: cs.fontWeight, align: cs.textAlign }`)
  check('R1 table: header row, row headings left + regular weight', out.table?.head?.length === 2 && Number(out.table.weight) <= 400 && /left|start/.test(out.table.align), out.table)
  out.moveRows = await app.ev(`return [...document.querySelectorAll('${P} [data-testid="reference-match-moves"] li')].map((l) => ({ list: getComputedStyle(l).listStyleType, text: l.innerText.replace(/\\s+/g, ' ').trim(), tip: !!l.querySelector('button[aria-label], button[title]') && [...l.querySelectorAll('button')].some((b) => /\\?|about|info/i.test((b.getAttribute('aria-label') || '') + b.textContent)), h: Math.round(l.getBoundingClientRect().height) }))`)
  check('R2 moves: no bullets, one short line each (no inline explanation), a "?" per row', (out.moveRows ?? []).length >= 4 && out.moveRows.every((m) => m.list === 'none' && m.tip && !/relative to its total level|The reference has/.test(m.text) && m.h <= 40), out.moveRows)
  check('both profiles show integrated LUFS, peak and crest', [out.ref, out.mix].every((t) => /LUFS · peak .* dBFS · crest .* dB/.test(t ?? '')), { ref: out.ref, mix: out.mix })

  out.panelByTheme = {}
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(showPanel)
    out.panelByTheme[t.id] = await app.ev(`const e = document.querySelector('${P}'); const r = e.getBoundingClientRect(); const h = e.querySelector('h5'); const cs = getComputedStyle(h);
      const full = [...e.querySelectorAll('button, [role="radio"], label')].find((b) => b.textContent.trim() === 'Full'); const fr = full?.getBoundingClientRect()
      const lines = [e.querySelector('[data-testid="reference-match-ref"]')?.parentElement, e.querySelector('[data-testid="reference-match-mix"]')?.parentElement].filter(Boolean)
      return { w: Math.round(r.width), h: Math.round(r.height), color: cs.color, inWindow: r.left >= 0 && r.right <= document.documentElement.clientWidth,
        sw: e.scrollWidth, cw: e.clientWidth, lineSw: lines.map((l) => [l.scrollWidth, l.clientWidth, Math.round(l.getBoundingClientRect().right), Math.round(r.right)]),
        lineCss: lines.map((l) => { const s = l.querySelector('span'); const a = getComputedStyle(l), b = getComputedStyle(s); return [l.className, a.display, a.whiteSpace, a.overflowWrap, b.display, b.whiteSpace, s.getClientRects().length, Math.round(s.getBoundingClientRect().width), JSON.stringify(s.textContent)] }),
        widest: [...e.querySelectorAll('*')].filter((c) => c.getBoundingClientRect().right > r.right + 0.5).slice(0, 4).map((c) => c.tagName + '.' + c.className + '#' + (c.dataset.testid ?? '') + '@' + Math.round(c.getBoundingClientRect().right)),
        noOverflow: e.scrollWidth <= e.clientWidth, fullInside: !!fr && fr.width > 0 && fr.right <= r.right - 1 && fr.left >= r.left,
        linesFit: lines.length === 2 && lines.every((l) => l.scrollWidth <= l.clientWidth && l.getBoundingClientRect().right <= r.right),
        moveH: [...e.querySelectorAll('[data-testid="reference-match-moves"] li')].map((l) => Math.round(l.getBoundingClientRect().height)) }`)
    const f = path.join(shotsDir, `reference-match-${t.id}-${size}.png`)
    await app.shot(f); out.shots.push(f)
    await app.ev(`document.querySelector('${P} [data-testid="reference-match-compare"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
    await app.shot(path.join(shotsDir, `reference-match-table-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
  const byTheme = Object.values(out.panelByTheme)
  check('panel inside the window width and at full Tools-column width (w >= 360) in every theme', byTheme.length === THEMES.length && byTheme.every((x) => x?.inWindow && x.w >= 360), out.panelByTheme)
  check('no clipping: panel scrollWidth <= clientWidth, Full segment inside, profile lines fit', byTheme.every((x) => x?.noOverflow && x.fullInside && x.linesFit), out.panelByTheme)
  check('each move row one line (h <= 28) in every theme', byTheme.every((x) => x?.moveH?.length >= 4 && x.moveH.every((h) => h <= 28)), out.panelByTheme)

  const before = master(await saved())
  check('Preview moves pressed', await click('reference-match-preview'))
  out.status = await app.ev(`return document.querySelector('${P} [data-testid="reference-match-status"]')?.textContent ?? null`)
  p = await saved()
  const after = master(p)
  out.before = before; out.after = after
  const eq = (p?.music?.master?.inserts ?? []).find((i) => i.id === 'refmatch-eq')
  check('master has the refmatch EQ + Utility and a louder master volume', after.inserts.includes('refmatch-eq') && after.inserts.includes('refmatch-width') && after.gain > before.gain, { before, after, eqType: eq?.type, status: out.status })
  check('Undo match pressed', await click('reference-match-undo'))
  p = await saved()
  check('Undo match restores the master exactly', JSON.stringify(master(p)) === JSON.stringify(before), master(p))
  await app.ev(showPanel)
  check('Preview again', await click('reference-match-preview'))
  await undoKey()
  p = await saved()
  check('Ctrl Z takes the match back in one step', JSON.stringify(master(p)) === JSON.stringify(before), master(p))

  // R3: the top of the box during a live capture (transport playing), in every theme
  // a real-time null device so the master scopes run without the owner's audio hardware
  out.nullClock = await app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`).catch((e) => String(e))
  await wait(800)
  await app.ev(showTop)
  check('Capture mix while playing pressed', await click('reference-match-capture'))
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  out.capture = await poll(`const b = document.querySelector('${P} [data-testid="reference-match-capture-stop"]'); const n = Number(/\\((\\d+) readings\\)/.exec(b?.textContent ?? '')?.[1] ?? 0); return n > 0 ? b.textContent.trim() : null`, 10000)
  if (!out.capture) out.captureText = await app.ev(`return document.querySelector('${P} [data-testid="reference-match-capture-stop"]')?.textContent ?? 'no stop button'`)
  check('during capture: "Stop capture (n readings)" counts up while playing', !!out.capture, { text: out.capture ?? out.captureText, nullClock: out.nullClock })
  out.topDuring = await app.ev(topInfo)
  for (const t of THEMES) { await app.ev(look(t)); await app.ev(showTop); await app.shot(path.join(shotsDir, `reference-match-capture-${t.id}-${size}.png`)) }
  await app.ev(look(THEMES[0]))
  await click('reference-match-capture-stop')
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
  out.afterCapture = await app.ev(topInfo)
} catch (err) {
  check('no exception', false, String(err?.stack ?? err))
} finally {
  out.results = results
  out.passAll = results.length > 0 && results.every((r) => r.pass)
  writeFileSync(path.join(shotsDir, `reference-match-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED', size, JSON.stringify({ moves: out.moves, before: out.before, after: out.after }))
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
