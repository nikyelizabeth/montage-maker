// check: oneoff owner=ux-shell-accent-line-probe retire-after=never
// Temporary probe for the studio switch (UX-shell-accent-line CP2).
import { startFresh, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9389, env: { MM_TEST_WINDOW_SIZE: '1280x800', MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await wait(1500)
  const f = await app.makeProject({ name: 'probe', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }], sceneLength: 4 })
  await app.open(f)
  await wait(1800)
  console.log(JSON.stringify(await app.ev(`return { sw: !!document.querySelector('.studio-switch'), swText: [...document.querySelectorAll('.studio-switch button')].map((b) => b.textContent.trim()), dd: !!document.querySelector('[aria-label="Studio"]'), ddText: document.querySelector('[aria-label="Studio"]')?.textContent.trim() ?? null, tabs: [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim()), hdr: [...document.querySelectorAll('.header button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()).slice(0, 40) }`)))
} catch (e) { console.log('ERR', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
