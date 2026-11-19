// check: regression owner=R14-modulation-video-b retire-after=never
// R14-modulation-video-c: panel lanes are drawn: a lane row plays (no notice), "Apply to" lists Picture + the timeline lanes,
// and the Preview fades lane p1 between frame A and B only with its lane binding (control project without it).
// "Modulate picture" (Labs labs.pictureModulation) in the Music Video studio's Modulation dialog: hidden with the flag off,
// shown on every modulator card with it on; notices (single layer not drawn yet, audio follower, switched off); adding a
// picture setting is one command; Ctrl K finds "Modulate picture…" and opens the dialog. Shots in 7 themes at 100% and 150%.
// FIX-R14-modulation-video-b-review: the picture part is its own group (divider, heading, rows, "Add" picker); state shots of the
// switched-off, audio follower and empty cards in mirage/light/hc at 100/150%; the lane row shows the timeline name ("Main"), not
// "p1"; Ctrl K "Modulate picture…" focuses the first picture picker; a real-key Tab walk Depth -> Response -> Remove.
// FIX-R14-modulation-video-c-review: setting and target are ONE add line "Add [setting] to [target]" (setting first in DOM and
// on screen, same top); Ctrl K lands on its first control; a real-key Tab walk Add -> to.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs 1366x768
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
// The empty music section of shared/music/model.ts (emptyMusicSection); hw.ps1 runs plain node, so no .ts import here.
const emptySection = () => ({ version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], tracks: [], master: { gainDb: 0 }, markers: [] })

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const SCALES = [100, 150]
const look = (t, scale) => `const r = document.documentElement; r.style.zoom = ${scale === 100 ? "''" : `'${scale / 100}'`}; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); window.dispatchEvent(new Event('resize')); await new Promise((x) => setTimeout(x, 600)); return true`
const labs = (on) => `const k = 'montage.labs.flags'; let v = {}; try { v = JSON.parse(localStorage.getItem(k) || '{}') } catch {} v['labs.pictureModulation'] = ${on}; localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new CustomEvent('montage-labs-changed', { detail: v })); await new Promise((r) => setTimeout(r, 400)); return true`
const toMusicVideo = `let b = document.querySelector('[data-studio="combined"]')
  if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^(Music Video|Combined)/.test(x.textContent.trim())) } }
  if (!b) return { switched: false }
  b.click(); await new Promise((r) => setTimeout(r, 1200))
  ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500))
  const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); await new Promise((r) => setTimeout(r, 700))
  const full = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Full mixer…'); full?.click(); await new Promise((r) => setTimeout(r, 1200))
  return { switched: true, full: !!full, panel: !!document.querySelector('.mixer-panel [data-testid="mixer-song"]') }`
const DLG = '[data-testid="modulation-dialog"]'
const STATE_THEMES = ['mirage', 'light', 'hc']
// [shot name, card id, element that shows the state]
const STATES = [['off', 'm-off', '[data-testid="mod-picture-why"]'], ['follower', 'm-fol', '[data-testid="mod-picture-follower"]'], ['empty', 'm-empty', 'select[data-testid="mod-picture-add"]']]
/** Real key presses through DevTools (Tab moves focus only with trusted input). */
async function keyboard() {
  const ts = await app.targets()
  const ws = new WebSocket(ts[0].webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk, shift = false) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 })
    await wait(150)
  }
  return { press, close: () => ws.close() }
}
const MOD_BTN = '.mixer-panel [data-testid="mixer-song"] [data-testid="mixer-modulation"]'

