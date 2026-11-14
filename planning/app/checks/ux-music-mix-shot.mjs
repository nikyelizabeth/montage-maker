// check: oneoff owner=ux-music-mix-shot retire-after=never
// UX-music-mix-view-to-mixerv2: Music Mix view with a 6-track coloured fixture (inserts, sends, a group bus), checks + screenshots.
// PNG: planning/reports/fidelity/music-mix-<theme>-<w>x<h>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-mix-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { defaultLayout, defaultRouting } = await import('../../../src/shared/music/channelLayout.ts')
const log =(ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 500))
const size = process.env.MIX_SIZE ?? '1440x900'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const { newInsert } = await import('../../../src/shared/audioInserts.ts')
const ins = (id, type, bypass = false) => ({ ...newInsert(id, type), bypass })
try {
  const file = app.path('mix.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const s = starterMusicSection({})
  const names = ['Kick', 'Snare', 'Hats', 'Bass', 'Vox', 'Pads']
  const colors = ['#2ec4b6', '#4cc9f0', '#80ed99', '#ffb703', '#ff4d8d', '#9b8cff']
  s.tracks = names.map((n, i) => ({ id: `t${i + 1}`, type: 'audio', name: n, gainDb: -3 - i, pan: (i - 2.5) / 5, mute: false, solo: i === 4, color: colors[i], clips: [] }))
  s.tracks[0].inserts = [ins('a1', 'eq'), ins('a2', 'compressor')]
  s.tracks[1].inserts = [ins('b1', 'eq'), ins('b2', 'gate', true)]
  s.tracks[4].inserts = [ins('c1', 'eq'), ins('c2', 'compressor'), ins('c3', 'limiter'), ins('c4', 'reverb')]
  s.tracks.push({ id: 'bus1', type: 'bus', name: 'Drum bus', gainDb: -2, pan: 0, mute: false, solo: false, color: '#ffb703', clips: [] })
  s.tracks.push({ id: 'ret1', type: 'aux', name: 'Reverb', gainDb: -8, pan: 0, mute: false, solo: false, color: '#4cc9f0', clips: [] })
  for (const id of ['t1', 't2', 't3']) s.tracks.find((t) => t.id === id).output = { to: 'bus1', matrix: defaultRouting(defaultLayout(), defaultLayout()) }
  s.tracks[4].sends = [{ id: 'sx1', to: 'ret1', level: -12, post: true }]
  s.tracks[5].sends = [{ id: 'sx2', to: 'ret1', level: -24, post: true }]
  project.music = s
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  const res = await app.ev(`
    document.querySelector('[data-testid="music-view-mix"]')?.click()
    await new Promise((r) => setTimeout(r, 700))
    const q = (sel) => [...document.querySelectorAll(sel)]
    const strips = q('[data-testid="mixer-strip"]')
    const mixer = document.querySelector('[data-testid="mixer"]')?.getBoundingClientRect()
    const master = document.querySelector('[data-testid="mixer-master"]')?.getBoundingClientRect()
    const first = strips[0]?.getBoundingClientRect()
    return {
      strips: strips.length, chips: q('[data-testid="mixer-chip"]').length, sendbars: q('[data-testid="mixer-sendbar"]').length,
      filter: q('[data-testid^="mixer-filter-"]').map((b) => b.textContent.trim()),
      mixerLeft: mixer?.left, firstLeft: first?.left, masterRight: master?.right, masterTop: master?.top, vw: innerWidth,
      mainDisplay: document.querySelector('.music-main') ? getComputedStyle(document.querySelector('.music-main')).display : 'absent',
      topColors: q('[data-testid="mixer-top"]').map((e) => getComputedStyle(e).backgroundColor)
    }`)
  log(res.strips === 8, 'strips', res)
  log(res.chips > 0 && res.sendbars === 2, 'chips+sends real data only', { chips: res.chips, sendbars: res.sendbars })
  log(res.masterRight <= res.vw + 1, 'master not cut off', { right: res.masterRight, vw: res.vw })
  log(res.firstLeft - res.mixerLeft < 40, 'strips start at the left edge', { gap: res.firstLeft - res.mixerLeft })
  const shotDir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
  // The fixture has no signal: for the screenshot only, force a visible level on the strip meters (check-side, the app is unchanged).
  const forceLevel = () => app.ev(`const bars = [...document.querySelectorAll('.mixer .mx-meters .mu-meter-bar')]; bars.forEach((b, i) => { b.style.height = (60 + (i % 4) * 12) + '%' }); return bars.length`)
  const lvl = await forceLevel()
  log(lvl > 0, 'strip meter bars carry a forced level for the gradient shot', { bars: lvl })
  await app.shot(path.join(shotDir, `music-mix-mirage-${size}.png`))
  await app.shot(path.join(process.cwd(), 'planning', 'app', 'shots', `music-mix-mirage-${size}.png`)) // source for `npm run help:shot`
  for (const t of [{ name: 'light', skin: 'light', contrast: false }, { name: 'hc', skin: 'mirage', contrast: true }]) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
    await forceLevel()
    await app.shot(path.join(shotDir, `music-mix-${t.name}-${size}.png`))
  }
  // UX-music-docked-mixer-and-meter-strip: rows aligned (same fader top and M/S row in every strip) and Master right after the last strip.
  const al = await app.ev(`
    const q = (sel) => [...document.querySelectorAll(sel)]
    const tops = q('[data-testid="mixer-strip"] .mu-fader-row').map((e) => Math.round(e.getBoundingClientRect().top))
    const mutes = q('[data-testid="mixer-mute"]').map((e) => Math.round(e.getBoundingClientRect().top))
    const master = document.querySelector('[data-testid="mixer-master"] .mu-fader-row')?.getBoundingClientRect()
    const last = q('[data-testid="mixer-strip"]').pop()?.getBoundingClientRect()
    const m = document.querySelector('[data-testid="mixer-master"]')?.getBoundingClientRect()
    return { tops, mutes, masterTop: Math.round(master?.top ?? -1), gap: Math.round((m?.left ?? 0) - (last?.right ?? 0)) }`)
  log(new Set(al.tops).size === 1 && new Set(al.mutes).size === 1 && al.masterTop === al.tops[0], 'mix rows aligned (fader tops, M/S rows, Master fader)', al)
  log(al.gap >= 0 && al.gap <= 12, 'Master card directly after the last strip', { gap: al.gap })
  // FIX review M3/M4/M5: Master dB on the strips' dB row, Master meter styled like the strips, M/S + routing + Add buttons in view.
  const mx = await app.ev(`
    const q = (sel) => [...document.querySelectorAll(sel)]
    const r = (e) => e?.getBoundingClientRect()
    const stripDb = q('[data-testid="mixer-strip"] [data-testid="mixer-db"]').map((e) => Math.round(r(e).top))
    const masterDb = Math.round(r(document.querySelector('[data-testid="mixer-master-db"]'))?.top ?? -1)
    const meter = document.querySelector('[data-testid="mixer-master-meter"] .mu-meter'), sm = document.querySelector('[data-testid="mixer-strip-meters"] .mu-meter')
    const bottomOf = (sel) => Math.max(...q(sel).map((e) => r(e).bottom))
    const notice = r(document.querySelector('[data-testid="music-empty"]'))
    const limit = Math.min(innerHeight, notice && notice.height > 0 ? notice.top : innerHeight)
    return { stripDb, masterDb, masterMeterBorder: meter ? getComputedStyle(meter).borderTopWidth : 'none', stripMeterBorder: sm ? getComputedStyle(sm).borderTopWidth : 'none',
      mutesBottom: Math.round(bottomOf('[data-testid="mixer-mute"]')), outBottom: Math.round(bottomOf('[data-testid="mixer-out-label"]')),
      addBottom: Math.round(bottomOf('[data-testid="mixer-add-group"], [data-testid="mixer-add-return"]')), limit: Math.round(limit), vh: innerHeight }`)
  log(new Set(mx.stripDb).size === 1 && Math.abs(mx.masterDb - mx.stripDb[0]) <= 1, 'Master dB on the same row as the strips dB', mx)
  log(mx.masterMeterBorder === mx.stripMeterBorder, 'Master meter styled like the strip meters', mx)
  log(mx.mutesBottom <= mx.limit && mx.outBottom <= mx.limit, 'M/S and routing inside the viewport without scrolling', mx)
  log(mx.addBottom <= mx.limit, 'Add group / Add return not clipped by the bar below', mx)
  // review2 N1: a soloed strip (Vox) keeps its M/S/R/lock row: every button inside its card, same M x-offset in every strip (±1 px).
  const so = await app.ev(`
    const strips = [...document.querySelectorAll('[data-testid="mixer-strip"]')]
    const rows = strips.map((s) => { const c = s.getBoundingClientRect(); const bs = [...s.querySelectorAll('.mu-toggles .mu-toggle')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect())
      const m = s.querySelector('[data-testid="mixer-mute"]')?.getBoundingClientRect()
      return { n: bs.length, solo: s.querySelector('[data-testid="mixer-solo"]')?.getAttribute('aria-pressed') === 'true', mOff: m ? Math.round(m.left - c.left) : null, outside: bs.filter((b) => b.left < c.left - 0.5 || b.right > c.right + 0.5).length,
        soloW: Math.round(s.querySelector('[data-testid="mixer-solo"]')?.getBoundingClientRect().width ?? 0) } })
    return { rows, soloed: rows.filter((r) => r.solo).length }`)
  // Compare strips with the same button set (bus/return strips have no R, so their shorter row is centred differently by design).
  const nSolo = so.rows.find((r) => r.solo)?.n
  const offs = so.rows.filter((r) => r.n === nSolo).map((r) => r.mOff).filter((v) => v !== null)
  const sw = so.rows.map((r) => r.soloW)
  log(so.soloed >= 1 && so.rows.every((r) => r.outside === 0) && Math.max(...offs) - Math.min(...offs) <= 1 && Math.max(...sw) - Math.min(...sw) <= 1, 'soloed strip keeps its M/S/R/lock row (inside the card, same M offset and S width)', so)
  const themes = [{ name: 'mirage', skin: 'mirage', contrast: false }, { name: 'light', skin: 'light', contrast: false }, { name: 'hc', skin: 'mirage', contrast: true }]
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  for (const t of themes) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
    if (t.name === 'mirage') {
      const d = await app.ev(`
        const q = (sel) => [...document.querySelectorAll('[data-testid="music-dock"] ' + sel)]
        const strips = q('[data-testid="mixer-strip"]')
        const card = strips[0] ? getComputedStyle(strips[0]) : null
        const name = strips[0]?.querySelector('.mx-name')?.getBoundingClientRect(), top = strips[0]?.querySelector('[data-testid="mixer-top"]')?.getBoundingClientRect()
        // Visible end of the row = the strips scroll container (8 strips overflow the dock and scroll; Master stays in view after them).
        const last = q('.mx-strips')[0]?.getBoundingClientRect(), m = q('[data-testid="mixer-master"]')[0]?.getBoundingClientRect()
        const bars = [...document.querySelectorAll('.transport-meter-bar')]
        return { strips: strips.length, radius: card?.borderRadius, topH: top?.height, nameBelowTop: name && top ? name.top >= top.bottom - 1 : false,
          knobs: q('.mx-knob').length, mutes: q('[data-testid="mixer-mute"]').length, outs: q('[data-testid="mixer-out-label"]').length,
          masterGap: Math.round((m?.left ?? 0) - (last?.right ?? 0)), masterSameRow: m && last ? Math.abs(m.top - last.top) < 2 : false,
          masterInView: m ? m.right <= innerWidth + 1 : false, dbWrapped: q('[data-testid="mixer-db"]').some((b) => b.getBoundingClientRect().height > 24),
          meterBars: bars.length, meterH: Math.round(document.querySelector('.transport-bars')?.getBoundingClientRect().height ?? 0) }`)
      log(d.strips === 8 && d.radius === '8px' && d.topH >= 3 && d.nameBelowTop && d.knobs === 8 && d.mutes === 8 && d.outs === 8, 'docked mixer uses the strip cards (top bar + name at top, pan, M/S, routing)', d)
      log(d.masterSameRow && d.masterInView && d.masterGap >= 0 && d.masterGap <= 12, 'docked Master card at the end of the row', d)
      log(!d.dbWrapped, 'docked dB readouts on one line', d)
      log(d.meterBars === 12 && d.meterH >= 24 && d.meterH <= 32, 'transport meter strip: 12 bars ~28 px', d)
      // FIX review H1/H3/U1: insert notice is the shared Notice (icon + dismiss, padded), the scrub track shares the meter row, one output meter.
      const n = await app.ev(`
        const el = document.querySelector('[data-testid="music-feature-notice"]'), r = el?.getBoundingClientRect()
        const line = document.querySelector('[data-testid="transport-meterline"]')
        return { notice: !!el, shared: !!el?.classList.contains('ui-notice'), icon: !!el?.querySelector('.ui-notice-icon'), dismiss: !!el?.querySelector('[data-testid="music-feature-notice-dismiss"]'),
          left: Math.round(r?.left ?? -1), rulerInLine: !!line?.querySelector('[data-testid="transport-ruler"]'), lineH: Math.round(line?.getBoundingClientRect().height ?? 0),
          outputMeters: document.querySelectorAll('[data-testid="output-meter"]').length + document.querySelectorAll('[data-testid="transport-meter"]').length }`)
      log(n.notice && n.shared && n.icon && n.dismiss && n.left >= 8, 'insert notice uses the shared Notice (icon, dismiss, not at x=0)', n)
      log(n.rulerInLine && n.lineH <= 34, 'meter strip and scrub track are one compact row', n)
      log(n.outputMeters === 1, 'one output meter on screen', n)
      // FIX review H2/M1/M2/M7/M6 (docked).
      const k = await app.ev(`
        const dock = document.querySelector('[data-testid="music-dock"]'), dr = dock.getBoundingClientRect()
        const row = dock.querySelector('[data-testid="mixer-strips"]'), rr = row.getBoundingClientRect()
        const vis = [...row.querySelectorAll('[data-testid="mixer-strip"]')].map((s) => s.getBoundingClientRect()).filter((b) => b.right > rr.left + 1 && b.left < rr.right - 1)
        const sliced = vis.filter((b) => b.left < rr.left - 1 || b.right > rr.right + 1 || b.right > dr.right + 1).length
        const fader = dock.querySelector('[data-testid="mixer-strip"] .mu-fader-row')?.getBoundingClientRect()
        const add = dock.querySelector('[data-testid="mixer-add-group"]')?.getBoundingClientRect()
        const tools = dock.querySelector('[data-testid="mixer-tools"]')?.getBoundingClientRect()
        const meter = dock.querySelector('[data-testid="mixer-strip-meters"] .mu-meter')
        const labels = [...dock.querySelectorAll('[data-testid="mixer-row-labels"] .mx-rowlabel')].map((e) => e.textContent.trim())
        const sum = dock.querySelector('[data-testid="mixer-view-menu"] > summary')
        return { visible: vis.length, sliced, rowRight: Math.round(rr.right), dockRight: Math.round(dr.right), faderH: Math.round(fader?.height ?? 0), dockH: Math.round(dr.height), slack: Math.round(dr.bottom - (tools?.bottom ?? 0)),
          addInDock: add ? add.bottom <= dr.bottom + 1 : false, meterBg: meter ? getComputedStyle(meter).backgroundImage.slice(0, 40) : '', holdLines: dock.querySelectorAll('.mu-meter-hold').length,
          labels, menuLabel: sum?.getAttribute('aria-label') ?? '', menuTitle: sum?.getAttribute('title') ?? '', marker: sum ? getComputedStyle(sum).listStyleType : '',
          labelClipped: [...dock.querySelectorAll('[data-testid="mixer-row-labels"] .mx-rowlabel')].some((e) => e.scrollWidth > e.clientWidth + 1) }`)
      log(k.visible >= 1 && k.sliced === 0, 'no docked strip crosses the dock right edge (whole strips only)', k)
      log(k.faderH >= 90 && k.slack >= 0 && k.slack <= 24 && k.addInDock, 'docked faders fill the dock height, Add group still reachable', k)
      log(k.meterBg.startsWith('linear-gradient') && k.holdLines === 0, 'idle docked meters show the unlit scale (no empty track with --)', k)
      log(['Effects', 'Sends', 'Pan', 'Out'].every((l) => k.labels.includes(l)) && !k.labelClipped, 'docked row-label column (labels not cut)', k)
      log(!!k.menuLabel && !!k.menuTitle && k.marker === 'none', 'dock header menu has a label and tooltip, no bare triangle', k)
      // review2 N2: the Arrange column between the lanes and the dock does not overflow (no second vertical scrollbar beside the lanes).
      const ov = await app.ev(`
        const main = document.querySelector('.music-main'), r = (e) => e.getBoundingClientRect()
        const kids = main ? [...main.children].map((c) => ({ cls: String(c.className).slice(0, 40), tid: c.getAttribute('data-testid'), h: Math.round(r(c).height), sh: c.scrollHeight, ch: c.clientHeight })) : []
        const dock = document.querySelector('[data-testid="music-dock"] > .mixer')
        const solo = [...document.querySelectorAll('[data-testid="music-dock"] [data-testid="mixer-strip"]')].map((s) => { const c = r(s), m = s.querySelector('[data-testid="mixer-mute"]'); return m ? Math.round(r(m).left - c.left) : null }).filter((v) => v !== null)
        return { sh: main?.scrollHeight, ch: main?.clientHeight, dockSh: dock?.scrollHeight, dockCh: dock?.clientHeight, kids, dockMOffs: solo }`)
      log(ov.sh <= ov.ch, 'Arrange column does not overflow (one vertical scrollbar for the lanes)', ov)
      log(ov.dockMOffs.length >= 1 && Math.max(...ov.dockMOffs) - Math.min(...ov.dockMOffs) <= 1, 'docked M buttons at the same x-offset in every strip (solo state does not reflow)', ov.dockMOffs)
    }
    await app.shot(path.join(shotDir, `music-arrange-${t.name}-${size}.png`))
  }
  const f = await app.ev(`document.querySelector('[data-testid="music-view-mix"]')?.click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('[data-testid="mixer-filter-buses"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  log(f === 2, 'Buses filter shows only the bus and return', { strips: f })
} catch (err) { log(false, 'mix shots', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
