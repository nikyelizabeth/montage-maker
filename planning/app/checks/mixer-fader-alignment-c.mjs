// check: oneoff owner=mixer-fader-alignment-c retire-after=never
// FIX-mixer-fader-alignment-overflow-c: real-app rect test of the strip faders in the Music page mixer and the Music Video
// "Full mixer…" panel (+ its bottom drawer strips and the popped-out mixer), at 1366x768, 1920x1080, 1366x620, UI scale
// 100/125/150 % (root zoom, as the app's uiScale), Mirage + Light, mute off/on.
// The project is a temp copy of planning/spikes/tm/f1.montage.json with a 6-track song (the shared fixture is never written).
// PNG: planning/app/shots/mixc-<page>-<size>-<scale>-<theme>[-mute].png
// Run: node planning/app/checks/mixer-fader-alignment-c.mjs   (after npm run build)   [MIXC_SIZES=1366x768,... to limit]
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

let fails = 0
const log = (ok, n, d) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 700)) }
const SIZES = (process.env.MIXC_SIZES ?? '1366x768,1920x1080,1366x620').split(',')
const SCALES = [100, 125, 150]
const THEMES = [{ name: 'mirage', skin: 'mirage' }, { name: 'light', skin: 'light' }]

// In-page measurement of every fader inside `scope` (strips + master). Viewport = #root (the app fills the window; same
// coordinate space as the strips whatever the zoom).
const MEASURE = (scope) => `
  const scope = document.querySelector(${JSON.stringify(scope)})
  if (!scope) return { missing: ${JSON.stringify(scope)} }
  const b = (e) => e.getBoundingClientRect()
  // Scroll the first fader into view (the mixer area scrolls when the window is short), then test against what is visible:
  // the window (#root) cut by every scrolling ancestor of the fader.
  scope.querySelector('.mu-fader-row .mu-slider.v')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  await new Promise((r) => setTimeout(r, 250))
  const root = b(document.getElementById('root'))
  const clipOf = (el) => { let c = { top: root.top, bottom: root.bottom, left: root.left, right: root.right }
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p)
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowY + cs.overflowX)) { const r = b(p); c = { top: Math.max(c.top, r.top), bottom: Math.min(c.bottom, r.bottom), left: Math.max(c.left, r.left), right: Math.min(c.right, r.right) } } }
    return c }
  const firstFader = scope.querySelector('.mu-fader-row .mu-slider.v')
  // vertical: visible clip; horizontal: the window (strips past the row's right edge scroll sideways by design)
  const vp = firstFader ? { ...clipOf(firstFader), left: root.left, right: root.right } : root
  const scroller = scope.querySelector('[data-testid="mixer-strips"]')
  const sr = scroller ? b(scroller) : null
  const rows = [...scope.querySelectorAll('[data-testid="mixer-strip"], [data-testid="mixer-master"]')].map((s) => {
    const c = b(s), master = s.getAttribute('data-testid') === 'mixer-master'
    const sl = s.querySelector('.mu-fader-row .mu-slider.v'), th = sl?.querySelector('.mu-slider-thumb')
    const a = sl ? b(sl) : null, t = th ? b(th) : null
    const visible = master || !sr || (c.right > sr.left + 1 && c.left < sr.right - 1)
    return { master, visible, name: (s.querySelector('.mx-name')?.textContent ?? (master ? 'Master' : '?')).trim().slice(0, 12),
      top: a ? Math.round(a.top * 10) / 10 : null, bottom: a ? Math.round(a.bottom * 10) / 10 : null,
      trackInStrip: !!a && a.left >= c.left - 0.5 && a.right <= c.right + 0.5 && a.top >= c.top - 0.5 && a.bottom <= c.bottom + 0.5,
      thumbInTrack: !!t && !!a && t.top >= a.top - 0.5 && t.bottom <= a.bottom + 0.5 && t.left >= c.left - 0.5 && t.right <= c.right + 0.5,
      inViewport: !!a && a.top >= vp.top - 0.5 && a.bottom <= vp.bottom + 0.5 && (master ? c.left >= vp.left - 0.5 && c.right <= vp.right + 0.5 : a.left >= vp.left - 0.5 && a.right <= vp.right + 0.5) }
  })
  const vis = rows.filter((r) => r.visible && r.top !== null)
  const tops = vis.map((r) => r.top), bottoms = vis.map((r) => r.bottom)
  const spread = (xs) => xs.length ? Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10 : -1
  const sc = scope.getBoundingClientRect()
  return { strips: rows.length, visible: vis.length, master: rows.some((r) => r.master),
    topSpread: spread(tops), bottomSpread: spread(bottoms),
    badTrack: vis.filter((r) => !r.trackInStrip).map((r) => r.name), badThumb: vis.filter((r) => !r.thumbInTrack).map((r) => r.name),
    outOfView: vis.filter((r) => !r.inViewport).map((r) => r.name + '@' + r.top + '-' + r.bottom),
    scrollerInView: !sr || (sr.left >= vp.left - 0.5 && sr.right <= vp.right + 0.5),
    scopeRight: Math.round(sc.right), vpRight: Math.round(vp.right), vpBottom: Math.round(vp.bottom), zoom: document.documentElement.style.zoom || '1' }`

