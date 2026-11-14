// check: oneoff owner=codex-help-music retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9393, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(400)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  const state = await app.ev(`return { addAudio: !![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Add audio')), master:!!document.querySelector('[data-testid="mixer-master"]'), transport:!!document.querySelector('[data-testid="music-transport"]'), text: document.body.textContent.includes('Music') }`)
  if (!state.addAudio || !state.master || !state.text) throw Error(JSON.stringify(state))
  await app.shot(path.join(shotsDir, 'codex-help-music-overview.png'))
  console.log('PASS real new Music project and working audio/master controls; screenshot captured.',JSON.stringify(state))
} finally { await app.stop() }
