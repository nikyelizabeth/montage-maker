// check: oneoff owner=f7-probe-app retire-after=never
// F7: what the app's own probe returns for the GIF test media. Run: node --import ./test/ts-hooks.mjs planning/app/checks/f7-probe-app.mjs
import { probeMedia } from '../../../src/main/ffmpeg.ts'

for (const n of ['still', 'animated', 'zero-delay']) {
  try {
    const p = await probeMedia(`planning/spikes/tm/gif/${n}.gif`)
    console.log(n, JSON.stringify({ duration: p.duration, w: p.width, h: p.height, hasVideo: p.hasVideo, frames: p.frames }))
  } catch (e) {
    console.log(n, 'ERROR', String(e))
  }
}
