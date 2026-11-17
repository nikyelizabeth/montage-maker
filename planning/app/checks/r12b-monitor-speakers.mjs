// check: oneoff owner=R12b-monitoring retire-after=never
// R12b-monitoring: Monitoring panel speaker setup. Checks: setup collapsed by default and opens in one click; default map
// (Out 1 / Out 2 / no Sub) shown; Bass management disabled until a Sub output is chosen; choosing Sub = Out 3 and turning bass
// management on reaches main's state (speakerMaps.main) and shows the Crossover slider; summary says "(custom)"; Alt keeps the
// default map; tooltips; no horizontal overflow. Shots: 7 themes at 1366x768, mirage at 1440x900 and 1366x768 at 150 %.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-monitor-speakers.mjs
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
  await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1200)); return true`)
  return app
}

const out = {}
const failures = []
const expect = (ok, what) => { if (!ok) failures.push(what) }
{
  const app = await open(9391, '1366x768', 1)
  try {
    out.closed = await app.ev(`const d = document.querySelector('[data-testid="monitor-speaker-setup"]'); return d ? { open: d.open, summary: d.querySelector('summary')?.textContent } : 'no setup'`)
    expect(out.closed?.open === false && out.closed?.summary === 'Main speaker setup', 'setup collapsed with plain summary')
    out.opened = await app.ev(`document.querySelector('[data-testid="monitor-speaker-setup-sum"]').click(); await new Promise((r) => setTimeout(r, 400)); const v = (id) => document.querySelector('[data-testid="' + id + '"]')?.value; return { open: document.querySelector('[data-testid="monitor-speaker-setup"]').open, left: v('monitor-spk-out-left'), right: v('monitor-spk-out-right'), sub: v('monitor-spk-out-sub'), bassDisabled: document.querySelector('[data-testid="monitor-spk-bass"]').disabled, xover: !!document.querySelector('[data-testid="monitor-spk-xover"]') }`)
    expect(out.opened?.open && out.opened.left === '0' && out.opened.right === '1' && out.opened.sub === 'none' && out.opened.bassDisabled && !out.opened.xover, 'default map, bass disabled')
    await app.ev(scrollTo('monitor-speaker-setup'))
    await app.shot(path.join(shotsDir, 'r12b-monitor-speakers-default-mirage-1366x768.png'))
    out.sub = await app.ev(`${selectJs('monitor-spk-out-sub', '2')} document.querySelector('[data-testid="monitor-spk-bass"]').click(); await new Promise((r) => setTimeout(r, 800)); const m = (await window.api.audio.monitor.get())?.state?.speakerMaps; return { mainSub: m?.main?.sub?.out, mainBass: m?.main?.bassManagement, altSub: m?.alt?.sub?.out, xover: !!document.querySelector('[data-testid="monitor-spk-xover"]'), summary: document.querySelector('[data-testid="monitor-speaker-setup-sum"]').textContent, bassAria: document.querySelector('[data-testid="monitor-spk-bass"]').getAttribute('aria-checked') }`)
    expect(out.sub?.mainSub === 2 && out.sub.mainBass === true && out.sub.altSub === -1 && out.sub.xover && out.sub.summary === 'Main speaker setup (custom)' && out.sub.bassAria === 'true', 'sub + bass management reach main')
    out.tooltips = await app.ev(`const t = (id) => { const e = document.querySelector('[data-testid="' + id + '"]'); const h = e?.closest('[title],[data-tip]') ?? e; return h?.getAttribute('title') ?? h?.getAttribute('data-tip') ?? null }; return { trim: t('monitor-spk-trim-left'), delay: t('monitor-spk-delay-left'), bass: t('monitor-spk-bass'), xover: t('monitor-spk-xover') }`)
    expect(Object.values(out.tooltips ?? {}).every((x) => typeof x === 'string' && x.length > 10), 'tooltips present')
    out.alt = await app.ev(`document.querySelector('[data-testid="monitor-spk-alt"]').click(); await new Promise((r) => setTimeout(r, 800)); return { summary: document.querySelector('[data-testid="monitor-speaker-setup-sum"]')?.textContent, sub: document.querySelector('[data-testid="monitor-spk-out-sub"]')?.value }`)
    expect(out.alt?.summary === 'Alt speaker setup' && out.alt.sub === 'none', 'Alt keeps the default map')
    await app.ev(`document.querySelector('[data-testid="monitor-spk-main"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.ev(scrollTo('monitor-speaker-setup'))
      await app.shot(path.join(shotsDir, `r12b-monitor-speakers-${t.id}-1366x768.png`))
    }
    out.overflow = await app.ev(`const p = document.querySelector('[data-testid="monitor-panel"]'); const s = document.querySelector('[data-testid="monitor-speaker-setup"]'); return { panel: p.scrollWidth > p.clientWidth, setup: s.scrollWidth > s.clientWidth }`)
    expect(!out.overflow?.panel && !out.overflow?.setup, 'no horizontal overflow at 1366x768')
  } finally {
    await app.stop()
  }
}
for (const [port, size, dpr, tag] of [[9392, '1440x900', 1, '1440x900'], [9393, '1366x768', 1.5, '1366x768@150']]) {
  const app = await open(port, size, dpr)
  try {
    out[`setup-${tag}`] = await app.ev(`document.querySelector('[data-testid="monitor-speaker-setup-sum"]')?.click(); await new Promise((r) => setTimeout(r, 400)); ${selectJs('monitor-spk-out-sub', '2')} document.querySelector('[data-testid="monitor-spk-bass"]')?.click(); await new Promise((r) => setTimeout(r, 800)); const box = document.querySelector('[data-testid="monitor-speaker-setup"]'); box?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); const rc = box?.getBoundingClientRect(); return box ? { w: Math.round(rc.width), h: Math.round(rc.height), overflowX: box.scrollWidth > box.clientWidth } : 'no setup'`)
    expect(out[`setup-${tag}`]?.overflowX === false, `no overflow at ${tag}`)
    await app.shot(path.join(shotsDir, `r12b-monitor-speakers-mirage-${tag}.png`))
  } finally {
    await app.stop()
  }
}
out.result = failures.length === 0 ? 'PASS' : `FAIL: ${failures.join('; ')}`
console.log(JSON.stringify(out, null, 1))
