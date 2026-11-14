// check: oneoff owner=claude-rec-preset-ui retire-after=never
// AUDIO-recording-preset-wiring cp2: the "Use low-latency buffer while recording" setting in Audio Device Setup (null audio engine).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  check('open-device-setup button', await poll(`return !!document.querySelector('[data-testid="open-device-setup"]')`))
  await app.ev(`document.querySelector('[data-testid="open-device-setup"]').click(); return true`)
  check('preset controls shown', await poll(`return !!document.querySelector('[data-testid="audio-rec-preset"] input[type=checkbox]')`))
  const off = await app.ev(`return document.querySelector('[data-testid="audio-rec-preset"] input[type=checkbox]').checked`)
  check('off by default', off === false, off)
  await app.ev(`document.querySelector('[data-testid="audio-rec-preset"] input[type=checkbox]').click(); return true`)
  await wait(600)
  const saved = await app.ev(`return await window.api.audio.recPresetGet()`)
  check('toggle saved', saved?.ok && saved.preset?.enabled === true && saved.preset?.frames === 128, saved)
  const sizes = await app.ev(`return [...document.querySelectorAll('[data-testid="audio-rec-preset-size"] option')].map(o => Number(o.value))`)
  check('sizes never above 2048', sizes.length > 0 && sizes.every((n) => n <= 2048), sizes)
  await app.shot(path.join(shotsDir, 'rec-preset-setting.png'))
} catch (e) { check('no exception', false, String(e)) }
await app.close?.()
const failed = results.filter((r) => !r.pass).length
console.log(failed ? `${failed} FAILED` : 'ALL PASS')
process.exit(failed ? 1 : 0)
