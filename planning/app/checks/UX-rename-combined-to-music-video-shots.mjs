// check: oneoff owner=UX-rename-combined-to-music-video-shots retire-after=never
// UX-rename-combined-to-music-video: the studio bar, Home Create cards and tab fit after Combined -> Music Video.
// PNGs: planning/reports/fidelity/UX-rename-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/UX-rename-combined-to-music-video-shots.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
const outDir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
fs.mkdirSync(outDir, { recursive: true })

// 1) Studio bar at 1366x768 (Music Video studio, then Video) and 1440x900.
// Optional argv[2] = one size to run alone (a second app started in the same process failed to open its project).
const ALL = [['1366x768', 9411], ['1440x900', 9412]]
for (const [size, port] of process.argv[2] ? ALL.filter(([s]) => s === process.argv[2]) : ALL) {
  const app = await startFresh({ port, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path(`rename-${size}.montage.json`)
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    project.music = starterMusicSection({})
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    const bar = await app.ev(`
      const tabs = [...document.querySelectorAll('[data-studio]')].map((b) => {
        const r = b.getBoundingClientRect()
        return { studio: b.getAttribute('data-studio'), text: b.textContent.trim(), right: Math.round(r.right), clipped: b.scrollWidth > b.clientWidth + 1 }
      })
      const pill = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || ''))
      return { innerWidth: window.innerWidth, tabs, pill: pill ? { text: pill.textContent.trim(), aria: pill.getAttribute('aria-label') } : null }`)
    log(bar.tabs.every((t) => !t.clipped && t.right <= bar.innerWidth), `${size} studio tabs fit`, bar)
    await app.shot(path.join(outDir, `UX-rename-${size}-video-bar.png`))
    const switched = await app.ev(`
      const b = document.querySelector('[data-studio="combined"]')
      if (!b) return { switched: false }
      b.click()
      await new Promise((r) => setTimeout(r, 800))
      ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
      await new Promise((r) => setTimeout(r, 1500))
      const after = [...document.querySelectorAll('[data-studio]')].map((x) => ({ studio: x.getAttribute('data-studio'), text: x.textContent.trim(), selected: x.getAttribute('aria-selected') ?? x.getAttribute('aria-pressed') ?? x.dataset.active ?? null }))
      const pill = [...document.querySelectorAll('button')].find((x) => /studio/i.test(x.getAttribute('aria-label') || '') && /Music Video/i.test(x.textContent))
      return { switched: true, after, pill: pill ? pill.textContent.trim() : null, status: document.body.innerText.includes('Music Video Studio'), combinedTimeline: !!document.querySelector('[data-testid="combined-timeline"]'), musicLanes: !!document.querySelector('[data-testid="combined-music"]') }`)
    log(!!switched.switched && !!switched.pill && switched.combinedTimeline, `${size} Music Video studio selected and its layout is shown`, switched)
    await app.shot(path.join(outDir, `UX-rename-${size}-music-video-bar.png`))
  } catch (err) {
    log(false, `${size} studio bar`, String(err?.stack ?? err))
  }
  await app.stop()
}

// 2) Home Create cards (no project open) at 1440x900.
const home = await startFresh({ port: 9413, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  const cards = await home.ev(`
    const t = document.body.innerText
    return { hasMusicVideo: /Music Video/.test(t), hasSongVideo: /Song \\+ video/.test(t), oldCombined: /\\bCombined\\b/.test(t) }`)
  log(!!cards.hasMusicVideo && !cards.oldCombined, 'Home Create cards read Music Video', cards)
  await home.shot(path.join(outDir, 'UX-rename-1440x900-home-create.png'))
} catch (err) {
  log(false, 'home create cards', String(err?.stack ?? err))
}
await home.stop()
process.exit(0)
