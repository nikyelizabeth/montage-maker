// check: oneoff owner=claude-midi-record-stall retire-after=never
// DAW-D3b cp4: a stalled (suspended, not dead) native audio process during a live MIDI take in a PIN-protected profile.
// Fail closed: the stop request must not hang the app forever, the take must not be reported as finished/placed from
// data the engine never confirmed, journals hold no plaintext, and nothing resumes after restart + unlock.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(200) } return null }
function walk(dir, out = []) { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) { const p = path.join(dir, e.name); e.isDirectory() ? walk(p, out) : out.push(p) } return out }
const ps = (script) => spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], { encoding: 'utf8' })
const nativeCtl = (verb) => ps(`Add-Type -Name N -Namespace M -MemberDefinition '[DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr h); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr h);'; $n = 0; foreach ($p in Get-Process -Name mm-audio-service -ErrorAction SilentlyContinue) { [M.N]::${verb}($p.Handle) | Out-Null; $n++ }; Write-Output $n`).stdout.trim()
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
  // The test input only becomes selectable once discovery has listed it: refresh the list and retry until accepted.
  check('select test MIDI input', await poll(`await window.api.audio.midi.devices(); const r = await window.api.audio.midi.selectInputs(['mm-test-midi-input']); return r?.ok === true`, 20000))
  await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find(x => !/^Audio/.test(x.textContent)); b?.click(); return !!b`)
  check('Record MIDI enabled', await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  check('take started', await poll(`await window.api.audio.debugAdvance(480); return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`))
  await app.ev(`return await window.api.audio.midi.debugInput([[0x90,64,100],[0x80,64,0]])`)
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(500)
  const suspended = nativeCtl('NtSuspendProcess')
  check('native audio process suspended', Number(suspended) >= 1, suspended)
  // Stop while the engine cannot answer: must return (bounded) and must not claim success.
  const t0 = Date.now()
  const stop = await app.ev(`return await Promise.race([window.api.audio.midiCapture({ action: 'stop' }), new Promise((r) => setTimeout(() => r({ timedOut: true }), 20000))])`, 30000).catch((e) => ({ error: String(e) }))
  const took = Date.now() - t0
  console.log('stop while stalled', took + 'ms', JSON.stringify(stop))
  check('stop returned within 20 s (the app did not hang)', !stop?.timedOut && took < 20000, { took })
  check('a stalled engine is not reported as a finished take', !(stop?.ok && stop.state?.capture?.phase === 'finished'), stop)
  await app.shot(path.join(shotsDir, 'claude-midi-record-stall.png')).catch(() => {})
  const files = walk(app.data).filter((f) => /\.mmmidi$/.test(f))
  const plain = files.filter((f) => { const b = fs.readFileSync(f); return b.includes(Buffer.from('MThd')) || b.includes(Buffer.from('"pitch"')) || b.includes(Buffer.from('"note"')) || b.includes(Buffer.from('mm-test-midi-input')) })
  check('no plaintext note/device data in journals while stalled', plain.length === 0, plain)
  nativeCtl('NtResumeProcess')
  await app.restart({ graceful: true }).catch((e) => console.log('restart note', String(e)))
  const unlocked = await app.ev(`return await window.api.security.unlock('primary','7391')`).catch((e) => ({ error: String(e) }))
  check('unlock after restart', unlocked?.ok, unlocked)
  await wait(1500)
  const st = await app.ev(`return await window.api.audio.midiCapture({ action: 'state' })`).catch((e) => ({ error: String(e) }))
  check('recording does not resume after restart', !st?.ok || st.state?.capture?.phase !== 'capturing', st)
  const after = walk(app.data).filter((f) => /\.mmmidi$/.test(f)).filter((f) => { const b = fs.readFileSync(f); return b.includes(Buffer.from('MThd')) || b.includes(Buffer.from('"pitch"')) || b.includes(Buffer.from('mm-test-midi-input')) })
  check('no plaintext journals after restart', after.length === 0, after)
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'claude-midi-record-stall-failure.png')).catch(() => {}) }
finally { try { nativeCtl('NtResumeProcess') } catch { /* best effort */ } await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