const app = await startFresh({ port: size === '1366x768' ? 9431 : 9432, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' } })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
async function poll(body, timeout = 8000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const shot = async (name) => { const f = path.join(shotsDir, `r14-modulation-video-${name}-${size}.png`); await app.shot(f); out.shots.push(path.basename(f)) }
const openDialog = async () => {
  if (await app.ev(`return !!document.querySelector('${DLG}')`)) return true
  await app.ev(`document.querySelector('${MOD_BTN}')?.scrollIntoView({ block: 'nearest' }); document.querySelector('${MOD_BTN}')?.click(); return true`)
  return poll(`return !!document.querySelector('${DLG}')`, 5000)
}
const closeDialog = () => app.ev(`const d = document.querySelector('${DLG}')?.closest('[role="dialog"]'); d?.querySelector('[aria-label*="lose" i]')?.click(); await new Promise((r) => setTimeout(r, 400)); return !document.querySelector('${DLG}')`)
const picture = `return [...document.querySelectorAll('${DLG} [data-testid="mod-card"]')].map((c) => ({ id: c.dataset.modId, section: !!c.querySelector('[data-testid="mod-picture"]'), rows: [...c.querySelectorAll('[data-testid="mod-picture-row"]')].map((r) => ({ name: r.querySelector('.mod-target-name')?.textContent, why: r.querySelector('[data-testid="mod-picture-why"]')?.textContent?.trim() ?? null })), add: !!c.querySelector('[data-testid="mod-picture-add"]'), follower: c.querySelector('[data-testid="mod-picture-follower"]')?.textContent?.trim() ?? null }))`
const geometry = `const d = document.querySelector('${DLG}').closest('[role="dialog"]') ?? document.querySelector('${DLG}'); const r = d.getBoundingClientRect(); const l = document.querySelector('${DLG} .mod-list')
  const rows = [...document.querySelectorAll('${DLG} [data-testid="mod-picture-row"]')].map((x) => { const b = x.getBoundingClientRect(), c = x.closest('.mod-card').getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5 })
  const z = parseFloat(document.documentElement.style.zoom || '1')
  // getBoundingClientRect is already in zoomed window pixels (150%: a 620 px dialog measures 930)
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, hScroll: l.scrollWidth > l.clientWidth + 1, rowsInCards: rows.every(Boolean), rows: rows.length, dialog: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], win: [innerWidth, innerHeight], z }`

try {
  await wait(1500)
  const file = app.path('r14mv.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const s = emptySection()
  s.tracks = [{ id: 't1', type: 'audio', name: 'Beat', gainDb: 0, pan: 0, mute: false, solo: false, color: '#2ec4b6', clips: [] }]
  s.loop = { start: 0, end: 4 * s.sampleRate, enabled: true }
  s.modulators = [
    { id: 'm-step', name: 'Step sequence 1', kind: 'step', bipolar: false, stepBeats: 1, steps: [0, 1], targets: [] },
    { id: 'm-off', name: 'LFO 1', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 1, enabled: false, targets: [] },
    { id: 'm-fol', name: 'Audio follower 1', kind: 'follower', bipolar: false, source: { track: 't1' }, targets: [] },
    { id: 'm-empty', name: 'LFO 2', kind: 'lfo', bipolar: false, shape: 'sine', rateHz: 2, targets: [] },
    // R14-modulation-video-c: two-beat steps (0 on beats 0-1, 1 on beats 2-3) fade lane p1; m-step is on the same step at A and B
    { id: 'm-lane', name: 'Step sequence 2', kind: 'step', bipolar: false, stepBeats: 2, steps: [0, 1], targets: [] }
  ]
  const base = [
    { modulator: 'm-step', layer: 'output', prop: 'opacity', depth: -0.5 },
    { modulator: 'm-step', layer: 'p1', prop: 'scale', depth: 0.2 },
    { modulator: 'm-off', layer: 'output', prop: 'blur', depth: 0.2 }
  ]
  const laneFade = { modulator: 'm-lane', layer: 'p1', prop: 'opacity', depth: -1 }

  // Preview moves lane p1 (cp2): frames A (0.25 s, beat 0.5) and B (1.25 s, beat 2.5) with and without the lane fade.
  // m-step (whole picture, lane size) is on step 0 at both frames, so only m-lane differs between A and B.
  const blocks = (t) => `const e = window.__mmPreview; e.pause(); e.seek(${t}); await e.settled(15000); await new Promise((r) => setTimeout(r, 300))
    const c = e.canvas; const g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0)
    const d = x.getImageData(0, 0, g.width, g.height).data; const N = 4; const sum = new Array(N * N).fill(0), cnt = new Array(N * N).fill(0)
    for (let y = 0; y < g.height; y += 2) for (let X = 0; X < g.width; X += 2) { const i = (y * g.width + X) * 4; const b = Math.min(N - 1, Math.floor(y * N / g.height)) * N + Math.min(N - 1, Math.floor(X * N / g.width)); sum[b] += (d[i] + d[i + 1] + d[i + 2]) / 3; cnt[b]++ }
    return { means: sum.map((v, i) => Math.round(v / Math.max(1, cnt[i]))), png: g.toDataURL('image/png') }`
  // the Preview canvas itself (the page may show another step; the engine still draws every frame it is asked for)
  const canvasShot = (name, r) => {
    if (!r?.png) return
    const f = path.join(shotsDir, `r14-modulation-video-${name}-${size}.png`)
    fs.writeFileSync(f, Buffer.from(r.png.replace(/^data:image\/png;base64,/, ''), 'base64'))
    out.shots.push(path.basename(f))
  }
  const pair = async (name, list) => {
    project.music = { ...s, visualModulation: list }
    const f = app.path(`r14mv-${name}.montage.json`)
    fs.writeFileSync(f, JSON.stringify(project))
    await app.open(f, { music: true })
    await wait(1500)
    const ra = await app.ev(blocks(0.25), 30000)
    canvasShot(`${name}-frameA`, ra)
    const rb = await app.ev(blocks(1.25), 30000)
    canvasShot(`${name}-frameB`, rb)
    const a = ra?.means
    const b = rb?.means
    return { a, b, drop: a && b ? a.map((v, i) => v - b[i]) : null }
  }
  out.control = await pair('control', base)
  out.lane = await pair('lane', [...base, laneFade])
  // the lane's cells get darker from A to B only with the lane fade (beyond what the footage itself does in the control)
  const extra = out.lane.drop && out.control.drop ? out.lane.drop.map((v, i) => v - out.control.drop[i]) : []
  out.laneExtra = extra
  check('Preview: lane p1 fades between frame A and B only with its lane binding (control without it)', extra.length === 16 && Math.max(...extra) > 25, { extra, control: out.control.drop, lane: out.lane.drop })

  s.visualModulation = [...base, laneFade]
  project.music = s
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1200)
  await app.ev(labs(false))
  const sw = await app.ev(toMusicVideo)
  check('Music Video full mixer shows the song mix', sw?.switched && sw.panel, sw)

  // flag off: the dialog has no picture section
  check('Modulation… opens in Music Video', await openDialog())
  out.off = await app.ev(picture)
  check('Labs off: no "Modulate picture" anywhere', out.off?.length === 5 && out.off.every((c) => !c.section), out.off)
  await closeDialog()

  // flag on
  await app.ev(labs(true))
  check('dialog opens again', await openDialog())
  out.on = await app.ev(picture)
  const card = (id) => out.on?.find((c) => c.id === id)
  check('Labs on: every card has the picture section', out.on?.length === 5 && out.on.every((c) => c.section), out.on)
  check('step card: Picture · Opacity plays; the lane row has the timeline name (not "p1") and plays too (no notice)', card('m-step')?.rows.some((r) => r.name === 'Picture · Opacity' && !r.why) && card('m-step')?.rows.some((r) => /^(Main|Panel 1 - .+) · Size$/.test(r.name) && !r.why) && !card('m-step')?.rows.some((r) => /\bp1\b/.test(r.name)), card('m-step'))
  check('lane card: the lane fade row plays (no single-layer notice)', card('m-lane')?.rows.length === 1 && /^(Main|Panel 1 - .+) · Opacity$/.test(card('m-lane').rows[0].name) && !card('m-lane').rows[0].why, card('m-lane'))
  // "Apply to": Picture first, then the timeline's lanes by their timeline names (never "p1")
  out.targets = await app.ev(`const sel = document.querySelector('${DLG} [data-mod-id="m-empty"] select[data-testid="mod-picture-target"]'); return sel ? { label: sel.closest('.ui-textfield')?.querySelector('label')?.textContent ?? null, options: [...sel.options].map((o) => [o.value, o.textContent]) } : null`)
  check('"to" target lists Picture, then the timeline lanes by name', out.targets?.label === 'to' &&out.targets.options[0]?.[1] === 'Picture' && out.targets.options.length >= 2 && out.targets.options.slice(1).every(([v, t]) => /^p\d+$/.test(v) && !/\bp\d+\b/.test(t)), out.targets)
  check('empty card: picker offers "Choose a picture setting…"', !!card('m-empty')?.add && card('m-empty')?.rows.length === 0 && await app.ev(`return document.querySelector('${DLG} [data-mod-id="m-empty"] select[data-testid="mod-picture-add"] option')?.textContent === 'Choose a picture setting…'`), card('m-empty'))
  // group: divider + heading first, then the rows, then the "Add" picker (no paragraph text)
  out.group = await app.ev(`return [...document.querySelectorAll('${DLG} [data-testid="mod-picture"]')].map((g) => {
    const kids = [...g.children].map((k) => k.matches('[data-testid="mod-picture-head"]') ? 'head' : k.matches('ul') ? 'rows' : k.matches('[data-testid="mod-picture-addline"]') ? 'addline' : k.querySelector('select[data-testid="mod-picture-add"]') ? 'add' : k.querySelector('select[data-testid="mod-picture-target"]') ? 'target' : k.matches('.ui-notice, [data-testid="mod-picture-follower"]') || k.querySelector('[data-testid="mod-picture-follower"]') ? 'notice' : k.tagName.toLowerCase())
    const cs = getComputedStyle(g); const head = g.querySelector('[data-testid="mod-picture-head"]')
    // the add line: "Add [setting]" then "to [target]" on ONE visual line (same top), setting first in DOM and on screen
    const line = g.querySelector('[data-testid="mod-picture-addline"]')
    const a = line?.querySelector('select[data-testid="mod-picture-add"]'), t = line?.querySelector('select[data-testid="mod-picture-target"]')
    const ab = a?.getBoundingClientRect(), tb = t?.getBoundingClientRect()
    const addLine = line ? { labels: [...line.querySelectorAll('label')].map((l) => l.textContent), domOrder: [...line.querySelectorAll('select')].map((s) => s.dataset.testid), oneLine: !t || (!!ab && Math.abs(ab.top - tb.top) < 1), settingLeft: !t || (!!ab && ab.right <= tb.left + 0.5) } : null
    return { kids, border: parseFloat(cs.borderTopWidth), head: head?.textContent, labelled: g.getAttribute('aria-labelledby') === head?.id, addLine, paragraphs: g.querySelectorAll('p').length }
  })`)
  check('picture group: divider, heading "Modulate picture" first, rows, then ONE add line "Add [setting] to [target]"; no paragraph', out.group?.length === 5 && out.group.every((x) => x.kids[0] === 'head' && x.head === 'Modulate picture' && x.labelled && x.border > 0 && x.paragraphs === 0 && (x.kids.indexOf('rows') < 0 || x.kids.indexOf('rows') === 1) && !x.kids.includes('add') && !x.kids.includes('target') && (x.addLine === null || (x.kids[x.kids.length - 1] === 'addline' && x.addLine.labels[0] === 'Add' && (x.addLine.labels.length === 1 || x.addLine.labels[1] === 'to') && x.addLine.domOrder[0] === 'mod-picture-add' && x.addLine.oneLine && x.addLine.settingLeft))), out.group)
  check('switched-off LFO: its blur row has a notice', card('m-off')?.rows.some((r) => /Blur/.test(r.name) && !!r.why), card('m-off'))
  check('audio follower: notice instead of the picture picker', /audio follower cannot move picture/i.test(card('m-fol')?.follower ?? '') && !card('m-fol')?.add, card('m-fol'))
  // add Saturation on the step card (one setVisualModulation command)
  out.added = await app.ev(`const sel = document.querySelector('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-add"] select') ?? document.querySelector('${DLG} [data-mod-id="m-step"] select[data-testid="mod-picture-add"]')
    if (!sel) return { sel: false }
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, 'saturation'); sel.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 600))
    return { sel: true, rows: [...document.querySelectorAll('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-row"] .mod-target-name')].map((x) => x.textContent) }`)
  check('choosing Saturation adds a "Picture · Saturation" row', out.added?.rows?.includes('Picture · Saturation'), out.added)
  // R14-modulation-video-c: Apply to = the first lane, then a setting -> a lane row that plays
  out.laneAdd = await app.ev(`const pick = (sel, v) => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, v); sel.dispatchEvent(new Event('change', { bubbles: true })) }
    const card = () => document.querySelector('${DLG} [data-mod-id="m-lane"]')
    const t = card()?.querySelector('select[data-testid="mod-picture-target"]'); if (!t) return { target: false }
    pick(t, 'p1'); await new Promise((r) => setTimeout(r, 300))
    const a = card()?.querySelector('select[data-testid="mod-picture-add"]'); if (!a) return { add: false }
    pick(a, 'positionX'); await new Promise((r) => setTimeout(r, 600))
    return { rows: [...card().querySelectorAll('[data-testid="mod-picture-row"]')].map((r) => ({ name: r.querySelector('.mod-target-name')?.textContent, why: r.querySelector('[data-testid="mod-picture-why"]')?.textContent ?? null })) }`)
  check('Apply to a lane + Position left/right adds a lane row that plays', out.laneAdd?.rows?.some((r) => /^(Main|Panel 1 - .+) · Position left\/right$/.test(r.name) && !r.why), out.laneAdd)
  out.undo = await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return [...document.querySelectorAll('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-row"] .mod-target-name')].map((x) => x.textContent)`)
  out.undoNote = 'Ctrl+Z while the dialog is open (informational; undo naming is unit-tested)'

  for (const scale of SCALES) for (const t of THEMES) {
    await app.ev(look(t, scale))
    await app.ev(`const c = document.querySelector('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture"]'); c?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
    const g = await app.ev(geometry)
    check(`${t.id} ${scale}%: dialog inside the window, rows inside their cards, no sideways scroll`, g?.inside && g.rowsInCards && !g.hScroll, g)
    await shot(`${t.id}${scale === 150 ? '-150' : ''}`)
    // review #2: the switched-off, audio follower and empty states, each scrolled into view (mirage, light, hc)
    if (!STATE_THEMES.includes(t.id)) continue
    for (const [state, id, sel] of STATES) {
      const v = await app.ev(`const c = document.querySelector('${DLG} [data-mod-id="${id}"]'); const g = c?.querySelector('[data-testid="mod-picture"]'); g?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300))
        const n = c?.querySelector('${sel}'); if (!n) return { found: false }
        const b = n.getBoundingClientRect(), cb = c.getBoundingClientRect(), l = document.querySelector('${DLG} .mod-list').getBoundingClientRect(), cs = getComputedStyle(n.matches('.ui-notice') ? n : (n.closest('.ui-notice') ?? n))
        return { found: true, text: n.textContent.trim().slice(0, 120), inCard: b.left >= cb.left - 0.5 && b.right <= cb.right + 0.5 && b.top >= cb.top - 0.5 && b.bottom <= cb.bottom + 0.5, visible: b.top >= l.top - 0.5 && b.bottom <= l.bottom + 0.5, boxed: parseFloat(cs.borderTopWidth) > 0 || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || n.tagName === 'SELECT' }`)
      check(`${t.id} ${scale}% ${state}: shown inside its card, in view, boxed`, v?.found && v.inCard && v.visible && v.boxed, v)
      await shot(`state-${state}-${t.id}${scale === 150 ? '-150' : ''}`)
    }
  }
  await app.ev(look(THEMES[0], 100))

  // review #5: one real-key Tab walk through a picture row: Depth -> Response -> Remove
  const keys = await keyboard()
  out.tab = []
  await app.ev(`const r = document.querySelector('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-row"]'); r?.scrollIntoView({ block: 'center' }); r?.querySelector('input[type="range"]')?.focus(); return true`)
  const focusName = `const a = document.activeElement; return a?.type === 'range' ? 'Depth' : a?.matches('[data-testid="mod-picture-curve"]') ? 'Response' : a?.matches('[data-testid="mod-picture-remove"]') ? 'Remove' : (a?.tagName ?? 'none') + ':' + (a?.getAttribute('data-testid') ?? '')`
  out.tab.push(await app.ev(focusName))
  for (let i = 0; i < 2; i++) { await keys.press('Tab', 'Tab', 9); out.tab.push(await app.ev(focusName)) }
  keys.close()
  check('Tab walk in a picture row: Depth -> Response -> Remove', out.tab.join(',') === 'Depth,Response,Remove', out.tab)
  // FIX-R14-modulation-video-c-review #2: the add line in visual order: setting ("Add") -> target ("to")
  const keys2 = await keyboard()
  out.tabAdd = []
  await app.ev(`const s = document.querySelector('${DLG} [data-mod-id="m-step"] select[data-testid="mod-picture-add"]'); s?.scrollIntoView({ block: 'center' }); s?.focus(); return true`)
  const addName = `const a = document.activeElement; return a?.matches('[data-testid="mod-picture-add"]') ? 'Add' : a?.matches('[data-testid="mod-picture-target"]') ? 'to' : (a?.tagName ?? 'none') + ':' + (a?.getAttribute('data-testid') ?? '')`
  out.tabAdd.push(await app.ev(addName))
  await keys2.press('Tab', 'Tab', 9); out.tabAdd.push(await app.ev(addName))
  keys2.close()
  check('Tab walk in the add line: Add (setting) -> to (target)', out.tabAdd.join(',') === 'Add,to', out.tabAdd)
  await closeDialog()

  // Ctrl K: the command is found and opens the dialog
  out.ctrlk = await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700))
    const input = document.querySelector('[role="dialog"] input[type="search"], [role="dialog"] input[type="text"], [role="combobox"]')
    if (!input) return { input: false }
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, 'Modulate picture'); input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 600))
    const hit = [...document.querySelectorAll('[role="option"], [role="dialog"] li, [role="dialog"] button')].find((x) => /Modulate picture/.test(x.textContent))
    return { input: true, hit: hit?.textContent?.trim().slice(0, 80) ?? null }`)
  await shot('ctrlk-mirage')
  out.ctrlkRun = await app.ev(`const hit = [...document.querySelectorAll('[role="option"], [role="dialog"] li, [role="dialog"] button')].find((x) => /Modulate picture/.test(x.textContent)); hit?.click(); await new Promise((r) => setTimeout(r, 800)); return !!document.querySelector('${DLG}')`)
  check('Ctrl K finds "Modulate picture…" and it opens Modulation', !!out.ctrlk?.hit && out.ctrlkRun, { ...out.ctrlk, opened: out.ctrlkRun })
  // review #4: it lands on the first card's picture picker (the step card is first)
  out.ctrlkFocus = await app.ev(`await new Promise((r) => setTimeout(r, 300)); const a = document.activeElement; const sel = document.querySelector('${DLG} [data-testid="mod-card"] select[data-testid="mod-picture-add"]'); const b = sel?.getBoundingClientRect(), l = document.querySelector('${DLG} .mod-list')?.getBoundingClientRect()
    return { onPicker: !!sel && a === sel, card: a?.closest('[data-testid="mod-card"]')?.dataset.modId ?? null, testid: a?.getAttribute('data-testid') ?? a?.tagName, inView: !!b && !!l && b.top >= l.top - 0.5 && b.bottom <= l.bottom + 0.5 }`)
  out.ctrlkFirst = await app.ev(`const a = document.activeElement; const line = a?.closest('[data-testid="mod-picture-addline"]'); return !!line && line.querySelector('select') === a`)
  check('Ctrl K focus is the first control of the add line', out.ctrlkFirst, out.ctrlkFirst)
  check('Ctrl K "Modulate picture…" focuses the first picture picker, scrolled into view', out.ctrlkFocus?.onPicker && out.ctrlkFocus.card === 'm-step' && out.ctrlkFocus.inView, out.ctrlkFocus)
  await shot('ctrlk-focus-mirage')
  // "Modulation…" keeps its plain opening (Dialog's first focusable control, not the picture picker)
  await closeDialog()
  check('Modulation… still opens without the picture focus', await openDialog() && await app.ev(`await new Promise((r) => setTimeout(r, 300)); return document.activeElement?.getAttribute('data-testid') !== 'mod-picture-add'`))
  await closeDialog()
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  fs.writeFileSync(path.join(shotsDir, `r14-modulation-video-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED')
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