const ok = (m) => !m.missing && m.visible >= 2 && m.master && m.topSpread >= 0 && m.topSpread <= 1 && m.bottomSpread <= 1 && !m.badTrack.length && !m.badThumb.length && !m.outOfView.length && m.scrollerInView

const DRAWER = `
  const b = (e) => e.getBoundingClientRect()
  const vp = b(document.getElementById('root'))
  const strips = [...document.querySelectorAll('[data-testid="mixer-drawer-strip"]')]
  const rows = strips.map((s) => { const c = b(s), sl = s.querySelector('.mu-slider.h'), t = sl?.querySelector('.mu-slider-thumb'); const a = sl && b(sl), r = t && b(t)
    return { name: s.querySelector('.mixer-drawer-name')?.textContent.trim(), shared: !!sl,
      thumbIn: !!r && r.left >= c.left - 0.5 && r.right <= c.right + 0.5 && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5,
      trackIn: !!a && a.top >= c.top - 0.5 && a.bottom <= c.bottom + 0.5, inView: c.top >= vp.top - 0.5 && c.bottom <= vp.bottom + 0.5 } })
  return { n: rows.length, notShared: rows.filter((r) => !r.shared).map((r) => r.name), out: rows.filter((r) => !r.thumbIn || !r.trackIn).map((r) => r.name), outOfView: rows.filter((r) => !r.inView).map((r) => r.name) }`

const setLook = (scale, theme) => `
  const r = document.documentElement
  r.style.zoom = ${scale === 100 ? "''" : `'${scale / 100}'`}
  r.dataset.skin = ${JSON.stringify(theme.skin)}; r.dataset.theme = ${JSON.stringify(theme.skin === 'light' ? 'light' : 'dark')}; delete r.dataset.contrast
  window.dispatchEvent(new Event('mm-appearance')); window.dispatchEvent(new Event('resize'))
  await new Promise((x) => setTimeout(x, 700)); return true`

const toMusic = `const b = document.querySelector('[data-studio="music"]'); if (b) { b.click() } else { const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music Video)\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click() } }
  await new Promise((r) => setTimeout(r, 1800)); document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return !!document.querySelector('[data-testid="mixer"]')`

const toMusicVideo = `let b = document.querySelector('[data-studio="combined"]')
  if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^(Music Video|Combined)/.test(x.textContent.trim())) } }
  if (!b) return { switched: false }
  b.click(); await new Promise((r) => setTimeout(r, 1200))
  ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500))
  const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); await new Promise((r) => setTimeout(r, 700))
  const full = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Full mixer…'); full?.click(); await new Promise((r) => setTimeout(r, 1200))
  return { switched: true, full: !!full, panel: !!document.querySelector('.mixer-panel [data-testid="mixer-song"]') }`

const showSong = `const s = document.querySelector('[data-testid="mixer-song"]'); s?.scrollIntoView({ block: 'start' }); await new Promise((r) => setTimeout(r, 300)); return !!s`
const muteFirst = (scope) => `const m = document.querySelector(${JSON.stringify(scope)} + ' [data-testid="mixer-strip"] [data-testid="mixer-mute"]'); m?.click(); await new Promise((r) => setTimeout(r, 400)); return m?.getAttribute('aria-pressed') ?? (m?.classList.contains('is-selected') ? 'true' : 'false')`

