// check: oneoff owner=mp2-export-baseline retire-after=never
// Is an export of a project with a video clip working in this environment at all (no player, no Library involved)?
//   node planning/app/checks/mp2-export-baseline.mjs
import { startFresh, wait } from './lib/fresh.mjs'

let app
try {
  app = await startFresh({ port: 9375 })
  const file = await app.makeProject({ name: 'mp2base', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }] })
  await app.open(file)
  await wait(1500)
  try {
    const out = await app.exportClip('mp2base')
    console.log('PASS  export of a video project works without the player', out)
  } catch (e) {
    console.log('FAIL  export of a video project', String(e.message ?? e).slice(0, 400))
  }
} finally {
  await app?.stop()
  process.exit(0)
}
