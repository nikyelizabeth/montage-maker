// check: oneoff owner=codex-midi-inputs retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const app = await startFresh({ port: 9389, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await app.ev(`const b = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Open device setup')); b.click(); return true`)
  const loaded = await poll(`return !!document.querySelector('[data-testid="midi-input-setup"] input') && !document.querySelector('[data-testid="midi-connect"]').disabled`)
  check('MIDI input panel loads', loaded, loaded ? undefined : await app.ev(`return { setup: await window.api.audio.midi.setup(), panel: document.querySelector('[data-testid="midi-input-setup"]')?.innerText }`))
  await app.ev(`document.querySelector('[data-testid="midi-input-setup"]')?.scrollIntoView({block:'center'}); return true`)
  const before = await app.ev(`return await window.api.audio.midi.inputState()`)
  check('opening setup does not open a MIDI port', before.ok && before.state.streams.length === 0)
  await app.ev(`const label = [...document.querySelectorAll('[data-testid="midi-input-setup"] label')].find(x => x.textContent.includes('Test MIDI input')); label.querySelector('input').click(); document.querySelector('[data-testid="midi-connect"]').click(); return true`)
  const connected = await poll(`const r = await window.api.audio.midi.inputState(); return r.ok && r.state.streams.find(s => s.id === 'mm-test-midi-input' && s.open) || null`)
  check('explicit Connect opens only the selected deterministic test input', connected?.open && connected.capturing === false, connected)
  await app.ev(`return await window.api.audio.midi.debugInput([[0x90,60,100],[0x80,60,0]])`)
  check('unarmed messages remain activity without a take', await poll(`const r = await window.api.audio.midi.inputState(); const s = r.state?.streams[0]; return s?.accepted === 2 && !s.capturing && !s.pending`))
  check('connected UI states Recording off', await poll(`return document.querySelector('[data-testid="midi-stream-state"]')?.textContent.includes('Recording off')`))
  const prefs = path.join(app.data, 'midi-devices.json')
  const saved = JSON.parse(readFileSync(prefs, 'utf8'))
  check('preferences have format and writer versions', saved.formatVersion === 1 && saved.writerVersion && saved.inputs[0] === 'mm-test-midi-input')
  saved.futureMetadata = { keep: 'unknown-value' }; writeFileSync(prefs, JSON.stringify(saved))
  await app.ev(`document.querySelector('[data-testid="midi-disconnect"]').click(); return true`)
  check('Disconnect preserves remembered selection', await poll(`const s = await window.api.audio.midi.setup(); return s.ok && s.state.streams.length === 0 && s.saved.inputs[0] === 'mm-test-midi-input'`))
  await app.ev(`document.querySelector('[data-testid="midi-connect"]').click(); return true`)
  await poll(`const r = await window.api.audio.midi.inputState(); return r.state?.streams[0]?.open`)
  check('selection save retains unknown preference fields', JSON.parse(readFileSync(prefs, 'utf8')).futureMetadata?.keep === 'unknown-value')
  await app.shot(path.join(shotsDir, 'codex-midi-inputs-connected.png'))
  await app.restart({ graceful: true })
  check('relaunch remembers selection without reconnecting', await app.ev(`const s = await window.api.audio.midi.setup(); return s.ok && s.state.streams.length === 0 && s.saved.inputs[0] === 'mm-test-midi-input'`))
  check('test profile PIN configured', (await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))?.ok)
  check('profile encryption enabled', (await app.ev(`return await window.api.security.setEncrypted('7391', true)`))?.ok)
  check('MIDI preferences migrate to encrypted storage without plaintext identifiers', !existsSync(prefs) && existsSync(path.join(app.data, 'midi-devices.enc')) && !readFileSync(path.join(app.data, 'midi-devices.enc')).includes(Buffer.from('mm-test-midi-input')))
  check('encrypted preferences still connect explicitly', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-test-midi-input'])`))?.ok)
  await app.ev(`return await window.api.security.lock()`)
  await wait(1500)
  check('unlock succeeds', (await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  await wait(1000)
  check('lock closes port and unlock never reconnects it', await app.ev(`const s = await window.api.audio.midi.setup(); return s.ok && s.state.streams.length === 0 && s.saved.inputs[0] === 'mm-test-midi-input'`))
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'codex-midi-inputs-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`)
process.exit(results.every(r => r.pass) ? 0 : 1)
