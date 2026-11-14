// check: oneoff owner=daw-e3b-instrument retire-after=never
// DAW-E3b cp5 in-app check (isolated test instance, startFresh = temp MM_DATA): the test-only Mirage Stub Instrument VST3
// (0.25 while a note is held) is scanned from a user folder (Trusted, confirmed warning), chosen as the INSTRUMENT of a MIDI
// track from the mixer strip's Plugins dialog, the song plays (the stub plays the clip's notes: master meter > 0), the
// host is killed through the test hook -> "Bypassed after a crash" + Re-enable and the notice naming plugin + track;
// Re-enable clears it. Needs: npm run build, npm run build:native. Run: npm run harness:instrument
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E3b')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubInstrument.vst3'), { recursive: true })

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const SYNTH_ONLY = process.argv.includes('--synth')
const app = await startFresh({ port: 9436, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder } })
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
const STRIP = `[...document.querySelectorAll('[data-testid="mixer-strip"]')].find((s) => /Lead/.test(s.textContent))`
const SLOT = `const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); if (!s) return null;
  return { state: s.dataset.state, text: s.innerText.replace(/\\s+/g, ' ').trim(), crashed: !!s.querySelector('[data-testid="plugin-slot-crashed"]') }`
const PEAK = `return Number(document.querySelector('[data-testid="mixer-master-meter"]')?.dataset.peak ?? 0)`
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`)
const openPlugins = () => app.ev(`const s = ${STRIP}; s?.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return !!s`)
try {
  // a song with one instrument track "Lead" holding a 2-bar clip of long notes (the starter audio tracks have no clips)
  const file = await app.makeProject({ name: 'e3b-instrument', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'instrument', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840 * 4, events: [],
      notes: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: 'n' + i, tick: i * 1920, duration: 1800, channel: 0, pitch: 60 + i, velocity: 96 })) }] },
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('MIDI track "Lead" strip in the mixer', await poll(`return !!${STRIP}`, 30))

  // DAW-E3e cp1 baseline (--synth): the same clip on the BUILT-IN synth (no plugin) -> does the master meter move at all?
  if (SYNTH_ONLY) {
    await poll(`return /Audio: ready/.test(document.body.innerText)`, 100)
    await app.ev(`window.__m = { n: 0, max: 0 }; window.api.audio.onMeters((m) => { window.__m.n++; window.__m.max = Math.max(window.__m.max, Number(m?.outputPeak) || 0) }); return true`)
    console.log('SETUP', JSON.stringify(await app.ev(`const s = await window.api.audio.setup(); return JSON.stringify(s).slice(0, 600)`, 15000)))
    await app.ev(`await window.api.audio.tone(true); await new Promise((r) => setTimeout(r, 1500)); await window.api.audio.tone(false); await new Promise((r) => setTimeout(r, 300)); return true`, 15000)
    console.log('TONE meters', JSON.stringify(await app.ev(`const r = { ...window.__m }; window.__m = { n: 0, max: 0 }; return r`)))
    await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
    const trace = []
    for (let i = 0; i < 8; i++) { await wait(500); trace.push(await app.ev(`return { t: document.querySelector('[data-testid="transport-time"]')?.innerText.replace(/\\s+/g, ' '), peak: document.querySelector('[data-testid="mixer-master-meter"]')?.dataset.peak, play: document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') ?? document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-label'), status: [...document.querySelectorAll('footer, [role="status"]')].map((x) => x.innerText.replace(/\\s+/g, ' ')).join(' | ').slice(0, 200) }`)) }
    console.log('TRACE', JSON.stringify(trace))
    console.log('PLAY meters', JSON.stringify(await app.ev(`return { ...window.__m }`)))
    // the default built-in voice is quiet (~0.004 peak on the master), so the baseline threshold is 0.001
    const p0 = await poll(`const p = Number(document.querySelector('[data-testid="mixer-master-meter"]')?.dataset.peak ?? 0); return p > 0.001 ? p : null`, 60)
    check('baseline: built-in synth plays the clip (master meter > 0.001)', !!p0, p0 ?? await app.ev(PEAK))
    await app.shot(path.join(shotsDir, `daw-e3e-synth-baseline-${size}.png`))
    throw Object.assign(new Error('synth baseline done'), { done: true })
  }

  // 1. scan the folder as Trusted (sandboxed scan of a user folder is offered Trusted after the refusal, as in E3a2)
  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  const found0 = await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Instrument/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 60)
  if (!found0) {
    const offer = await poll(`return document.querySelector('[data-testid="plugin-scan-trusted"]')?.getAttribute('aria-label') ?? null`, 150)
    check('Scan as Trusted offered for the stub instrument', /MirageStubInstrument/.test(offer ?? ''), offer)
    await app.ev(`document.querySelector('[data-testid="plugin-scan-trusted"]').click();return true`)
    await poll(`return [...document.querySelectorAll('[role="dialog"]')].some((x) => /Scan as Trusted\\?/.test(x.textContent))`, 50)
    await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Scan as Trusted').click();return true`)
  }
  const found = found0 ?? await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Instrument/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)
  check('scan lists the stub instrument as Found (type Instrument)', !!found && /Instrument/.test(found), found)
  await closeDialog(); await wait(400)

  // 2. Lead strip chips -> Plugins on Lead -> Instrument
  await openPlugins()
  check('strip chips open "Plugins on Lead"', await poll(`return /Plugins on Lead/.test(document.querySelector('[data-testid="plugin-slots"]')?.getAttribute('aria-label') ?? '')`, 30))
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-instrument"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Instrument/i.test(o.t))
  check('Instrument picker lists the scanned instrument (built-in synth until chosen)', !!pick && /Built-in synth/.test(opts?.[0]?.t ?? ''), opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-instrument"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('instrument slot added and marked Instrument', await poll(`return /Instrument/.test(document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]')?.innerText ?? '')`, 30))

  // 3. play: the host starts; the stub plays the clip (master meter shows level)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const ready = await poll(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100)
  check('instrument slot ready while playing', !!ready, await app.ev(SLOT))
  check('slot shows one buffer of latency', /\d+ smp/.test((await app.ev(SLOT))?.text ?? ''), await app.ev(SLOT))
  const peak = await poll(`const p = Number(document.querySelector('[data-testid="mixer-master-meter"]')?.dataset.peak ?? 0); return p > 0.05 ? p : null`, 60)
  const STATUS = `return JSON.stringify(await window.api.plugins.testInstrumentStatus())`
  check('the stub instrument plays the clip (master meter > 0.05)', !!peak, peak ?? { peak: await app.ev(PEAK), status: await app.ev(STATUS, 15000) })
  await app.shot(path.join(shotsDir, `daw-e3b-instrument-ready-${size}.png`))

  // 3b. FIX-UIREVIEW-DAW-E3b: honest texts + two labelled groups, then the dialog in all 7 themes (M4)
  const dlg = await app.ev(`const d = document.querySelector('[data-testid="plugin-slots"]'); const s = document.querySelector('[data-testid="plugin-slot-instrument"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select');
    return { text: d?.innerText.replace(/\\s+/g, ' ').trim() ?? '', value: sel ? sel.options[sel.selectedIndex]?.textContent : null, inst: !!document.querySelector('[data-testid="plugin-group-instrument"]'), fx: !!document.querySelector('[data-testid="plugin-group-effects"]'),
      state: document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]')?.dataset.state, level: document.querySelector('[data-testid="plugin-slot-level"]')?.dataset.processing }`)
  check('picker value never says "Playing"; "Current:" only while the slot is ready', !!dlg && !/Playing/.test(dlg.text + (dlg.value ?? '')) && (/^(ready|restarted)$/.test(dlg.state ?? '') === /^Current: /.test(dlg.value ?? '')), dlg)
  check('no raw reason code in the dialog text', !!dlg && !/launch-failed|load-failed|bad-region|bad-args|layout-refused/.test(dlg.text), dlg?.text)
  check('two labelled groups (Instrument, Effects) and "Add effect"', !!dlg && dlg.inst && dlg.fx && /Add effect/.test(dlg.text) && !/Insert plugin\.\.\./.test(dlg.text), dlg)
  check('Level slider dimmed exactly when the instrument is not processing', !!dlg && (dlg.level === 'yes') === /^(ready|restarted)$/.test(dlg.state ?? ''), dlg)
  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `daw-e3b-fix-dialog-${t.id}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; await new Promise((x) => setTimeout(x, 300)); return true`)

  // 4. kill the host (test hook) -> crash bypass + Re-enable; the track goes silent
  const killed = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"]'); const id = s?.getAttribute('data-slot-id'); const chain = s?.getAttribute('data-chain'); if (!id || !chain) return { ok: false, why: 'no ids' }; return await window.api.plugins.testKillSlot(chain, id)`, 15000)
  check('test hook killed the instrument host', killed?.ok === true, killed)
  const crashed = await poll(`const s = document.querySelector('[data-testid="plugin-slot"][data-kind="instrument"] [data-testid="plugin-slot-crashed"]'); return s ? s.innerText.replace(/\\s+/g, ' ').trim() : null`, 100)
  check('instrument slot shows "Bypassed after a crash" with Re-enable', !!crashed && /Bypassed after a crash/.test(crashed) && /Re-enable/.test(crashed), crashed)
  const silent = await poll(`const p = Number(document.querySelector('[data-testid="mixer-master-meter"]')?.dataset.peak ?? 1); return p < 0.001 ? 'silent' : null`, 40)
  check('crashed instrument: the track is silent (master meter ~0), app keeps playing', !!silent, await app.ev(PEAK))
  await app.shot(path.join(shotsDir, `daw-e3b-instrument-crash-${size}.png`))
  await closeDialog(); await wait(300)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /notification/i.test((x.getAttribute('aria-label') ?? '') + (x.title ?? ''))); b?.click(); return !!b`)
  const toast = await poll(`const t = document.body.innerText.split('\\n').find((l) => /stopped responding and was bypassed/.test(l)); return t ?? null`, 30)
  check('crash notice names the instrument and the track', !!toast && /Stub ?Instrument/i.test(toast) && /Lead/.test(toast), toast)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`); await wait(300)

  // 5. Re-enable clears the forced bypass
  await openPlugins()
  await poll(`return !!document.querySelector('[data-testid="plugin-slot-reenable"]')`, 30)
  await app.ev(`document.querySelector('[data-testid="plugin-slot-reenable"]').click();return true`)
  const cleared = await poll(`return !document.querySelector('[data-testid="plugin-slot-crashed"]')`, 50)
  check('Re-enable clears the crash bypass', !!cleared, await app.ev(SLOT))
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  if (error?.done) { /* --synth baseline finished */ } else {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e3b-failure.png')).catch(() => {})
  }
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e3b-instrument: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
