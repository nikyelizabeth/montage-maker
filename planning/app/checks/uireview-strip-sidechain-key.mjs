// check: oneoff owner=UIREVIEW-R12b-strip-sidechain-finish retire-after=1.6.13
// Independent UI review of the Key source picker (compressor + gate) and the strip key mark: shots of None / picked / a stored
// key that does not play, in all 7 themes; one undo step; tab order and focus ring; axe on the effects dialog. No export.
// Material: the same stereo WAV as strip-sidechain-key.mjs; Music track gets a compressor (no key) and a gate whose stored key
// names a track that does not exist (so the picker shows "(not playing)" with its reason).
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-strip-sidechain-key.mjs 1366x768
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
await import('../../../test/ts-hooks.mjs')
const { INSERT_PARAMS, newInsert } = await import('../../../src/shared/audioInserts.ts')

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-uireview-sckey-'))
const wav = path.join(scratch, 'voice-and-music.wav')
const projectFile = path.join(scratch, 'sidechain.montage.json')
const SR = 48000
{
  const frames = SR * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    buf.writeInt16LE(Math.round((i >= 2 * SR ? Math.sin((2 * Math.PI * 300 * i) / SR) * 0.5 : 0) * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 1000 * i) / SR) * 0.02 * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: projectFile, MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' }
const app = await startFresh({ port: size === '1366x768' ? 9397 : 9398, env })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 700)) }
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
const setSelect = (v) => app.ev(`const s = document.querySelector('[data-testid="fx-key-source"] select'); if (!s) return null; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return s.value`)
const openInsert = (type) => app.ev(`const li = document.querySelector('[data-testid="insert-item"][data-insert-type="${type}"]'); const b = li?.querySelector('[data-testid="insert-open"]'); if (!b) return false; if (b.getAttribute('aria-expanded') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
const state = (type) => app.ev(`const li = document.querySelector('[data-testid="insert-item"][data-insert-type="${type}"]'); const box = li?.querySelector('[data-testid="fx-key-source"]'); const s = box?.querySelector('select');
  const thumb = li?.querySelector('[data-testid="strip-thumb"]'); const ki = li?.querySelector('[data-testid="fx-editor"] [data-key="keySource"] [role="tab"][aria-selected="true"]')?.textContent.trim() ?? null;
  const lab = s ? (s.labels?.[0]?.textContent ?? s.getAttribute('aria-label') ?? null) : null;
  const rb = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } };
  const next = box?.nextElementSibling; const nextLabel = next ? [...next.querySelectorAll('*')].find((e) => e.children.length === 0 && /Key high-pass/.test(e.textContent)) : null;
  let fit = null; if (s) { const cs = getComputedStyle(s); const m = document.createElement('span'); m.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font:' + cs.font + ';letter-spacing:' + cs.letterSpacing; m.textContent = s.options[s.selectedIndex]?.textContent ?? ''; document.body.appendChild(m);
    const textW = Math.ceil(m.getBoundingClientRect().width); m.remove(); const availW = Math.floor(s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (cs.appearance === 'none' ? 0 : 20)); fit = { textW, availW, fits: textW <= availW, appearance: cs.appearance, invalid: s.getAttribute('aria-invalid'), errorClass: s.classList.contains('is-error'), border: cs.borderTopColor } }
  return { fit, value: s?.value ?? null, shown: s ? s.options[s.selectedIndex]?.textContent : null, options: s ? [...s.options].map((o) => o.textContent) : null, title: s?.title ?? null, label: lab, plays: box?.hasAttribute('data-plays') ?? null, problem: box?.dataset.problem ?? null, keyInput: ki,
    afterKeyInput: box?.previousElementSibling?.dataset.key === 'keySource', mark: !!thumb?.querySelector('[data-testid="strip-thumb-key"]'), markColor: thumb?.querySelector('[data-testid="strip-thumb-key"]') ? getComputedStyle(thumb.querySelector('[data-testid="strip-thumb-key"]')).color : null, thumbLabel: thumb?.getAttribute('title') ?? thumb?.getAttribute('aria-label') ?? null,
    selBox: rb(s), nextLabelBox: rb(nextLabel), gapToNext: s && nextLabel ? Math.round(nextLabel.getBoundingClientRect().left - s.getBoundingClientRect().right) : null }`)
const shootThemes = async (tag, scrollType) => {
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="${scrollType}"] [data-testid="fx-key-source"]')?.scrollIntoView({ block: 'center' }); return true`)
    const f = path.join(shotsDir, `strip-sidechain-review-${tag}-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
}
const undo = () => app.ev(`document.activeElement?.blur?.(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return true`)
const axe = () => app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(repo, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) } const strip = document.querySelector('[data-testid="insert-strip"]'); const root = strip?.closest('[role="dialog"], .ui-dialog, dialog, .modal') ?? strip; if (!root) return 'no root'; const r = await window.axe.run(root, { resultTypes: ['violations'] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); await new Promise((r) => setTimeout(r, 2000)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]')?.click(); return true`)
  await wait(4000)
  const project = await saved()
  const src = project?.music?.tracks.find((t) => (t.clips ?? []).length > 0)
  check('WAV imported and project saved', !!src)
  const comp = newInsert('rvcomp', 'compressor')
  comp.params[INSERT_PARAMS.compressor.findIndex((p) => p.key === 'threshold')] = -30
  comp.params[INSERT_PARAMS.compressor.findIndex((p) => p.key === 'ratio')] = 8
  const gate = { ...newInsert('rvgate', 'gate'), keyFrom: 'sc-gone' }
  const voice = { ...src, id: 'sc-voice', name: 'Voice', pan: -1, gainDb: 0, inserts: undefined }
  const musicT = { ...src, id: 'sc-music', name: 'Music', pan: 1, gainDb: 0, clips: src.clips.map((c) => ({ ...c, id: `${c.id}-m` })), inserts: [comp, gate] }
  project.music.tracks = [musicT, voice]
  writeFileSync(projectFile, JSON.stringify(project))
  await app.open(projectFile, { music: true })
  await wait(1500)
  if (!(await app.ev(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"]')`))) {
    await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  }
  check('Music strip shown', await poll(`return !!document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"]')`, 10000))
  await app.ev(`document.querySelector('[data-testid="mixer-strip"][data-track-id="sc-music"] [data-testid="mixer-chip-open"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  await openInsert('compressor')

  // 1. Compressor, None.
  out.compNone = await poll(`return document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="fx-key-source"]') ? true : null`, 8000) && await state('compressor')
  check('compressor None: picker right after Key input, None + Voice, Self, no mark', out.compNone?.afterKeyInput && out.compNone.value === '' && out.compNone.keyInput === 'Self' && !out.compNone.mark, out.compNone)
  const gapOk = (st) => !!st?.nextLabelBox && !!st.selBox && (st.nextLabelBox.y > st.selBox.y + st.selBox.h || st.gapToNext >= 8)
  check('compressor: >= 8 px from the select to "Key high-pass" (or it sits on the next row)', gapOk(out.compNone), { gap: out.compNone?.gapToNext, sel: out.compNone?.selBox, next: out.compNone?.nextLabelBox })
  await shootThemes('comp-none', 'compressor')

  // 2. Keyboard path: tab order around the picker and its focus ring.
  out.tab = await app.ev(`const box = document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="fx-key-source"]'); const s = box.querySelector('select'); const dlg = box.closest('.ui-dialog');
    const tabbables = [...dlg.querySelectorAll('button, select, input, [tabindex]')].filter((e) => e.tabIndex >= 0 && !e.disabled && e.offsetParent !== null);
    const i = tabbables.indexOf(s); const d = (e) => e ? (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30) : null;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); s.focus();
    const cs = getComputedStyle(s); return { index: i, prev: d(tabbables[i - 1]), next: d(tabbables[i + 1]), focused: document.activeElement === s, focusVisible: s.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, boxShadow: cs.boxShadow }`)
  check('keyboard: select reachable by Tab, focus ring visible', out.tab?.index >= 0 && out.tab.focused && out.tab.focusVisible && (out.tab.outline.startsWith('solid') || out.tab.boxShadow !== 'none'), out.tab)
  for (const t of [THEMES[0], THEMES[3], THEMES[6]]) {
    await app.ev(look(t))
    await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="fx-key-source"] select').focus(); return true`)
    const f = path.join(shotsDir, `strip-sidechain-review-focus-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))

  // 3. Compressor, Voice picked: Key input External, K mark.
  await setSelect('sc-voice')
  await wait(500)
  out.compVoice = await state('compressor')
  check('compressor Voice: External, K mark, key from Voice', out.compVoice?.value === 'sc-voice' && out.compVoice.keyInput === 'External' && out.compVoice.mark && out.compVoice.plays, out.compVoice)
  await shootThemes('comp-voice', 'compressor')

  // 4. One undo step brings back None + Self.
  await undo()
  out.compUndo = await state('compressor')
  check('Ctrl Z once: None and Self again, no mark', out.compUndo?.value === '' && out.compUndo.keyInput === 'Self' && !out.compUndo.mark, out.compUndo)
  await setSelect('sc-voice')
  await wait(400)

  // 5. Bypassed compressor: grey mark.
  await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="insert-bypass"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.compBypassed = await state('compressor')
  check('bypassed compressor keeps its mark (muted colour)', out.compBypassed?.mark && out.compBypassed.markColor !== out.compVoice.markColor, { bypassed: out.compBypassed?.markColor, active: out.compVoice?.markColor })
  for (const t of [THEMES[0], THEMES[3], THEMES[6]]) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `strip-sidechain-review-bypassed-${t.id}-${size}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="insert-bypass"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)

  // 6. Gate with a stored key that does not play.
  await app.ev(`document.querySelector('[data-testid="insert-item"][data-insert-type="compressor"] [data-testid="insert-open"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  await openInsert('gate')
  out.gateMissing = await poll(`return document.querySelector('[data-testid="insert-item"][data-insert-type="gate"] [data-testid="fx-key-source"]') ? true : null`, 8000) && await state('gate')
  check('gate: stored key that does not play is listed "(not playing)" with a reason, no mark', out.gateMissing?.value === 'sc-gone' && /not playing/.test(out.gateMissing.shown ?? '') && /^Not playing: /.test(out.gateMissing.title ?? '') && !out.gateMissing.mark, out.gateMissing)
  check('gate: closed select shows its whole label, warning (error) state, >= 8 px to "Key high-pass"', out.gateMissing?.fit?.fits && out.gateMissing.fit.invalid === 'true' && out.gateMissing.fit.errorClass && gapOk(out.gateMissing),{ fit: out.gateMissing?.fit, gap: out.gateMissing?.gapToNext })
  await shootThemes('gate-missing', 'gate')

  // 7. Gate: Voice, then None.
  await setSelect('sc-voice')
  await wait(400)
  out.gateVoice = await state('gate')
  check('gate Voice: External, mark', out.gateVoice?.value === 'sc-voice' && out.gateVoice.keyInput === 'External' && out.gateVoice.mark, out.gateVoice)
  await shootThemes('gate-voice', 'gate')
  await setSelect('')
  await wait(400)
  out.gateNone = await state('gate')
  check('gate None: no key, Key input left External (by design), no mark, "(not playing)" item gone', out.gateNone?.value === '' && !out.gateNone.mark && !(out.gateNone.options ?? []).some((o) => /not playing/.test(o)), out.gateNone)
  await shootThemes('gate-none', 'gate')

  // 8. axe on the effects dialog.
  out.axe = await axe()
  const serious = Array.isArray(out.axe) ? out.axe.filter((v) => v.impact === 'critical' || v.impact === 'serious') : out.axe
  check('axe: no critical violations in the effects dialog', Array.isArray(out.axe) && !out.axe.some((v) => v.impact === 'critical'), serious)
  console.log('axe all:', JSON.stringify(out.axe).slice(0, 1500))
} catch (e) {
  check('check ran to the end', false, String(e).slice(0, 400))
} finally {
  await app.stop()
}
out.passAll = results.length > 0 && results.every((r) => r.pass)
console.log(JSON.stringify({ size, passAll: out.passAll, shots: out.shots.length }, null, 1))
process.exit(out.passAll ? 0 : 1)
