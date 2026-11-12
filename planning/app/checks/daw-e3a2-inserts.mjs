// DAW-E3a2 cp5 in-app check (isolated test instance, startFresh = temp MM_DATA): the test-only Mirage Stub Gain VST3 is
// scanned from a user folder, elevated to Trusted with the confirmed warning (sandboxed loading is 3530b), inserted on an
// audio track from the mixer strip's Plugins dialog, played, its host killed through the test hook -> crash toast naming
// plugin + track, slot "Bypassed after a crash" + Re-enable, chip shown off; Re-enable clears it.
// Needs: npm run build, npm run build:native. Run: npm run harness:inserts
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
// Neutral location (no user name in shown paths); never a stable data folder.
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E3')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e3a2')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9435, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const SLOT = `const s = document.querySelector('[data-testid="plugin-slot"]'); if (!s) return null;
  return { state: s.dataset.state, text: s.innerText.replace(/\\s+/g, ' ').trim(), crashed: !!s.querySelector('[data-testid="plugin-slot-crashed"]') }`
const CHIPS = `return [...document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelectorAll('[data-testid="mixer-chip"]') ?? []].map((c) => ({ t: c.textContent, off: c.classList.contains('off') }))`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  // a new song has audio tracks; a clip (when the Add audio button is there) gives the slot something to process
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))

  // 1. scan the user folder; the sandbox cannot load it yet (3530b) -> Scan as Trusted with the confirmed warning
  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  const offer = await poll(`return document.querySelector('[data-testid="plugin-scan-trusted"]')?.getAttribute('aria-label') ?? null`, 150)
  check('sandbox scan refused (known limit 3530b): Scan as Trusted offered', /MirageStubGain/.test(offer ?? ''), offer)
  await app.ev(`document.querySelector('[data-testid="plugin-scan-trusted"]').click();return true`)
  const confirm = await poll(`const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => /Scan as Trusted\\?/.test(x.textContent)); return d ? d.innerText.replace(/\\s+/g, ' ').trim() : null`, 50)
  check('Trusted warning shown before anything runs', !!confirm && /can read your files and use the network/.test(confirm), confirm)
  await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Scan as Trusted').click();return true`)
  const found = await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)
  check('Trusted scan lists the stub effect as Found', !!found, found)
  await app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click();return true`); await wait(400)

  // 2. insert from the strip's chips -> Plugins dialog -> Insert plugin...
  await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]').click();return true`)
  check('strip insert chips open "Plugins on <track>"', await poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30))
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
  check('Insert plugin... lists the scanned effect', !!pick, opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('slot added', await poll(`return !!document.querySelector('[data-testid="plugin-slot"]')`, 30))

  // 3. play: the host starts on the running device clock
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const ready = await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100)
  check('slot ready while playing', !!ready, await app.ev(SLOT))
  check('mixer chip names the plugin', (await app.ev(CHIPS)).some((c) => /Stub ?Gain/i.test(c.t) && !c.off), await app.ev(CHIPS))
  await app.shot(path.join(shotsDir, `daw-e3a2-slot-ready-${size}.png`))

  // 4. kill the host (test hook) -> crash toast + forced bypass + Re-enable
  const killed = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot"]'); const id = s?.getAttribute('data-slot-id'); const chain = s?.getAttribute('data-chain'); if (!id || !chain) return { ok: false, why: 'no ids' }; return await window.api.plugins.testKillSlot(chain, id)`, 15000)
  check('test hook killed the host', killed?.ok === true, killed)
  const crashed = await poll(`const s = document.querySelector('[data-testid="plugin-slot-crashed"]'); return s ? s.innerText.replace(/\\s+/g, ' ').trim() : null`, 100)
  check('slot shows "Bypassed after a crash" with Re-enable', !!crashed && /Bypassed after a crash/.test(crashed) && /Re-enable/.test(crashed), crashed)
  check('mixer chip shows the plugin bypassed', (await app.ev(CHIPS)).some((c) => /Stub ?Gain/i.test(c.t) && c.off), await app.ev(CHIPS))
  await app.shot(path.join(shotsDir, `daw-e3a2-crash-bypassed-${size}.png`))
  // The crash notice is a toast notification; while the transport plays the app keeps toasts quiet (shouldSuppressToast),
  // so it is read from the notification centre (bell), where every toast also lands.
  await app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`); await wait(300)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /notification/i.test((x.getAttribute('aria-label') ?? '') + (x.title ?? ''))); b?.click(); return !!b`)
  const toast = await poll(`const t = document.body.innerText.split('\\n').find((l) => /stopped responding and was bypassed/.test(l)); return t ?? null`, 30)
  check('crash notice (notification centre) names plugin and track', !!toast && /Stub ?Gain/i.test(toast) && /on Audio 1/.test(toast), toast)
  await app.shot(path.join(shotsDir, `daw-e3a2-crash-notice-${size}.png`))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`); await wait(300)
  await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]').click();return true`)
  await poll(`return !!document.querySelector('[data-testid="plugin-slot-reenable"]')`, 30)

  // 5. Re-enable clears the forced bypass
  await app.ev(`document.querySelector('[data-testid="plugin-slot-reenable"]').click();return true`)
  const cleared = await poll(`return !document.querySelector('[data-testid="plugin-slot-crashed"]')`, 50)
  check('Re-enable clears the crash bypass', !!cleared, await app.ev(SLOT))
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e3a2-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000) // the host process may still hold the plugin file for a moment
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e3a2-inserts: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
