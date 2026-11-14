// check: oneoff owner=mx2i-monitor-panel retire-after=never
// MX2i cp3b + FIX-MX2i: Monitoring panel in the mixer Tools area. Checks: Tools title names monitoring, panel shown with the
// musicStudio flag, box headings, Dim round-trips through main, a cue gets an output pair and keeps the hearing limiter on, an
// unrouted cue shows "Not sent anywhere", a fresh project shows the "Add record inputs" line, tooltips, Talkback collapsed by
// default and opens in one click, Talk disabled (with reason) until a mic is chosen, a momentary Talk is released on window blur,
// Ctrl K finds the monitoring commands; MX2j: Solo mode AFL/PFL reaches main's state, Ctrl K finds "Solo mode"; shots in every theme at 1366x768 plus mirage at 1440x900 and 150%. Fresh isolated profile.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx2i-monitor-panel.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const selectJs = (testId, value) => `const s = document.querySelector('[data-testid="${testId}"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 800));`
const scrollTo = (testId) => `document.querySelector('[data-testid="${testId}"]')?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return true`

async function open(port, size, dpr) {
  const app = await startFresh({ port, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const tools = await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1200)); return d?.querySelector('summary')?.textContent ?? 'no tools'`)
  return { app, tools }
}

const out = {}
// Run 1: 1366x768 at 100%: behaviour + every theme.
{
  const { app, tools } = await open(9386, '1366x768', 1)
  try {
    out.toolsTitle = tools
    out.panel = await app.ev(`const p = document.querySelector('[data-testid="monitor-panel"]'); p?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); const r = p?.getBoundingClientRect(); return p ? { y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), winW: innerWidth, winH: innerHeight, dpr: devicePixelRatio } : 'no panel'`)
    out.headings = await app.ev(`return [...document.querySelectorAll('[data-testid="monitor-panel"] .monitor-box-head')].map((h) => h.textContent)`)
    out.talkbackOpenByDefault = await app.ev(`return document.querySelector('[data-testid="monitor-talkback"]')?.open`)
    out.noInputsLine = await app.ev(`return document.querySelector('[data-testid="monitor-cue-noinputs"]')?.textContent ?? null`)
    out.silentBefore = await app.ev(`return document.querySelector('[data-testid="monitor-cue-silent"]')?.textContent ?? null`)
    out.dim = await app.ev(`document.querySelector('[data-testid="monitor-dim"]').click(); await new Promise((r) => setTimeout(r, 800)); const m = await window.api.audio.monitor.get(); return { main: m?.state?.section?.dim, aria: document.querySelector('[data-testid="monitor-dim"]').getAttribute('aria-checked') }`)
    out.cue1 = await app.ev(`${selectJs('monitor-cue-out', '2')} const m = await window.api.audio.monitor.get(); const c = m?.state?.cues?.[0]; return { outL: c?.outL, outR: c?.outR, limiter: c?.limiter, ceilingDb: c?.ceilingDb, silentLine: document.querySelector('[data-testid="monitor-cue-silent"]')?.textContent ?? null }`)
    // The shared tooltip layer moves `title` into data-tip on first hover/focus, so read either.
    out.tipBoxes = await app.ev(`return [...document.querySelectorAll('[data-testid="monitor-panel"] .monitor-tip')].map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height) })`)
    out.tooltips = await app.ev(`const t = (id) => { const e = document.querySelector('[data-testid="' + id + '"]')?.closest('[title],[data-tip]'); return e?.getAttribute('title') ?? e?.getAttribute('data-tip') ?? null }; return { main: t('monitor-spk-main'), alt: t('monitor-spk-alt'), trim: t('monitor-trim-tip'), dim: t('monitor-dim'), mono: t('monitor-mono'), mute: t('monitor-mute'), fbGuard: t('monitor-fb-guard'), limiter: t('monitor-cue-limiter'), latch: t('monitor-tb-latch'), talk: t('monitor-talk-tip') }`)
    // MX2j: Solo mode. AFL selected in the panel -> main state soloMode 'afl'; the control and main agree after PFL as well.
    out.soloMode = await app.ev(`const st = async () => (await window.api.audio.monitor.get())?.state; const before = (await st())?.soloMode; document.querySelector('[data-testid="monitor-solo-afl"]').click(); await new Promise((r) => setTimeout(r, 800)); const afl = (await st())?.soloMode; const aflPressed = document.querySelector('[data-testid="monitor-solo-afl"]').getAttribute('aria-selected'); const label = document.querySelector('[data-testid="monitor-solo-afl"]').closest('.ui-segmented-field')?.querySelector('.ui-segmented-label')?.textContent ?? null; document.querySelector('[data-testid="monitor-solo-pfl"]').click(); await new Promise((r) => setTimeout(r, 800)); const pfl = (await st())?.soloMode; document.querySelector('[data-testid="monitor-solo-afl"]').click(); await new Promise((r) => setTimeout(r, 800)); const t = (id) => { const e = document.querySelector('[data-testid="' + id + '"]')?.closest('[title],[data-tip]'); return e?.getAttribute('title') ?? e?.getAttribute('data-tip') ?? null }; return { before, afl, aflPressed, label, pfl, final: (await st())?.soloMode, tips: { inPlace: t('monitor-solo-inplace'), afl: t('monitor-solo-afl'), pfl: t('monitor-solo-pfl') } }`)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.ev(scrollTo('monitor-panel'))
      await app.shot(path.join(shotsDir, `mx2j-monitor-solo-${t.id}-1366x768.png`))
    }
    await app.ev(look(THEMES[0]))
    // Cue 2 is left at "No output".
    out.cue2 = await app.ev(`document.querySelector('[data-testid="monitor-cue-2"]').click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('[data-testid="monitor-cue"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return { out: document.querySelector('[data-testid="monitor-cue-out"]').value, silentLine: document.querySelector('[data-testid="monitor-cue-silent"]')?.textContent ?? null }`)
    await app.shot(path.join(shotsDir, 'mx2i-monitor-cue-nooutput-mirage-1366x768.png'))
    // Talkback: one click on the summary opens it; Talk is disabled with a reason until a mic is chosen.
    out.talkbackOpen = await app.ev(`document.querySelector('[data-testid="monitor-talkback-sum"]').click(); await new Promise((r) => setTimeout(r, 400)); document.querySelector('[data-testid="monitor-talkback"]').scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return { open: document.querySelector('[data-testid="monitor-talkback"]').open, talkDisabled: document.querySelector('[data-testid="monitor-talk"]').disabled, talkTitle: (() => { const e = document.querySelector('[data-testid="monitor-talk-tip"]'); return e.getAttribute('title') ?? e.getAttribute('data-tip') })() }`)
    await app.shot(path.join(shotsDir, 'mx2i-monitor-talkback-mirage-1366x768.png'))
    // Momentary talk + focus loss: choose a mic, press with Space on the button, then the window loses focus (no keyup).
    out.talkBlur = await app.ev(`${selectJs('monitor-tb-input', '0')} const b = document.querySelector('[data-testid="monitor-talk"]'); const st = async () => (await window.api.audio.monitor.get())?.state; const mic = (await st())?.talkback?.input; b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); await new Promise((r) => setTimeout(r, 800)); const afterPress = (await st())?.talkbackOn; window.dispatchEvent(new Event('blur')); await new Promise((r) => setTimeout(r, 800)); const afterBlur = (await st())?.talkbackOn; b.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); await new Promise((r) => setTimeout(r, 800)); const again = (await st())?.talkbackOn; b.blur(); await new Promise((r) => setTimeout(r, 800)); const afterButtonBlur = (await st())?.talkbackOn; const tip = document.querySelector('[data-testid="monitor-talk-tip"]'); return { mic, afterPress, afterBlur, again, afterButtonBlur, talkTitle: tip.getAttribute('title') ?? tip.getAttribute('data-tip') }`)
    out.ctrlK = await app.ev(`document.body.focus(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const i = document.querySelector('input[role="combobox"]'); if (!i) return 'no search input'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'speakers'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const items = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 50)); set.call(i, 'talkback'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const tb = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 50)); set.call(i, 'AFL'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); const so = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.slice(0, 50)).filter((x) => /solo/i.test(x)); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return { speakers: items.slice(0, 4), talkback: tb.slice(0, 3), soloMode: so.slice(0, 3) }`)
  } finally {
    await app.stop()
  }
}
// Runs 2 and 3: mirage at 1440x900 (100%) and 1366x768 at 150%.
for (const [port, size, dpr, tag] of [[9387, '1440x900', 1, '1440x900'], [9388, '1366x768', 1.5, '1366x768@150']]) {
  const { app } = await open(port, size, dpr)
  try {
    out[`panel-${tag}`] = await app.ev(`document.querySelector('[data-testid="monitor-talkback-sum"]')?.click(); await new Promise((r) => setTimeout(r, 400)); const p = document.querySelector('[data-testid="monitor-panel"]'); p?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); const r = p?.getBoundingClientRect(); return p ? { w: Math.round(r.width), h: Math.round(r.height), winW: innerWidth, winH: innerHeight, dpr: devicePixelRatio, overflowX: p.scrollWidth > p.clientWidth } : 'no panel'`)
    await app.shot(path.join(shotsDir, `mx2i-monitor-mirage-${tag}.png`))
  } finally {
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
