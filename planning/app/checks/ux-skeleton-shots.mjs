// check: oneoff owner=ux-skeleton-shots retire-after=never
// FIX-UIREVIEW-UX-speed-budgets-b cp3: transient Home Recent cover skeleton in every theme + the loaded blank tile.
// Isolated TEMP profile only (startFresh refuses data outside %TEMP%). The covers of a one-photo fixture are read in a few ms,
// so the loading state is forced through CDP (test hook, never product behaviour): the blank tile gets `hub-recent-loading`,
// exactly the markup RecentThumb renders with loading=true (test/hubSkeleton.test.ts). The pulse is frozen at its midpoint
// (opacity 0.5) so the shot is deterministic. It also reads the computed animation under the in-app Reduce motion pref.
// Run: node planning/app/checks/ux-skeleton-shots.mjs
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const opts = { port: 9377, env: { MM_TEST_WINDOW_SIZE: '1440x900' } }
const themes = [
  ['mirage', { theme: 'mirage' }],
  ['studio', { theme: 'studio' }],
  ['hardware', { theme: 'hardware' }],
  ['light', { theme: 'light' }],
  ['gray', { theme: 'gray' }],
  ['pink', { theme: 'pink' }],
  ['hc', { theme: 'mirage', highContrast: true }]
]
const out = { shots: [], motion: {}, errors: [] }
const app = await startFresh(opts)
const setAppearance = (extra) => app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, ui: { ...s.ui, launch: { mode: 'home', workspace: 'montage' }, appearance: { accent: 'mirage', ...${JSON.stringify(extra)} } } }); return true`)
const toHome = async () => {
  for (let i = 0; i < 40; i++) {
    if (await app.ev(`return !!document.querySelector('.hub-view .hub-recent-blank, .hub-view .hub-recent-thumb')`, 5000).catch(() => false)) return
    await wait(500)
  }
  throw new Error('Home with a Recent card did not appear: ' + (await app.ev('return document.body.innerText.slice(0, 400)').catch(String)))
}
const force = () => app.ev(`
const t = document.querySelector('.hub-view .hub-recent-blank');
if (!t) return { blank: false };
t.classList.add('hub-recent-loading');
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const anims = t.getAnimations();
for (const a of anims) { a.pause(); a.currentTime = 700; }
const cs = getComputedStyle(t);
return { blank: true, animationName: cs.animationName, opacity: cs.opacity, anims: anims.length,
  root: { theme: document.documentElement.dataset.theme, skin: document.documentElement.dataset.skin, contrast: document.documentElement.dataset.contrast ?? null, reduceMotion: document.documentElement.dataset.reduceMotion ?? null },
  windowsReduce: matchMedia('(prefers-reduced-motion: reduce)').matches };`)
try {
  await app.makeProject({ name: 'ux-skeleton-fixture', sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  for (const [tag, a] of themes) {
    await setAppearance(a)
    await app.restart()
    await toHome()
    const f = await force()
    const file = path.join(shotsDir, `ux-skeleton-${tag}-1440.png`)
    await app.shot(file)
    out.shots.push({ file: path.relative(process.cwd(), file), ...f })
  }
  // Loaded state, no cover: the plain gradient tile (no skeleton class), Mirage.
  await setAppearance({ theme: 'mirage' })
  await app.restart()
  await toHome()
  out.blankLoaded = await app.ev(`await new Promise((r) => setTimeout(r, 1500)); const t = document.querySelector('.hub-view .hub-recent-blank'); return { blank: !!t, loading: !!t?.classList.contains('hub-recent-loading'), img: !!document.querySelector('.hub-view img.hub-recent-thumb'), bg: t ? getComputedStyle(t).backgroundImage.slice(0, 160) : null }`)
  const blankFile = path.join(shotsDir, 'ux-skeleton-blank-loaded-1440.png')
  await app.shot(blankFile)
  out.shots.push({ file: path.relative(process.cwd(), blankFile), ...out.blankLoaded })
  // Reduce motion pref (in-app), whatever Windows says: On -> no animation; Off -> pulse.
  for (const [k, rm] of [['prefOn', true], ['prefOff', false]]) {
    await setAppearance({ theme: 'mirage', reduceMotion: rm })
    await app.restart()
    await toHome()
    out.motion[k] = await app.ev(`
const t = document.querySelector('.hub-view .hub-recent-blank'); t.classList.add('hub-recent-loading');
await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const s = document.createElement('div'); s.className = 'ui-skeleton-line'; document.body.appendChild(s);
const r = { reduceMotion: document.documentElement.dataset.reduceMotion ?? null, windowsReduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
  recent: getComputedStyle(t).animationName, skeletonLine: getComputedStyle(s).animationName, recentAnims: t.getAnimations().length };
s.remove(); return r;`)
  }
  // 1366x768, Mirage, skeleton.
  await setAppearance({ theme: 'mirage' })
  opts.env.MM_TEST_WINDOW_SIZE = '1366x768'
  await app.restart()
  await toHome()
  const f = await force()
  const small = path.join(shotsDir, 'ux-skeleton-mirage-1366.png')
  await app.shot(small)
  out.shots.push({ file: path.relative(process.cwd(), small), ...f })
} catch (e) {
  out.errors.push(String(e?.stack ?? e))
} finally {
  await app.stop()
}
writeFileSync(path.join(shotsDir, 'ux-skeleton-result.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 2))
process.exit(out.errors.length ? 1 : 0)
