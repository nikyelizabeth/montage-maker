// check: oneoff owner=codex-midi-outputs retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const app = await startFresh({ port: 9390, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body) { for (const end = Date.now() + 15000; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await app.ev(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Open device setup')).click(); return true`)
  check('output setup loads', await poll(`return !!document.querySelector('[data-testid="midi-output-setup"] input') && !document.querySelector('[data-testid="midi-output-connect"]').disabled`))
  check('discovery opens no output', await app.ev(`const r = await window.api.audio.midi.outputState(); return r.ok && !r.state.streams.length`))
  await app.ev(`document.querySelector('[data-testid="midi-output-setup"]').scrollIntoView({block:'center'}); const label = [...document.querySelectorAll('[data-testid="midi-output-setup"] label')].find(x => x.textContent.includes('Test MIDI output')); label.querySelector('input').click(); return true`)
  await app.ev(`document.querySelector('[data-testid="midi-output-connect"]').click(); return true`)
  check('explicit connect opens test output and acknowledges silence', await poll(`const r = await window.api.audio.midi.outputState(); return r.ok && r.state.streams[0]?.open && r.state.streams[0].panicGeneration === r.state.generation`))
  const prefs = path.join(app.data, 'midi-devices.json')
  const saved = JSON.parse(readFileSync(prefs, 'utf8')); saved.futureMetadata = { keep: 1 }; writeFileSync(prefs, JSON.stringify(saved))
  check('versioned output intent saved', saved.formatVersion === 1 && saved.writerVersion && saved.outputs[0] === 'mm-test-midi-output')
  await app.ev(`document.querySelector('[data-testid="midi-output-disconnect"]').click(); return true`)
  check('disconnect keeps remembered output', await poll(`const r = await window.api.audio.midi.setup(); return r.ok && !r.outputState.streams.length && r.saved.outputs[0] === 'mm-test-midi-output'`))
  await app.ev(`return await window.api.audio.midi.selectInputs(['mm-test-midi-input'])`)
  await app.ev(`return await window.api.audio.midi.selectOutputs(['mm-test-midi-output'])`)
  const both = JSON.parse(readFileSync(prefs, 'utf8'))
  check('input/output changes preserve each other and unknown fields', both.inputs[0] === 'mm-test-midi-input' && both.outputs[0] === 'mm-test-midi-output' && both.futureMetadata.keep === 1)
  await wait(1500)
  await app.shot(path.join(shotsDir, 'codex-midi-outputs-connected.png'))
  await app.restart({ graceful: true })
  check('relaunch remembers outputs without opening them', await app.ev(`const r = await window.api.audio.midi.setup(); return r.ok && !r.outputState.streams.length && r.saved.outputs[0] === 'mm-test-midi-output'`))
  check('test PIN configured', (await app.ev(`return await window.api.security.setPrimary('', 'pin', '7391')`))?.ok)
  check('decoy configured', (await app.ev(`return await window.api.security.setDecoy('7391', 'primary', '2580')`))?.ok)
  check('encryption enabled', (await app.ev(`return await window.api.security.setEncrypted('7391', true)`))?.ok)
  check('output id protected without plaintext preferences', !existsSync(prefs) && existsSync(path.join(app.data, 'midi-devices.enc')) && !readFileSync(path.join(app.data, 'midi-devices.enc')).includes(Buffer.from('mm-test-midi-output')))
  check('encrypted output selection works', (await app.ev(`return await window.api.audio.midi.selectOutputs(['mm-test-midi-output'])`))?.ok)
  await app.ev(`return await window.api.security.lock()`)
  await wait(1500)
  check('unlock succeeds', (await app.ev(`return await window.api.security.unlock('primary','7391')`))?.ok)
  await wait(1000)
  check('lock closes outputs and unlock never reopens them', await app.ev(`const r = await window.api.audio.midi.setup(); return r.ok && !r.outputState.streams.length && r.saved.outputs[0] === 'mm-test-midi-output'`))
  await app.ev(`return await window.api.security.lock()`)
  await wait(1000)
  // Entering decoy reloads the editor; the initiating CDP context can disappear before its reply.
  await app.ev(`return await window.api.security.unlock('primary','2580')`).catch(() => null)
  check('decoy unlock succeeds', await poll(`return (await window.api.security.get()).decoy === true`))
  check('decoy cannot read real MIDI preferences or connect outputs', await app.ev(`try { const r = await window.api.audio.midi.setup(); if (r.ok) return false; const c = await window.api.audio.midi.selectOutputs(['mm-test-midi-output']); return c.ok === false } catch { return true }`))
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'codex-midi-outputs-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`)
process.exit(results.every(r => r.pass) ? 0 : 1)
