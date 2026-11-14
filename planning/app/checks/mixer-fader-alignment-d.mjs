// check: oneoff owner=mixer-fader-alignment-d retire-after=never
// FIX-mixer-fader-alignment-overflow-review: real-app check of the review fixes D1-D5 at 100 % UI scale.
// D1 strip names on the Music Video full mixer look like the Music page ones (case, alignment, weight, colour);
// D2 the popped-out mixer shows names, faders, dB, M/S/R and output of the first strips at scroll 0 (no header over the names);
// D3 Light strip names >= 4.5:1 on their card; D4 High contrast shots (Music page, MV full mixer, drawer);
// D5 no explanation paragraph in the panel, each "?" opens its text and is reachable by keyboard.
// Project: temp copy of planning/spikes/tm/f1.montage.json + a 6-track song (the shared fixture is never written).
// PNG: planning/app/shots/mixd-<page>-<size>-<theme>.png, mixd-popout-1366x768.png
// Run: node planning/app/checks/mixer-fader-alignment-d.mjs   (after npm run build)   [MIXD_SIZES=1366x768,1920x1080]
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

let fails = 0
const log = (ok, n, d) => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 900)) }
const SIZES = (process.env.MIXD_SIZES ?? '1366x768,1920x1080').split(',')
const THEMES = [
  { name: 'mirage', skin: 'mirage', theme: 'dark' },
  { name: 'light', skin: 'light', theme: 'light' },
  { name: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]

const setLook = (t) => `
  const r = document.documentElement
  r.style.zoom = ''
  r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}
  ${t.contrast ? `r.dataset.contrast = ${JSON.stringify(t.contrast)}` : 'delete r.dataset.contrast'}
  window.dispatchEvent(new Event('mm-appearance')); window.dispatchEvent(new Event('resize'))
  await new Promise((x) => setTimeout(x, 700)); return true`

// Name style + WCAG contrast of every strip name in `scope` against the first opaque background behind it.
const NAMES = (scope) => `
  const scope = document.querySelector(${JSON.stringify(scope)}); if (!scope) return { missing: true }
  const parse = (c) => { let m = c.match(/^rgba?\\(([\\d.]+),\\s*([\\d.]+),\\s*([\\d.]+)(?:,\\s*([\\d.]+))?\\)/); if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255, m[4] === undefined ? 1 : +m[4]]
    m = c.match(/^color\\(srgb\\s+([\\d.e-]+)\\s+([\\d.e-]+)\\s+([\\d.e-]+)(?:\\s*\\/\\s*([\\d.]+))?\\)/); if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]]
    return null }
  const lum = ([r, g, b]) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const bgOf = (el) => { for (let p = el; p; p = p.parentElement) { const c = parse(getComputedStyle(p).backgroundColor); if (c && c[3] >= 0.99) return c } return [0, 0, 0, 1] }
  return { names: [...scope.querySelectorAll('[data-testid="mixer-strip"] .mx-name')].map((n) => { const cs = getComputedStyle(n), fg = parse(cs.color), bg = bgOf(n)
    const a = lum(fg), b = lum(bg)
    return { text: n.textContent.trim(), shown: n.innerText.trim(), transform: cs.textTransform, align: cs.textAlign, weight: cs.fontWeight, size: cs.fontSize, color: cs.color,
      ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100 } }) }`

// Faders, thumbs, meters, M and focus ring present and inside their strip (HC evidence).
const PARTS = (scope) => `
  const scope = document.querySelector(${JSON.stringify(scope)}); if (!scope) return { missing: true }
  const b = (e) => e.getBoundingClientRect()
  const strips = [...scope.querySelectorAll('[data-testid="mixer-strip"]')].slice(0, 4)
  const rows = strips.map((s) => { const c = b(s), sl = s.querySelector('.mu-fader-row .mu-slider.v'), th = sl?.querySelector('.mu-slider-thumb'), me = s.querySelector('.mu-meter')
    const a = sl && b(sl), t = th && b(th)
    return { name: s.querySelector('.mx-name')?.textContent.trim(), fader: !!a && a.left >= c.left - 0.5 && a.right <= c.right + 0.5, thumb: !!t && !!a && t.top >= a.top - 0.5 && t.bottom <= a.bottom + 0.5,
      meter: !!me && b(me).height > 10, mute: !!s.querySelector('[data-testid="mixer-mute"]') } })
  const sl = scope.querySelector('[data-testid="mixer-strip"] .mu-fader-row .mu-slider.v')
  document.activeElement?.blur?.()
  sl?.focus(); await new Promise((r) => setTimeout(r, 150))
  // Chromium only applies :focus-visible to a script focus when the last real input was the keyboard; record which case ran.
  const fv = !!sl && sl.matches(':focus-visible')
  const fcs = sl && getComputedStyle(sl), shown = !!fcs && ((fcs.outlineStyle !== 'none' && parseFloat(fcs.outlineWidth) > 0) || fcs.boxShadow !== 'none')
  sl?.blur()
  return { rows, focusVisible: fv, ringShown: shown, ring: fv ? shown : 'not-focus-visible', bad: rows.filter((r) => !r.fader || !r.thumb || !r.meter || !r.mute).map((r) => r.name) }`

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

const showSong = `const p = document.querySelector('.mixer-panel'); if (p) p.scrollTop = 0; await new Promise((r) => setTimeout(r, 300)); return !!p`

const DRAWER = `
  const b = (e) => e.getBoundingClientRect(), vp = b(document.getElementById('root'))
  const strips = [...document.querySelectorAll('[data-testid="mixer-drawer-strip"]')]
  const rows = strips.map((s) => { const c = b(s), sl = s.querySelector('.mu-slider.h'), t = sl?.querySelector('.mu-slider-thumb'); const r = t && b(t)
    return { name: s.querySelector('.mixer-drawer-name')?.textContent.trim(), thumbIn: !!r && r.left >= c.left - 0.5 && r.right <= c.right + 0.5 && r.top >= c.top - 0.5 && r.bottom <= c.bottom + 0.5, inView: c.top >= vp.top - 0.5 && c.bottom <= vp.bottom + 0.5 } })
  return { n: rows.length, out: rows.filter((r) => !r.thumbIn || !r.inView).map((r) => r.name) }`

// D5: no explanation paragraph; each "?" opens its text; the "?" is in the keyboard order.
const HELP = `
  const panel = document.querySelector('.mixer-panel'); if (!panel) return { missing: true }
  const paras = [...panel.querySelectorAll('p, span')].filter((e) => /^(Only how loud|Normalization measures|Levels: clip)/.test(e.textContent.trim()) && e.offsetParent).map((e) => e.textContent.trim().slice(0, 30))
  const out = {}
  for (const [id, re] of [['mixer-help-listening', /Only how loud/], ['mixer-help-normalize', /Normalization measures/], ['mixer-help-levels', /Levels: clip/]]) {
    const btn = panel.querySelector('[data-testid="' + id + '"]')
    if (!btn) { out[id] = 'missing'; continue }
    btn.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300))
    btn.click(); await new Promise((r) => setTimeout(r, 400))
    const pop = [...document.querySelectorAll('.ui-popover[role="dialog"]')].find((d) => re.test(d.textContent))
    const cs = pop && getComputedStyle(pop)
    out[id] = { opens: !!pop, transform: cs?.textTransform ?? null, focusable: btn.tabIndex >= 0 && !btn.disabled }
    btn.click(); await new Promise((r) => setTimeout(r, 150))
  }
  return { paras, out }`

const helpOk = (h) => !h.missing && !h.paras.length && Object.values(h.out).every((v) => v && v.opens && v.transform === 'none' && v.focusable)

for (const size of SIZES) {
  const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path('mixd.montage.json')
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    const s = starterMusicSection({})
    const names = ['Kick', 'Snare', 'Hats', 'Bass', 'Vox', 'Pads']
    const colors = ['#2ec4b6', '#4cc9f0', '#80ed99', '#ffb703', '#ff4d8d', '#9b8cff']
    s.tracks = names.map((n, i) => ({ id: `t${i + 1}`, type: 'audio', name: n, gainDb: [-60, -12, -3, 0, 6, 12][i], pan: (i - 2.5) / 5, mute: false, solo: false, color: colors[i], clips: [] }))
    project.music = s
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    log(true, `${size} window`, await app.ev(`return { w: innerWidth, h: innerHeight }`))
    const music = {}
    log(await app.ev(toMusic), `${size} Music page Mix view open`)
    for (const t of THEMES) {
      await app.ev(setLook(t))
      music[t.name] = await app.ev(NAMES('[data-testid="mixer"]'))
      const low = music[t.name].names?.filter((n) => n.ratio < 4.5) ?? ['missing']
      log(!low.length, `${size} ${t.name} Music page strip names >= 4.5:1`, music[t.name].names?.map((n) => `${n.text} ${n.ratio}`))
      if (t.name === 'hc') { const p = await app.ev(PARTS('[data-testid="mixer"]')); log(!p.missing && !p.bad.length && p.ring !== false, `${size} hc Music page faders, thumbs, meters, M, focus ring`, p) }
      await app.shot(path.join(shotsDir, `mixd-music-${size}-${t.name}.png`))
    }
    const sw = await app.ev(toMusicVideo)
    log(sw.switched && sw.full && sw.panel, `${size} Music Video full mixer shows the song mix`, sw)
    for (const t of THEMES) {
      await app.ev(setLook(t))
      await app.ev(showSong)
      const mv = await app.ev(NAMES('.mixer-panel [data-testid="mixer-song"]'))
      const mp = music[t.name]?.names ?? []
      const diff = (mv.names ?? []).filter((n, i) => !mp[i] || n.shown !== mp[i].shown || n.transform !== mp[i].transform || n.align !== mp[i].align || n.weight !== mp[i].weight || n.color !== mp[i].color)
      log(!mv.missing && mv.names.length === 6 && !diff.length, `${size} ${t.name} MV strip names identical to the Music page (case, align, weight, colour)`, { mv: mv.names?.map((n) => `${n.shown} ${n.transform} ${n.align} ${n.weight} ${n.color}`), diff })
      log((mv.names ?? []).every((n) => n.ratio >= 4.5), `${size} ${t.name} MV strip names >= 4.5:1`, mv.names?.map((n) => `${n.text} ${n.ratio}`))
      if (t.name === 'hc') {
        const p = await app.ev(PARTS('.mixer-panel [data-testid="mixer-song"]'))
        log(!p.missing && !p.bad.length && p.ring !== false, `${size} hc MV faders, thumbs, meters, M, focus ring`, p)
        const d = await app.ev(DRAWER)
        log(d.n >= 3 && !d.out.length, `${size} hc drawer strips: thumbs inside, in view`, d)
      }
      if (t.name === 'mirage') { const h = await app.ev(HELP); log(helpOk(h), `${size} D5 no explanation paragraphs; each "?" opens its text (body case), keyboard-focusable`, h) }
      await app.ev(showSong)
      await app.shot(path.join(shotsDir, `mixd-mv-${size}-${t.name}.png`))
    }
    await app.ev(setLook(THEMES[0]))
    // ---- Pop-out mixer at its default size (once, first size) ----
    if (size === SIZES[0]) {
      const po = await app.ev(`const b = document.querySelector('.mixer-panel [data-testid="popout-mixer"], .mixer-panel button[aria-label*="window" i], .mixer-panel button[title*="window" i]'); b?.click(); await new Promise((r) => setTimeout(r, 3000)); return { clicked: !!b }`)
      const isMix = (t) => /view=mixer|panel=mixer|#.*mixer/i.test(t.url)
      try {
        await wait(2500)
        const pm = await app.evOn(isMix, `await new Promise((r) => setTimeout(r, 1000))
          const b = (e) => e.getBoundingClientRect(), vp = { w: innerWidth, h: innerHeight }
          const p = document.querySelector('.mixer-panel'); if (p) p.scrollTop = 0; await new Promise((r) => setTimeout(r, 200))
          const head = document.querySelector('.mixer-panel > header'), hr = head && b(head)
          const strips = [...document.querySelectorAll('[data-testid="mixer-song"] [data-testid="mixer-strip"]')].slice(0, 2)
          const inView = (e) => { if (!e) return false; const r = b(e); return r.top >= -0.5 && r.bottom <= vp.h + 0.5 && r.left >= -0.5 && r.right <= vp.w + 0.5 }
          const rows = strips.map((s) => { const n = s.querySelector('.mx-name'), nr = n && b(n)
            return { nameBelowHeader: !!nr && !!hr && nr.top >= hr.bottom - 0.5, name: inView(n) ? n.textContent.trim() : null,
              fader: inView(s.querySelector('.mu-fader-row .mu-slider.v')), db: inView(s.querySelector('[data-testid="mixer-db"], .mx-db')), mute: inView(s.querySelector('[data-testid="mixer-mute"]')),
              solo: inView(s.querySelector('[data-testid="mixer-solo"]')), out: inView(s.querySelector('[data-testid="mixer-out-label"]')) } })
          return { vp, scrollTop: p?.scrollTop ?? null, rows }`)
        await app.shotOf(isMix, path.join(shotsDir, `mixd-popout-${size}.png`))
        log(po.clicked && pm.rows.length === 2 && pm.rows.every((r) => r.name && r.nameBelowHeader && r.fader && r.db && r.mute && r.solo && r.out), `${size} D2 pop-out at default size: names (below header), faders, dB, M/S, output of the first strips visible at scroll 0`, pm)
      } catch (e) { log(false, `${size} pop-out`, { po, error: String(e?.message ?? e), targets: (await app.targets()).map((t) => t.url.slice(-60)) }) }
    }
  } catch (err) { log(false, `${size} run`, String(err?.stack ?? err)) }
  await app.stop()
}
console.log(fails ? `DONE with ${fails} FAIL` : 'DONE all PASS')
process.exit(0)
