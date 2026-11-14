// check: oneoff owner=claude-midi-record-quit retire-after=never
// DAW-D3 cp4b: graceful quit (window close) during a live MIDI take in a PIN-protected profile.
// The take must be journaled encrypted (no plaintext note data), and after restart + unlock recording must not resume.
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
function walk(dir, out = []) { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) { const p = path.join(dir, e.name); e.isDirectory() ? walk(p, out) : out.push(p) } return out }
try {
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  check('PIN configured', (await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))?.ok)
  check('profile encryption enabled', (await app.ev(`return await window.api.security.setEncrypted('7391', true)`))?.ok)
  check('select test MIDI input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-test-midi-input'])`))?.ok)
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find(x => !/^Audio/.test(x.textContent)); b?.click(); return !!b`)
  check('Record MIDI enabled', await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  check('take started', await poll(`await window.api.audio.debugAdvance(480); return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`))
  await app.ev(`return await window.api.audio.midi.debugInput([[0x90,64,100],[0x80,64,0]])`)
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(500)
  // Quit like closing the window, with the take still running.
  await app.restart({ graceful: true }).catch((e) => console.log('restart note', String(e)))
  console.log('graceful exit', app.lastGraceful)
  const files = walk(app.data).filter((f) => /\.mmmidi$/.test(f))
  check('take journal exists after quit', files.length >= 1, files)
  const plain = files.filter((f) => { const b = fs.readFileSync(f); return b.includes(Buffer.from('MThd')) || b.includes(Buffer.from('"pitch"')) || b.includes(Buffer.from('"note"')) })
  check('no plaintext note data in journals after quit', plain.length === 0, plain)
  // After restart the profile is locked; unlock, then recording must not be running.
  const unlocked = await app.ev(`return await window.api.security.unlock('primary','7391')`).catch((e) => ({ error: String(e) }))
  check('unlock after restart', unlocked?.ok, unlocked)
  await wait(1500)
  const st = await app.ev(`return await window.api.audio.midiCapture({ action: 'state' })`).catch((e) => ({ error: String(e) }))
  check('recording does not resume after restart', !st?.ok || st.state?.capture?.phase !== 'recording', st)
  await app.shot(path.join(shotsDir, 'claude-midi-record-after-quit.png')).catch(() => {})
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'claude-midi-record-quit-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
