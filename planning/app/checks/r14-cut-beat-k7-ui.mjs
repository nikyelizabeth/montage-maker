// check: oneoff owner=R14-cut-beat-K7-ui retire-after=never
// R14-cut-beat-K7-ui cp1: "Cut to beat" in the Music Video assists bar. Isolated data (startFresh), musicStudio flag on.
// Project: one 12 s scene, one lane of 4 photo clips with cuts at 2.7, 6.2, 9.1 s, a 120 BPM song (beat = 0.5 s).
// 1. Music Video, Advanced: the "Cut to beat" button is in the assists bar; its dialog lists Snap to / How far / At most / Scenes.
// 2. Ctrl K lists "Cut to beat…".
// 3. Apply (every beat): every cut is within one frame of a beat, clip count and lane length unchanged.
// 4. One Ctrl+Z restores the original cuts exactly.
// FIX-R14-cut-beat-K7-ui-review (run at 100 % and 150 %):
// 5. Every bar button's label fits (scrollWidth <= clientWidth) before and after Apply, with a gap between neighbours.
// 6. After Apply the note is one line, and the bar slot does not overflow (scrollWidth <= clientWidth).
// Shots: Mirage 1366x768 with the dialog open (+ review dialog in 7 themes at 100 %), the bar after Apply at 100 % and 150 %.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-cut-beat-k7-ui.mjs (after npm run build)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 1400)) }
const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-cutbeat-'))
const wav = path.join(dir, 'song.wav')
{
  const sr = 48000
  const frames = sr * 12
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const t = i / sr
    const v = Math.round(Math.sin(2 * Math.PI * 110 * t) * (t % 0.5 < 0.08 ? 0.9 : 0.2) * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

async function run(dpr, port) {
  const tag = dpr === 1 ? '' : `-${Math.round(dpr * 100)}`
  const app = await startFresh({ port, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
  const poll = async (body, timeout = 15000) => { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
  const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  const lane = () => app.ev(`const a = window.__mmPreview.project.arrangement; const p = a.scenes[0].panels[0]; return { cuts: p.clips.slice(0, -1).map((c) => +(a.scenes[0].start - p.offset + c.start + c.duration).toFixed(4)), n: p.clips.length, end: +(p.clips.reduce((m, c) => Math.max(m, c.start + c.duration), 0)).toFixed(4) }`)
  const undo = () => app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
  const barGeom = () => app.ev(`const bar = document.querySelector('[data-testid="mv-assist-bar"]'); if (!bar) return null; const slot = bar.parentElement; const sr = slot.getBoundingClientRect(); const kids = [...bar.children].map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent || '').trim().slice(0, 40), btn: e.matches('button, .ui-btn') || !!e.querySelector(':scope > button'), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), sw: e.scrollWidth, cw: e.clientWidth, sh: e.scrollHeight, ch: e.clientHeight, id: e.getAttribute('data-testid') } }); const btns = [...bar.querySelectorAll('button')].map((b) => ({ t: (b.textContent || '').trim(), sw: b.scrollWidth, cw: b.clientWidth })); const sib = [...slot.children].map((e) => ({ cls: String(e.className).slice(0, 30), w: Math.round(e.getBoundingClientRect().width), sw: e.scrollWidth, cw: e.clientWidth })); return { slot: { l: Math.round(sr.left), r: Math.round(sr.right), sw: slot.scrollWidth, cw: slot.clientWidth }, sib, bar:{ sw: bar.scrollWidth, cw: bar.clientWidth }, kids, btns }`)
  const buttonsFit = (g) => !!g && g.btns.length > 0 && g.btns.every((b) => b.sw <= b.cw)
  // A visible gap: each laid-out child starts at or after the previous one's right edge (zero-width children ignored).
  // The result note floats above the bar (out of the row), so it is left out of the row checks.
  const row = (g) => g.kids.filter((x) => x.w > 0 && x.id !== 'mv-assist-note')
  const gaps = (g) => { const k = row(g); return k.every((x, i) => i === 0 || x.l >= k[i - 1].r) }
  const cutGap = (g) => { const k = row(g); const i = k.findIndex((x) => x.t === 'Cut to beat'); return i > 0 && i < k.length - 1 && k[i].l - k[i - 1].r >= 2 && k[i + 1].l - k[i].r >= 2 }
  const s = dpr === 1 ? '' : ` @${dpr * 100}%`
  try {
    await wait(1500)
    const made = await app.makeProject({ name: 'CutBeat', resolution: '1280x720', fps: 30, sceneLength: 12, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const project = JSON.parse(readFileSync(made, 'utf8'))
    const p0 = project.arrangement.scenes[0].panels[0]
    const c0 = p0.clips[0]
    const cuts = [2.7, 6.2, 9.1]
    const edges = [0, ...cuts, 12]
    p0.clips = edges.slice(0, -1).map((st, i) => ({ ...c0, id: `k7c${i}`, start: st, duration: +(edges[i + 1] - st).toFixed(4) }))
    const sr = 48000
    project.music = {
      version: 1, sampleRate: sr, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: 0 }, markers: [],
      sources: [{ id: 'src1', ref: wav, name: 'song.wav', duration: 12, channels: 2, sampleRate: sr }],
      tracks: [{ id: 'trk1', type: 'audio', name: 'Song', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'mc1', media: { kind: 'music', id: 'src1' }, sourceStart: 0, length: 12 * sr, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }]
    }
    const file = path.join(dir, `cutbeat${tag}.montage.json`)
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(2000)
    await studio('combined', '3')
    await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
    await app.ev(`const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') === 'true') t.click(); return true`)
    const bar = await poll(`return document.querySelector('[data-testid="mv-cut-to-beat"]') ? true : null`, 20000)
    check(`1a. Cut to beat button is in the Music Video assists bar${s}`, bar === true)
    const before = await lane()
    check(`0. start state: 4 clips, cuts off the beat grid${s}`, before.n === 4 && before.cuts.length === 3 && before.cuts.every((c) => Math.abs(c / 0.5 - Math.round(c / 0.5)) > 0.1), before)
    const g0 = await barGeom()
    check(`5a. every bar button label fits, visible gap around Cut to beat (before Apply)${s}`, buttonsFit(g0) && gaps(g0) && cutGap(g0) && g0.slot.sw <= g0.slot.cw, g0)

    await app.ev(`document.querySelector('[data-testid="mv-cut-to-beat"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    const panel = await app.ev(`const p = document.querySelector('[data-testid="mv-cut-to-beat-panel"]'); return p ? [...p.querySelectorAll('label')].map((l) => l.textContent.trim()) : null`)
    check(`1b. dialog lists Snap to / How far / At most / Scenes and the action${s}`, Array.isArray(panel) && ['Snap to', 'How far', 'At most', 'Scenes'].every((l) => panel.includes(l)), panel)
    const shot = path.join(shotsDir, `r14-cut-beat-k7-ui-popover-mirage${tag}-${size}.png`)
    await app.shot(shot)
    check(`shot popover${s}`, existsSync(shot), shot)

    if (dpr === 1) {
      const THEMES = [
        { name: 'mirage', skin: 'mirage' }, { name: 'studio', skin: 'studio' }, { name: 'hardware', skin: 'hardware' }, { name: 'light', skin: 'light' },
        { name: 'gray', skin: 'gray' }, { name: 'pink', skin: 'pink' }, { name: 'hc', skin: 'mirage', contrast: true }
      ]
      const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
      await app.ev(`document.querySelector('[data-testid="mv-cutbeat-cancel"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
      for (const t of THEMES) {
        await setTheme(t)
        await app.ev(`document.querySelector('[data-testid="mv-cut-to-beat"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
        await app.shot(path.join(shotsDir, `r14-cut-beat-k7-ui-review-dialog-${t.name}-${size}.png`))
        await app.ev(`document.querySelector('[data-testid="mv-cutbeat-cancel"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
      }
      await setTheme(THEMES[0])
      await app.ev(`document.querySelector('[data-testid="mv-cut-to-beat"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    }

    await app.ev(`document.querySelector('[data-testid="mv-cutbeat-apply"]').click(); await new Promise((r) => setTimeout(r, 900)); return true`)
    const after = await lane()
    const noteEl = await app.ev(`const n = document.querySelector('[data-testid="mv-assist-note"]'); if (!n) return null; const r = n.getBoundingClientRect(); const b = document.querySelector('[data-testid="mv-assist-bar"]').getBoundingClientRect(); return { text: n.textContent, title: n.title, sh: n.scrollHeight, ch: n.clientHeight, sw: n.scrollWidth, cw: n.clientWidth, l: Math.round(r.left), r: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), barTop: Math.round(b.top), inWindow: r.left >= 0 && r.right <= innerWidth && r.top >= 0 }`)
    const g1 = await barGeom()
    await app.shot(path.join(shotsDir, `r14-cut-beat-k7-ui-review-note-mirage${tag}-${size}.png`))
    const frame = 1 / 30
    const onBeat = after.cuts.every((c) => Math.abs(c - Math.round(c / 0.5) * 0.5) <= frame + 1e-6)
    check(`3. every cut lands within one frame of a beat; clip count and lane length unchanged${s}`, onBeat && after.n === before.n && after.end === before.end, { before, after })
    check(`6. note is one short readable line (whole text shown, also in title) above the bar, bar slot does not overflow${s}`, !!noteEl && noteEl.text === 'Moved 3 cuts onto the beat' && noteEl.title === noteEl.text && noteEl.sh <= noteEl.ch + 1 && noteEl.sw <= noteEl.cw && noteEl.bottom <= noteEl.barTop && noteEl.inWindow && g1.slot.sw <= g1.slot.cw, { noteEl, slot: g1?.slot })
    check(`6b. the bar row is the same before and after Apply (note does not move buttons)${s}`, JSON.stringify(g0.kids.map((k) => [k.id, k.l, k.w])) === JSON.stringify(g1.kids.filter((k) => k.id !== 'mv-assist-note').map((k) => [k.id, k.l, k.w])), { before: g0.kids.map((k) => [k.id, k.l, k.w]), after: g1.kids.map((k) => [k.id, k.l, k.w]) })
    check(`5b. every bar button label fits, visible gap around Cut to beat (after Apply)${s}`, buttonsFit(g1) && gaps(g1) && cutGap(g1), g1)
    if (dpr === 1) {
      await wait(8500)
      const gone = await app.ev(`return !document.querySelector('[data-testid="mv-assist-note"]')`)
      check('6c. the note clears itself after 8 s', gone === true, gone)
    }
    await undo()
    const back = await lane()
    check(`4. one Ctrl+Z restores the original cuts${s}`, JSON.stringify(back) === JSON.stringify(before), { back, before })

    if (dpr !== 1) return
    const listed = await app.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      document.body.focus();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
      await wait(700);
      const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]');
      if (!dlg) return null;
      const inp = dlg.querySelector('input');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Cut to beat');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(500);
      return [...dlg.querySelectorAll('[role="option"]')].map((o) => (o.textContent || '').trim());
    `)
    check('2. Ctrl K lists Cut to beat…', Array.isArray(listed) && listed.some((t) => t.includes('Cut to beat…')), listed)
    await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  } catch (e) {
    check(`harness threw${s}`, false, String(e?.stack || e))
  } finally {
    await app.close?.().catch?.(() => {})
  }
}

await run(1, 9586)
await run(1.5, 9587)
const failed = results.filter((r) => !r.pass)
console.log(JSON.stringify({ pass: failed.length === 0, results }, null, 2))
process.exit(failed.length ? 1 : 0)
