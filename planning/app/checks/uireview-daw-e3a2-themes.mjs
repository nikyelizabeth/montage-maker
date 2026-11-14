// check: oneoff owner=uireview-daw-e3a2-themes retire-after=never
// UIREVIEW-DAW-E3a2 (review only, no product change): the track plugin slot UI from 3530a in every theme at 1366x768 and
// 1920x1080: Plugins on <track> dialog with a running slot, the strip chips, bypassed-after-crash + Re-enable, user bypass,
// the "Not running: up to 4" overflow note, Ctrl K "Insert plugin", plus layout measurements. Copy of daw-e3a2-inserts.mjs.
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e3a2-themes.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

// FIX-UIREVIEW-DAW-E3a2: shots are written as fix-daw-e3a2-* (SHOT_PREFIX overrides); the fix checks below assert M1-M4.
const PFX = process.env.SHOT_PREFIX ?? 'fix-daw-e3a2'
const TOGGLES = `return [...document.querySelectorAll('[data-testid="plugin-slot"]')].map((s) => { const b = s.querySelector('[data-testid="plugin-slot-bypass"]'); return { pressed: b?.getAttribute('aria-pressed'), disabled: !!b?.disabled, title: b?.getAttribute('title') || b?.getAttribute('data-tip') || '', w: Math.round(b?.getBoundingClientRect().width ?? 0), lat: !!s.querySelector('.mu-plugslot-lat') } })`
const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 RV')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e3a2-rv')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 30
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' }, { id: 'light', skin: 'light' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true },
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const MEASURE = `const d = document.querySelector('[data-testid="plugin-slots"]'); if (!d) return { dialog: false };
  const dlg = d.closest('[role="dialog"]') ?? d; const r = dlg.getBoundingClientRect();
  const over = [...dlg.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && e.clientWidth > 0).map((e) => String(e.className || e.tagName)).slice(0, 8);
  const clipped = [...dlg.querySelectorAll('button, span, p, label')].filter((e) => getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()).slice(0, 8);
  const btn = [...dlg.querySelectorAll('button')].map((b) => ({ t: (b.textContent.trim() || b.getAttribute('aria-label')).slice(0, 24), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
  const crash = dlg.querySelector('.mu-plugslot-crash'); const cs = crash ? getComputedStyle(crash) : null;
  const name = dlg.querySelector('.mu-plugslot-name'); const ns = name ? getComputedStyle(name) : null;
  return { vw: innerWidth, vh: innerHeight, dlg: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, scrollH: dlg.scrollHeight > dlg.clientHeight + 1, over, clipped, btn,
    crash: cs ? { c: cs.color, bg: cs.backgroundColor, bc: cs.borderColor } : null, name: ns ? { c: ns.color, fs: ns.fontSize, deco: ns.textDecorationLine } : null }`
const CHIPS = `const s = document.querySelectorAll('[data-testid="mixer-strip"]')[0]; return [...(s?.querySelectorAll('[data-testid="mixer-chip"]') ?? [])].map((c) => { const cs = getComputedStyle(c); const r = c.getBoundingClientRect(); return { t: c.textContent, off: c.classList.contains('off'), c: cs.color, deco: cs.textDecorationLine, w: Math.round(r.width), clip: c.scrollWidth > c.clientWidth + 1, title: c.getAttribute('title') } })`

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const closeDlg = `[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`
const openSlots = `document.querySelector('[data-testid="mixer-chips"][data-plugins]').click(); await new Promise((r) => setTimeout(r, 500)); return !!document.querySelector('[data-testid="plugin-slots"]')`

