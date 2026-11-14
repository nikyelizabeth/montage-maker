// check: oneoff owner=uireview-daw-e10 retire-after=never
// UIREVIEW-DAW-E10 evidence check (review only, no product change). Based on daw-e10-comp.mjs.
// 1. New Music Project dialog with the "Vocal recording (3 tracks)" template selected (shot) and the project created from it.
// 2. One audio clip, saved and seeded with one take lane / three takes; Use tk1, Use tk2 -> two comp regions -> Takes panel
//    shots in all 7 themes at 1366x768 and 1440x900, plus a keyboard-focus shot of a region row.
// 3. Clip inspector > Pitch correction group revealed, Scale = Major (Apply enabled) -> shots in all 7 themes at both sizes.
// Collects accessible names of both groups (uniqueness) and in-view facts at 1366x768.
// FIX-DAW-E10-review: shots now use the prefix "fix-e10" (review shots "uirev-e10" stay for comparison) and the check asserts
// M1 (focus stays on the region after two ArrowDowns, Delete never drops to BODY), M2 (three distinct vocal track names,
// no "takes takes", no takes notice on the empty template), M3 (Ctrl K "Pitch correction…" focuses the Scale select),
// L1 (used take styled), L2 (no limit line; tooltip on the group), L3 (Retune speed), L4 (region buttons aligned).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
const P = 'fix-e10'
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-e10r-'))
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'e10r.montage.json')
{
  const sr = 48000
  const frames = sr * 4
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
const app = await startFresh({ port: 9401, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1366x768' } })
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
const regions = () => app.ev(`return [...document.querySelectorAll('[data-testid^="comp-region-trk"][data-take]')].map((e) => e.dataset.take)`)
const shotAtSize = async (file, width, height) => {
  const t = (await app.targets())[0]
  if (!t) return null
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
    await wait(900)
    const vp = (await send('Runtime.evaluate', { expression: '[innerWidth, innerHeight]', returnByValue: true })).result?.result?.value
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    await send('Emulation.clearDeviceMetricsOverride')
    writeFileSync(file, Buffer.from(s.result.data, 'base64'))
    return vp
  } finally { ws.close() }
}
const themes = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
]
const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
const allThemes = async (name, reveal) => {
  const res = []
  for (const t of themes) {
    await setTheme(t)
    if (reveal) await reveal()
    await app.shot(path.join(shotsDir, `${P}-${name}-${t.id}-1366x768.png`))
    const vp = await shotAtSize(path.join(shotsDir, `${P}-${name}-${t.id}-1440x900.png`), 1440, 900)
    res.push({ theme: t.id, big: vp })
  }
  await setTheme(themes[0])
  return res
}
const names = (sel) => app.ev(`
  const g = document.querySelector(${JSON.stringify(sel)})
  if (!g) return null
  const name = (el) => (el.getAttribute('aria-label') || (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')?.textContent) || el.closest('label')?.textContent || el.textContent || '').replace(/\\s+/g, ' ').trim()
  return [...g.querySelectorAll('input, select, button, [tabindex="0"]')].map(name)`)
const inPanel = (sels) => app.ev(`
  const first = document.querySelector(${JSON.stringify(sels[0])})
  let s = first?.parentElement
  while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
  const b = (s ?? document.documentElement).getBoundingClientRect()
  const res = { panel: [Math.round(b.top), Math.round(b.bottom), Math.round(b.left), Math.round(b.right)] }
  for (const sel of ${JSON.stringify(sels)}) { const r = document.querySelector(sel)?.getBoundingClientRect(); res[sel] = !!r && r.height > 0 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.right <= b.right + 0.5 }
  return res`)
try {
  await wait(1500)
  // 1. New Music Project dialog, Vocal template
  await click('[data-hub="new-music"]', 800)
  out.templates = await app.ev(`return [...document.querySelector('[data-testid="nm-template"]').options].map((o) => o.value + '=' + o.textContent)`)
  await app.ev(`const s = document.querySelector('[data-testid="nm-template"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'vocal'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return s.value`)
  out.dialogText = await app.ev(`return (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 400)`)
  await app.shot(path.join(shotsDir, `${P}-newmusic-vocal-mirage-1366x768.png`))
  await click('[data-testid="nm-create"]', 2500)
  out.vocalTracks = await app.ev(`return [...document.querySelectorAll('[data-testid="arr-track-select"]')].map((e) => e.textContent.trim())`)
  out.vocalStrips = await app.ev(`return [...document.querySelectorAll('.mx-name')].map((e) => e.innerText.trim())`)
  out.takesNoticeOnEmptyVocal = await app.ev(`return !!document.querySelector('[data-testid="music-takes-notice"]')`)
  await app.ev(`document.querySelectorAll('[data-testid="arr-track-select"]')[0]?.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.vocalTakesHeading = await app.ev(`return [...document.querySelectorAll('.take-track h4')].map((e) => e.innerText.trim())`)
  await app.shot(path.join(shotsDir, `${P}-vocal-project-mirage-1366x768.png`))
  // 2. Takes panel
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const m = doc.music
  const sr = m.sampleRate
  const clipTrack = m.clips?.[0]?.trackId ?? m.tracks[0].id
  const trackId = clipTrack
  m.takes = [
    { id: 'tk1', sourceId: m.sources[0].id, sourceStart: 0, start: 0, length: sr * 2 },
    { id: 'tk2', sourceId: m.sources[0].id, sourceStart: 0, start: sr, length: sr * 2 },
    { id: 'tk3', sourceId: m.sources[0].id, sourceStart: 0, start: 0, length: sr * 3 }
  ]
  m.takeLanes = [{ id: 'lane1', trackId, takeIds: ['tk1', 'tk2', 'tk3'] }]
  writeFileSync(file, JSON.stringify(doc, null, 2))
  await app.open(file, { music: true })
  await wait(1500)
  const idx = m.tracks.findIndex((t) => t.id === trackId)
  await app.ev(`const b = document.querySelectorAll('[data-testid="arr-track-select"]')[${idx}]; b.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  out.panelShown = await app.ev(`return !!document.querySelector('[data-testid="take-lanes"]')`)
  await click('[data-testid="take-tk1"] button', 600)
  await click('[data-testid="take-tk2"] button', 600)
  out.afterPicks = await regions()
  out.takeUsed = await app.ev(`return [...document.querySelectorAll('[data-testid^="take-tk"]')].map((e) => e.dataset.testid + ':' + e.dataset.used + ':' + getComputedStyle(e).fontWeight + ':' + getComputedStyle(e).backgroundColor)`)
  const revealTakes = () => app.ev(`document.querySelector('[data-testid="take-lanes"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
  await revealTakes()
  out.takesInView = await inPanel([`[data-testid="comp-region-next-${trackId}-0"]`, `[data-testid="comp-region-remove-${trackId}-1"]`, `[data-testid="comp-clear-${trackId}"]`, `[data-testid="comp-fade-${trackId}"]`])
  out.takesNames = await names('[data-testid="take-lanes"]')
  out.takesNamesUnique = out.takesNames && new Set(out.takesNames).size === out.takesNames.length
  out.takesThemes = await allThemes('takes', revealTakes)
  out.regionFocus = await app.ev(`const li = document.querySelector('[data-testid="comp-region-${trackId}-0"]'); li.focus({ focusVisible: true }); await new Promise((r) => setTimeout(r, 300)); const cs = getComputedStyle(li); return { focused: document.activeElement === li, visible: li.matches(':focus-visible'), outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow }`)
  await app.shot(path.join(shotsDir, `${P}-takes-focus-mirage-1366x768.png`))
  out.regionAlign = await app.ev(`return [0, 1].map((i) => ['prev', 'next', 'remove'].map((k) => Math.round(document.querySelector('[data-testid="comp-region-' + k + '-${trackId}-' + i + '"]')?.getBoundingClientRect().left ?? -1)))`)
  out.regionAligned = JSON.stringify(out.regionAlign[0]) === JSON.stringify(out.regionAlign[1])
  // M1: press ArrowDown twice on the FOCUSED element (no re-focus between presses), then Delete on region 2.
  const pressActive = (k) => app.ev(`
    const el = document.activeElement
    el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 800))
    return document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null`)
  await app.ev(`document.querySelector('[data-testid="comp-region-${trackId}-0"]').focus(); return true`)
  out.focusAfterDown1 = await pressActive('ArrowDown')
  out.afterDown1 = await regions()
  out.focusAfterDown2 = await pressActive('ArrowDown')
  out.afterDown2 = await regions()
  out.takeUsedAfter = await app.ev(`return [...document.querySelectorAll('[data-testid^="take-tk"]')].map((e) => e.dataset.testid + ':' + e.dataset.used + ':' + getComputedStyle(e).fontWeight + ':' + getComputedStyle(e).backgroundColor + ':' + (e.querySelector('button')?.getAttribute('aria-label') ?? ''))`)
  await app.ev(`document.querySelector('[data-testid="comp-region-${trackId}-1"]').focus(); return true`)
  out.focusAfterDelete = await pressActive('Delete')
  out.afterDelete = await regions()
  out.m1 = out.focusAfterDown1 === `comp-region-${trackId}-0` && out.focusAfterDown2 === `comp-region-${trackId}-0` && /^comp-(region|clear)-/.test(out.focusAfterDelete ?? '') && out.afterDown1?.[0] !== out.afterPicks?.[0] && out.afterDown2?.[0] !== out.afterDown1?.[0]
  await app.ev(`document.activeElement?.blur(); return true`)
  // 3. Pitch correction group
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 600)); return true`)
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.tuneShown = await app.ev(`return !!document.querySelector('[data-testid="clip-tune"]')`)
  await app.ev(`const w = document.querySelector('[data-testid="insp-clip-tune-scale"]'); const s = w?.tagName === 'SELECT' ? w : w?.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'major'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.tuneApplyEnabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-tune-apply"]')?.disabled === false`)
  out.tuneRemoveDisabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-tune-remove"]')?.disabled === true`)
  const revealTune = () => app.ev(`
    const g = document.querySelector('[data-testid="clip-tune"]')?.closest('details')
    const head = g?.querySelector('summary')
    let s = g?.parentElement
    while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
    if (s && head) s.scrollTop += head.getBoundingClientRect().top - s.getBoundingClientRect().top
    await new Promise((r) => setTimeout(r, 300)); return !!g`)
  await revealTune()
  out.tuneInView = await inPanel(['[data-testid="insp-clip-tune-scale"]', '[data-testid="insp-clip-tune-speed"]', '[data-testid="insp-clip-tune-apply"]', '[data-testid="insp-clip-tune-remove"]'])
  out.tuneLimitLineGone = await app.ev(`return !document.querySelector('[data-testid="insp-clip-tune-limit"]')`)
  out.tuneGroupTooltip = await app.ev(`return document.querySelector('[data-testid="clip-tune"]')?.closest('details')?.querySelector('summary')?.title ?? null`)
  out.tuneSpeedTitle = await app.ev(`return document.querySelector('[data-testid="insp-clip-tune-speed"]')?.title ?? null`)
  out.tuneHeading = await app.ev(`return document.querySelector('[data-testid="clip-tune"]')?.closest('details')?.querySelector('summary')?.innerText.replace(/\\s+/g, ' ').trim() ?? null`)
  out.tuneNames = await names('[data-testid="clip-tune"]')
  out.stretchNames = await names('[data-testid="clip-stretch"]')
  out.inspectorButtons = await app.ev(`return [...document.querySelectorAll('[data-testid="music-inspector"] button, .lower-body button')].map((b) => b.textContent.trim()).filter((t) => /Remove|Clear|Apply/.test(t))`)
  out.tuneThemes = await allThemes('tune', revealTune)
  out.cmdSearch = await app.ev(`
    (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]'))?.click()
    await new Promise((r) => setTimeout(r, 400))
    const i = document.querySelector('.cmd-search input'); if (!i) return null
    const res = {}
    for (const q of ['pitch correction', 'comp', 'take']) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, q); i.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((r) => setTimeout(r, 400))
      res[q] = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim()).slice(0, 6)
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    return res`)
  // M3: fold the Pitch correction group, then run Ctrl K "Pitch correction…": the group opens and the Scale select has focus.
  await wait(400)
  out.cmdTune = await app.ev(`
    const g = document.querySelector('[data-testid="clip-tune"]')?.closest('details'); if (g) g.open = false
    document.activeElement?.blur()
    ;(document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]'))?.click()
    await new Promise((r) => setTimeout(r, 400))
    const i = document.querySelector('.cmd-search input'); if (!i) return { error: 'no search input' }
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'pitch correction'); i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 500))
    const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => /Pitch correction/.test(o.textContent))
    if (!opt) return { found: false }
    const enabled = opt.getAttribute('aria-disabled') !== 'true' && !opt.hasAttribute('disabled')
    opt.click()
    await new Promise((r) => setTimeout(r, 900))
    return { found: true, text: opt.textContent.replace(/\\s+/g, ' ').trim(), enabled, groupOpen: !!g?.open, focus: document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null }`)
  out.m3 = !!(out.cmdTune?.found && out.cmdTune.enabled && out.cmdTune.focus === 'insp-clip-tune-scale')
  // Track headers append the type badge ("Lead vocalaudio"), so compare the mixer strip names.
  out.m2 = JSON.stringify((out.vocalStrips ?? []).filter((n) => n && n !== 'Master')) === JSON.stringify(['Lead vocal', 'Harmony vocal', 'Backing track']) && out.takesNoticeOnEmptyVocal === false && !(out.vocalTakesHeading ?? []).some((h) => /takes takes/.test(h))
  out.pass = !!(out.panelShown && out.tuneShown && out.takesThemes.length === 7 && out.tuneThemes.length === 7 && out.m1 && out.m2 && out.m3 && out.regionAligned && out.tuneLimitLineGone)
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
