// check: oneoff owner=fix-add-track-via-right-click retire-after=never
// FIX-add-track-via-right-click: no Add audio buttons inside the track list;
// right-click opens Add track ▸; toolbar green Add track remains; empty project shows hint.
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-add-track-via-right-click.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const planningDir = path.resolve(here, '..', '..')
const repoGuess = path.resolve(planningDir, '..')
// Always this worktree's own build (an older lane B build made the first run test stale CSS).
process.chdir(repoGuess)

const { startFresh, shotsDir, wait } = await import('./lib/fresh.mjs')
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { emptyMusicSection } = await import('../../../src/shared/music/model.ts')

const fails = []
const log = (ok, n, d) => {
  console.log(ok ? 'PASS' : 'FAIL', n, d == null ? '' : JSON.stringify(d).slice(0, 600))
  if (!ok) fails.push(n)
}

const outDir = path.join(shotsDir, 'fix-add-track-via-right-click')
fs.mkdirSync(outDir, { recursive: true })
const reportShots = path.join('planning', 'reports', 'FIX-add-track-via-right-click')
fs.mkdirSync(reportShots, { recursive: true })

const app = await startFresh({ port: 9527, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })

try {
  await wait(1000)
  const file = app.path('add-track-rc.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await app.ev(`
    const b = document.querySelector('[data-studio="music"]');
    if (b) { b.click(); await new Promise((r) => setTimeout(r, 800)); return 'ok' }
    return 'none'
  `)
  await wait(1000)

  const before = await app.ev(`
    const laneBtns = document.querySelectorAll('[data-testid="arr-lane-add-audio"]').length
    const trackBtns = document.querySelectorAll('[data-testid="arr-track-add-audio"]').length
    const toolbar = document.querySelector('[data-testid="arr-add-track"]')
    const lanes = [...document.querySelectorAll('[data-testid="music-lane"]')]
    const laneRects = lanes.map((el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }
    })
    const addCandidates = [...document.querySelectorAll('button')].filter((b) => /^Add audio/i.test(b.textContent.trim()) || /^\\+\\s*Add track$/i.test(b.textContent.trim()))
    const insideLane = addCandidates.filter((b) => {
      const r = b.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return false
      const midY = (r.top + r.bottom) / 2
      return laneRects.some((lr) => midY >= lr.top && midY <= lr.bottom && r.left < lr.right && r.right > lr.left)
    }).map((b) => b.textContent.trim())
    return {
      laneBtns, trackBtns,
      toolbar: !!(toolbar && toolbar.getBoundingClientRect().width > 0),
      laneCount: lanes.length,
      insideLane
    }
  `)
  log(before.laneBtns === 0 && before.trackBtns === 0 && before.insideLane.length === 0, 'no add buttons inside track lanes', before)
  log(before.toolbar === true, 'toolbar green Add track present', before)
  await app.shot(path.join(outDir, 'music-tracks-no-inline-add-1366.png'))
  fs.copyFileSync(path.join(outDir, 'music-tracks-no-inline-add-1366.png'), path.join(reportShots, 'music-tracks-no-inline-add-1366.png'))

  // Open menu shots: lane right-click and header (group row) right-click, submenu open, Esc closes.
  const openMenu = async (sel, shotName) => {
    const r = await app.ev(`
      const el = document.querySelector(${JSON.stringify(sel)})
      if (!el) return { ok: false, why: 'no-target' }
      const b = el.getBoundingClientRect()
      el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: b.left + 40, clientY: b.top + 10, button: 2 }))
      await new Promise((x) => setTimeout(x, 400))
      const at = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Add track/.test(x.textContent.trim()))
      if (at) { at.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); at.click() }
      await new Promise((x) => setTimeout(x, 350))
      return { ok: true, items: [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' ')) }
    `)
    if (r.ok) {
      await app.shot(path.join(outDir, shotName))
      fs.copyFileSync(path.join(outDir, shotName), path.join(reportShots, shotName))
      // Esc is handled by the menu panel: send it to a focused/last menu row (up to twice: submenu, then root).
      await app.ev(`
        for (let i = 0; i < 2; i++) {
          const rows = [...document.querySelectorAll('[role="menuitem"]')]
          const t = rows.includes(document.activeElement) ? document.activeElement : rows[rows.length - 1]
          if (!t) break
          t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
          await new Promise((x) => setTimeout(x, 300))
        }
        return 1`)
      r.closedByEsc = await app.ev(`return ![...document.querySelectorAll('[role="menuitem"]')].some((x) => /^Add track|^Audio track$/.test(x.textContent.trim()))`)
    }
    return r
  }
  const laneMenu = await openMenu('[data-testid="music-lane"]', 'music-lane-context-menu-1366.png')
  const wantKinds = [/Audio/i, /MIDI|Instrument/i, /Drum|Pads/i, /Bus|Group/i, /Return/i]
  log(laneMenu.ok && wantKinds.every((re) => (laneMenu.items || []).some((t) => re.test(t))), 'lane menu lists all track kinds', laneMenu)
  log(laneMenu.closedByEsc === true, 'Esc closes lane menu', laneMenu)
  const headMenu = await openMenu('[data-testid="music-group-row"], [data-testid="arr-track-select"]', 'music-header-context-menu-1366.png')
  log(headMenu.ok && wantKinds.every((re) => (headMenu.items || []).some((t) => re.test(t))), 'header menu lists all track kinds', headMenu)
  log(headMenu.closedByEsc === true, 'Esc closes header menu', headMenu)

  // Right-click a track header → Add track ▸ Audio track; insert below that track.
  const rc = await app.ev(`
    const lanes = [...document.querySelectorAll('[data-testid="music-lane"]')]
    const first = lanes[0]
    if (!first) return { ok: false, why: 'no-lane' }
    const beforeTypes = [...document.querySelectorAll('[data-testid="arr-track-type"]')].map((x) => x.textContent.trim())
    const beforeNames = [...document.querySelectorAll('[data-testid="arr-track-select"]')].map((x) => x.textContent.trim())
    const r = first.getBoundingClientRect()
    first.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.left + 40, clientY: r.top + 10, button: 2 }))
    await new Promise((x) => setTimeout(x, 400))
    const items = [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' '))
    const addTrack = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Add track/.test(x.textContent.trim()))
    if (addTrack) {
      addTrack.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
      addTrack.click()
      await new Promise((x) => setTimeout(x, 350))
    }
    const sub = [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim().replace(/\\s+/g, ' '))
    const audio = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Audio track$/.test(x.textContent.trim()))
    if (audio) audio.click()
    await new Promise((x) => setTimeout(x, 500))
    const afterTypes = [...document.querySelectorAll('[data-testid="arr-track-type"]')].map((x) => x.textContent.trim())
    const afterNames = [...document.querySelectorAll('[data-testid="arr-track-select"]')].map((x) => x.textContent.trim())
    return { ok: true, items: items.slice(0, 12), sub: sub.slice(0, 12), beforeTypes, afterTypes, beforeNames, afterNames, nBefore: beforeTypes.length, nAfter: afterTypes.length }
  `)
  log(rc.ok && (rc.items || []).some((t) => /^Add track/.test(t)), 'right-click shows Add track', rc)
  log(rc.nAfter === rc.nBefore + 1, 'right-click Add Audio track increases track count by 1', rc)
  // Inserted below first track ⇒ new audio is second in the list when first was not already last-of-type-only.
  const insertedBelow =
    Array.isArray(rc.afterNames) &&
    Array.isArray(rc.beforeNames) &&
    rc.afterNames.length === rc.beforeNames.length + 1 &&
    rc.afterNames[0] === rc.beforeNames[0] &&
    /Audio/i.test(rc.afterNames[1] || '')
  log(insertedBelow, 'new track inserted directly below the right-clicked track', { afterNames: rc.afterNames?.slice(0, 6) })
  await app.shot(path.join(outDir, 'music-after-right-click-add-1366.png'))
  fs.copyFileSync(path.join(outDir, 'music-after-right-click-add-1366.png'), path.join(reportShots, 'music-after-right-click-add-1366.png'))

  // Empty project hint
  const emptyFile = app.path('add-track-empty.montage.json')
  const emptyProj = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  emptyProj.music = emptyMusicSection()
  fs.writeFileSync(emptyFile, JSON.stringify(emptyProj))
  await app.open(emptyFile, { music: true })
  await wait(1500)
  await app.ev(`
    const b = document.querySelector('[data-studio="music"]');
    if (b) { b.click(); await new Promise((r) => setTimeout(r, 800)); return 'ok' }
    return 'none'
  `)
  await wait(800)
  const hint = await app.ev(`
    const h = document.querySelector('[data-testid="arr-add-track-hint"]')
    const toolbar = document.querySelector('[data-testid="arr-add-track"]')
    // Measure the rendered text itself (the box may be as wide as the scrolled lane).
    let hr = null
    if (h) { const rg = document.createRange(); rg.selectNodeContents(h); hr = rg.getBoundingClientRect() }
    const cs = h ? getComputedStyle(h) : null
    return {
      rect: hr && { l: Math.round(hr.left), t: Math.round(hr.top), r: Math.round(hr.right), b: Math.round(hr.bottom), vw: innerWidth, vh: innerHeight },
      inViewport: !!hr && hr.width > 0 && hr.height > 0 && hr.left >= 0 && hr.top >= 0 && hr.right <= innerWidth && hr.bottom <= innerHeight,
      color: cs && cs.color, bg: cs && getComputedStyle(h.parentElement).backgroundColor,
      text: h?.textContent.trim() ?? null,
      toolbar: !!(toolbar && toolbar.getBoundingClientRect().width > 0),
      lanes: document.querySelectorAll('[data-testid="music-lane"]').length
    }
  `)
  log(hint.text === 'Right-click to add a track' && hint.lanes === 0, 'empty project shows right-click hint', hint)
  log(hint.inViewport === true, 'empty hint is inside the viewport with non-zero size', hint)
  log(hint.color !== hint.bg, 'empty hint colour differs from its background', hint)
  log(hint.toolbar === true, 'empty project still has toolbar Add track', hint)
  await app.shot(path.join(outDir, 'music-empty-hint-1366.png'))
  fs.copyFileSync(path.join(outDir, 'music-empty-hint-1366.png'), path.join(reportShots, 'music-empty-hint-1366.png'))

  // Music Video (combined): same no-inline-add rule on arrangement lanes
  const mv = app.path('add-track-rc-mv.montage.json')
  const mvProj = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  mvProj.music = starterMusicSection({})
  fs.writeFileSync(mv, JSON.stringify(mvProj))
  await app.open(mv, { music: true })
  await wait(1200)
  const goCombined = await app.ev(`
    let b = document.querySelector('[data-studio="combined"]')
    if (!b) {
      const t = [...document.querySelectorAll('button')].find((x) => /Music Video|Combined/.test(x.textContent) && /studio/i.test(x.getAttribute('aria-label') || x.textContent))
      if (t) {
        t.click()
        await new Promise((r) => setTimeout(r, 300))
        b = [...document.querySelectorAll('[role^="menuitem"], [data-studio="combined"]')].find((x) => /Music Video|Combined/.test(x.textContent || '') || x.dataset?.studio === 'combined')
      }
    }
    if (b) b.click()
    await new Promise((r) => setTimeout(r, 600))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 1200))
    return {
      timeline: !!document.querySelector('[data-testid="combined-timeline"]'),
      music: !!document.querySelector('[data-testid="combined-music"]'),
      addBtn: !!document.querySelector('[data-testid="arr-add-track"]'),
      laneBtns: document.querySelectorAll('[data-testid="arr-lane-add-audio"]').length,
      trackBtns: document.querySelectorAll('[data-testid="arr-track-add-audio"]').length,
      lanes: document.querySelectorAll('[data-testid="music-lane"]').length
    }
  `)
  log(!!goCombined.timeline && !!goCombined.music, 'Music Video combined opened', goCombined)
  log(goCombined.laneBtns === 0 && goCombined.trackBtns === 0, 'Music Video: no in-list Add audio', goCombined)
  log(goCombined.addBtn === true, 'Music Video: toolbar Add track present', goCombined)
  await app.shot(path.join(outDir, 'musicvideo-tracks-no-inline-add-1366.png'))
  fs.copyFileSync(path.join(outDir, 'musicvideo-tracks-no-inline-add-1366.png'), path.join(reportShots, 'musicvideo-tracks-no-inline-add-1366.png'))

  if (fails.length) {
    console.error('FAILED', fails.join(', '))
  } else {
    console.log('DONE all pass')
  }
} finally {
  try {
    await Promise.race([app.close?.() ?? Promise.resolve(), new Promise((r) => setTimeout(r, 5000))])
  } catch {
    /* ignore close hang */
  }
  process.exit(fails.length ? 1 : 0)
}
