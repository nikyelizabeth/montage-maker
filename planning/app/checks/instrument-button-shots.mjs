// check: oneoff owner=FIX-instrument-discoverability-shots retire-after=never
// Arrange: add a MIDI / Instrument track + a Drum / Pads track via the toolbar Add track menu, shoot the headers, open the
// Instrument popover and shoot it. Mirage + Light at 1920x1080 and 1366x768.
// PNG: planning/app/shots/instrument-button-<headers|popover>-<theme>-<size>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/instrument-button-shots.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 500))
const THEMES = [{ id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'light', skin: 'light', theme: 'light' }]
let port = 9561
for (const size of ['1920x1080', '1366x768']) {
  const app = await startFresh({ port: port++, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path('instrument-shots.montage.json')
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    project.music = starterMusicSection({})
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
    await wait(2500)
    await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    for (const label of ['MIDI / Instrument track', 'Drum / Pads track']) {
      const r = await app.ev(`
        document.querySelector('[data-testid="arr-add-track"]')?.click()
        await new Promise((r) => setTimeout(r, 400))
        const it = [...document.querySelectorAll('[role^="menuitem"], [role="option"], button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)}))
        if (!it) return { ok: false, items: [...document.querySelectorAll('[role^="menuitem"]')].map((x) => x.textContent.trim()) }
        it.click()
        await new Promise((r) => setTimeout(r, 600))
        return { ok: true }`)
      log(r.ok, `${size} add ${label}`, r)
    }
    const hdr = await app.ev(`
      const btns = [...document.querySelectorAll('[data-testid="arr-track-instrument"]')]
      return btns.map((b) => ({ text: b.textContent.trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), aria: b.getAttribute('aria-label') }))`)
    log(hdr.length >= 2, `${size} instrument + drum buttons visible`, hdr)
    // Give the track list the height (collapse the lower panel) and scroll the two new tracks into view for the header shots.
    await app.ev(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Collapse'))?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    const reveal = `const bs = [...document.querySelectorAll('[data-testid="arr-track-instrument"]')]; bs[0]?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return bs.map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), inView: r.top >= 0 && r.bottom <= innerHeight && r.width > 0 } })`
    for (const t of THEMES) {
      await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
      const vis = await app.ev(reveal)
      log(vis.length >= 2 && vis.every((v) => v.inView), `${size} ${t.id} buttons in view`, vis)
      await app.shot(path.join(shotsDir, `instrument-button-headers-${t.id}-${size}.png`))
      const open = await app.ev(`
        const b = [...document.querySelectorAll('[data-testid="arr-track-instrument"]')].find((x) => !/Drum Rack/.test(x.textContent))
        if (!b) return { ok: false }
        b.click()
        await new Promise((r) => setTimeout(r, 600))
        const d = document.querySelector('[data-testid="track-instrument-dialog"]')
        const rect = d?.closest('[role="dialog"]')?.getBoundingClientRect()
        return { ok: !!d, search: !!d?.querySelector('[data-testid="instrument-search"]'), select: !!d?.querySelector('[data-testid="instrument-select"]'),
          sampler: /Sampler \\/ zones/.test(d?.textContent ?? ''), clipped: rect ? (rect.bottom > innerHeight + 1 || rect.right > innerWidth + 1 || rect.top < -1 || rect.left < -1) : null }`)
      log(open.ok && open.search && open.select && open.sampler && open.clipped === false, `${size} ${t.id} popover`, open)
      await app.shot(path.join(shotsDir, `instrument-button-popover-${t.id}-${size}.png`))
      const closed = await app.ev(`document.querySelector('[role="dialog"] button[aria-label="Close"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return !document.querySelector('[data-testid="track-instrument-dialog"]')`)
      log(closed === true, `${size} ${t.id} popover closes`, closed)
    }
  } catch (err) { log(false, `${size} shots`, String(err?.stack ?? err)) }
  await app.stop()
}
process.exit(0)