for (const size of SIZES) {
  const app = await startFresh({ port: 9396, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path('mixc.montage.json')
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    const s = starterMusicSection({})
    const names = ['Kick', 'Snare', 'Hats', 'Bass', 'Vox', 'Pads']
    const colors = ['#2ec4b6', '#4cc9f0', '#80ed99', '#ffb703', '#ff4d8d', '#9b8cff']
    s.tracks = names.map((n, i) => ({ id: `t${i + 1}`, type: 'audio', name: n, gainDb: [-60, -12, -3, 0, 6, 12][i], pan: (i - 2.5) / 5, mute: false, solo: false, color: colors[i], clips: [] }))
    project.music = s
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    const vp = await app.ev(`return { w: innerWidth, h: innerHeight }`)
    log(true, `${size} window`, vp)
    // ---- Music page mixer ----
    log(await app.ev(toMusic), `${size} Music page Mix view open`)
    for (const scale of SCALES) for (const theme of THEMES) {
      await app.ev(setLook(scale, theme))
      const m = await app.ev(MEASURE('[data-testid="mixer"]'))
      log(ok(m), `${size} ${scale}% ${theme.name} music: faders inside strips/viewport, tops/bottoms within 1 px`, m)
      if (theme.name === 'mirage' || scale === 100) await app.shot(path.join(shotsDir, `mixc-music-${size}-${scale}-${theme.name}.png`))
    }
    await app.ev(setLook(100, THEMES[0]))
    const mu = await app.ev(muteFirst('[data-testid="mixer"]'))
    const mm = await app.ev(MEASURE('[data-testid="mixer"]'))
    log(mu === 'true' && ok(mm), `${size} music mute ON keeps faders aligned`, { mu, ...mm })
    await app.shot(path.join(shotsDir, `mixc-music-${size}-100-mirage-mute.png`))
    await app.ev(muteFirst('[data-testid="mixer"]'))
    // ---- Music Video: drawer + Full mixer ----
    const sw = await app.ev(toMusicVideo)
    log(sw.switched && sw.full && sw.panel, `${size} Music Video full mixer shows the song mix`, sw)
    for (const scale of SCALES) for (const theme of THEMES) {
      await app.ev(setLook(scale, theme))
      await app.ev(showSong)
      const m = await app.ev(MEASURE('.mixer-panel [data-testid="mixer-song"]'))
      const panel = await app.ev(`const p = document.querySelector('.mixer-panel').getBoundingClientRect(), v = document.getElementById('root').getBoundingClientRect(); return { left: Math.round(p.left), right: Math.round(p.right), vr: Math.round(v.right), inside: p.left >= v.left - 0.5 && p.right <= v.right + 0.5, hScroll: document.querySelector('[data-testid="mixer-song"] [data-testid="mixer-strips"]')?.scrollWidth > document.querySelector('[data-testid="mixer-song"] [data-testid="mixer-strips"]')?.clientWidth + 1 }`)
      log(ok(m) && panel.inside, `${size} ${scale}% ${theme.name} music-video full mixer: faders inside strips/viewport, tops/bottoms within 1 px, panel inside window`, { ...m, panel })
      const inner = await app.ev(`const m = document.querySelector('.mixer-panel [data-testid="mixer-song"] > .mixer'); const mu = m?.querySelector('[data-testid="mixer-strip"] [data-testid="mixer-mute"]'); mu?.scrollIntoView({ block: 'nearest' }); await new Promise((r) => setTimeout(r, 200))
        const p = document.querySelector('.mixer-panel').getBoundingClientRect(), r = mu?.getBoundingClientRect()
        return { innerScroll: m ? m.scrollHeight > m.clientHeight + 1 : null, muteVisible: !!r && r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5 }`)
      log(inner.innerScroll === false && inner.muteVisible, `${size} ${scale}% ${theme.name} music-video song mixer has no second vertical scroll box, M/S row reachable`, inner)
      await app.ev(showSong)
      const d = await app.ev(DRAWER)
      log(d.n >= 3 && !d.notShared.length && !d.out.length, `${size} ${scale}% ${theme.name} drawer strips use the shared fader, thumb inside each strip`, d)
      if (theme.name === 'mirage' || scale === 100) await app.shot(path.join(shotsDir, `mixc-mv-${size}-${scale}-${theme.name}.png`))
    }
    await app.ev(setLook(100, THEMES[0]))
    await app.ev(showSong)
    const vu = await app.ev(muteFirst('.mixer-panel [data-testid="mixer-song"]'))
    const vm = await app.ev(MEASURE('.mixer-panel [data-testid="mixer-song"]'))
    log(vu === 'true' && ok(vm), `${size} music-video mute ON keeps faders aligned`, { vu, ...vm })
    await app.shot(path.join(shotsDir, `mixc-mv-${size}-100-mirage-mute.png`))
    await app.ev(muteFirst('.mixer-panel [data-testid="mixer-song"]'))
    // ---- Pop-out mixer (once, at the first size) ----
    if (size === SIZES[0]) {
      const po = await app.ev(`const b = document.querySelector('.mixer-panel [data-testid="popout-mixer"], .mixer-panel button[aria-label*="window" i], .mixer-panel button[title*="window" i]'); b?.click(); await new Promise((r) => setTimeout(r, 3000)); return { clicked: !!b, label: b?.getAttribute('aria-label') ?? b?.title ?? null }`)
      const isMix = (t) => /view=mixer|panel=mixer|#.*mixer/i.test(t.url)
      let pm = null
      try {
        await wait(1500)
        pm = await app.evOn(isMix, `await new Promise((r) => setTimeout(r, 1500)); ${showSong.replace('return !!s', '')} ${MEASURE('[data-testid="mixer-song"]')}`)
        await app.shotOf(isMix, path.join(shotsDir, `mixc-popout-${size}.png`))
        const hd = await app.evOn(isMix, `const h = document.querySelector('.mixer-panel > header'), r = h.getBoundingClientRect(); const xs = [0.5, 0.8, 0.95].map((f) => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2)); return { covered: xs.filter((e) => !h.contains(e)).map((e) => e?.className?.toString().slice(0, 30)) }`)
        log(hd.covered.length === 0, `${size} pop-out panel header stays above the sticky Master card when scrolled`, hd)
      } catch (e) { pm = { error: String(e?.message ?? e), targets: (await app.targets()).map((t) => t.url.slice(-60)) } }
      log(po.clicked && pm && ok(pm), `${size} popped-out mixer shows the shared song strips, faders aligned`, { po, pm })
    }
  } catch (err) { log(false, `${size} run`, String(err?.stack ?? err)) }
  await app.stop()
}
console.log(fails ? `DONE with ${fails} FAIL` : 'DONE all PASS')
process.exit(0)