for (const size of ['1366x768', '1920x1080']) {
  const app = await startFresh({ port: 9442, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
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
  const insertStub = async () => {
    const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
    const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
    if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
    await wait(600)
    return !!pick
  }
  const allThemes = async (state, extra) => {
    for (const t of THEMES) {
      await app.ev(look(t))
      await app.shot(path.join(shotsDir, `${PFX}-${state}-${t.id}-${size}.png`))
      check(`${size} ${state} ${t.id} measurements`, true, await app.ev(extra ?? MEASURE))
    }
    await app.ev(look(THEMES[0]))
  }
  try {
    await wait(1500)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
    await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
    check(`${size} mixer strip`, await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))

    // Empty strip + empty dialog (before any scan/insert): what a first-time user sees.
    await app.shot(path.join(shotsDir, `${PFX}-strip-empty-mirage-${size}.png`))
    check(`${size} chips before insert`, true, await app.ev(CHIPS))
    await app.ev(openSlots)
    await app.shot(path.join(shotsDir, `${PFX}-dialog-empty-mirage-${size}.png`))
    check(`${size} empty dialog measurements`, true, await app.ev(MEASURE))
    await app.ev(closeDlg)

    // Trusted scan (sandbox is 3530b).
    check(`${size} Tools > Plugins opens`, (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    await poll(`return !!document.querySelector('[data-testid="plugin-scan-trusted"]')`, 150)
    await app.ev(`document.querySelector('[data-testid="plugin-scan-trusted"]').click();return true`)
    await poll(`return [...document.querySelectorAll('[role="dialog"]')].some((x) => /Scan as Trusted\\?/.test(x.textContent))`, 50)
    await app.ev(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Scan as Trusted').click();return true`)
    check(`${size} stub Found`, await poll(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].some((x) => /Stub ?Gain/i.test(x.innerText) && /\\bFound\\b/.test(x.innerText))`, 150))
    await app.ev(closeDlg)

    // Ctrl K: the Insert plugin command is findable.
    const cmd = await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500));
      const inp = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!inp) return 'no search';
      const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; s.call(inp,'insert plugin'); inp.dispatchEvent(new Event('input',{bubbles:true})); await new Promise((r) => setTimeout(r, 400));
      return [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()).slice(0, 6)`)
    check(`${size} Ctrl K finds Insert plugin`, Array.isArray(cmd) && cmd.some((c) => /insert plugin/i.test(c)), cmd)
    await app.shot(path.join(shotsDir, `${PFX}-ctrlk-mirage-${size}.png`))
    // Run it: it should open the Plugins dialog of the selected/first track.
    await app.ev(`const o = [...document.querySelectorAll('[role="option"]')].find((x) => /insert plugin/i.test(x.textContent)); o?.click(); await new Promise((r) => setTimeout(r, 700)); return !!o`)
    const viaCmd = await app.ev(`const d = document.querySelector('[data-testid="plugin-slots"]'); return d ? d.getAttribute('aria-label') : null`)
    check(`${size} Ctrl K Insert plugin opens the dialog`, !!viaCmd, viaCmd)
    if (!viaCmd) { await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`); await wait(300); await app.ev(openSlots) }

    // Insert + play -> running slot.
    check(`${size} inserted`, await insertStub())
    await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
    check(`${size} slot ready`, await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100))
    await allThemes('ready')
    await app.ev(closeDlg)
    await allThemes('strip-ready', CHIPS)

    // Crash -> forced bypass.
    await app.ev(openSlots)
    const killed = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot"]'); return await window.api.plugins.testKillSlot(s.getAttribute('data-chain'), s.getAttribute('data-slot-id'))`, 15000)
    check(`${size} killed`, killed?.ok === true, killed)
    check(`${size} crashed shown`, await poll(`return !!document.querySelector('[data-testid="plugin-slot-crashed"]')`, 100))
    const tCrash = await app.ev(TOGGLES)
    check(`${size} M1 crashed toggle not active, no latency`, tCrash?.[0]?.pressed === 'false' && tCrash[0].disabled && /crash/.test(tCrash[0].title) && !tCrash[0].lat, tCrash)
    check(`${size} L4 crash line is the shared Notice`, await app.ev(`return !!document.querySelector('[data-testid="plugin-slot-crashed"] .ui-notice.ui-tone-warn')`))
    await allThemes('crashed')
    await app.ev(closeDlg)
    const chipCrash = await app.ev(`const c = document.querySelector('[data-testid="mixer-strip"] [data-testid="mixer-chip"].crashed'); return c ? c.title : null`)
    check(`${size} M4 crashed chip cue + title`, /bypassed after a crash/.test(chipCrash ?? ''), chipCrash)
    await allThemes('strip-crashed', CHIPS)

    // Re-enable, then a user bypass (to compare with the crash look).
    await app.ev(openSlots)
    await app.ev(`document.querySelector('[data-testid="plugin-slot-reenable"]').click();return true`)
    await poll(`return !document.querySelector('[data-testid="plugin-slot-crashed"]')`, 50)
    const tOn = await app.ev(TOGGLES)
    await app.ev(`document.querySelector('[data-testid="plugin-slot-bypass"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    await app.shot(path.join(shotsDir, `${PFX}-userbypass-mirage-${size}.png`))
    check(`${size} user bypass measurements`, true, await app.ev(MEASURE))
    const tOff = await app.ev(TOGGLES)
    check(`${size} L2 toggle same width on/off`, tOn?.[0]?.pressed === 'true' && tOff?.[0]?.pressed === 'false' && !tOff[0].disabled && tOn[0].w === tOff[0].w, { on: tOn?.[0], off: tOff?.[0] })
    await app.ev(`document.querySelector('[data-testid="plugin-slot-bypass"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)

    // Overflow: 5 slots -> the fifth carries the "Not running" note.
    for (let i = 0; i < 4; i++) await insertStub()
    const notes = await poll(`const n = [...document.querySelectorAll('.mu-plugslot-note')].map((x) => x.textContent.trim()); return n.some((x) => /Not running/.test(x)) ? n : null`, 50)
    check(`${size} overflow note`, !!notes, notes)
    await wait(1500)
    await app.ev(`document.querySelector('[data-testid="plugin-slots"]').closest('[role="dialog"]')?.querySelector('[data-testid="plugin-slot"]:last-of-type')?.scrollIntoView(); return true`)
    const tOver = await app.ev(TOGGLES)
    check(`${size} M2 not-running toggle not active`, tOver?.length === 5 && tOver[4].pressed === 'false' && tOver[4].disabled && /Not running/.test(tOver[4].title) && tOver.slice(0, 4).every((t) => t.pressed === 'true'), tOver)
    await allThemes('overflow')
    await app.ev(closeDlg)
    await app.shot(path.join(shotsDir, `${PFX}-strip-overflow-mirage-${size}.png`))
    const chips5 = await app.ev(CHIPS)
    check(`${size} L6 chips with 5 slots name the idle one`, Array.isArray(chips5) && chips5.some((c) => /1 not running/.test(c.title ?? '')), chips5)
    await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
    check(`${size} app responsive`, (await app.ev('return 1 + 1')) === 2)
  } catch (error) {
    check(`${size} harness completed`, false, { error: String(error) })
    await app.shot(path.join(shotsDir, `${PFX}-failure-${size}.png`)).catch(() => {})
  } finally {
    await app.stop()
    await wait(1000)
  }
}
try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
const failed = results.filter((r) => !r.pass)
console.log(`uireview-daw-e3a2: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
