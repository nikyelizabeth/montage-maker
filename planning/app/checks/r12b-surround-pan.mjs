// check: oneoff owner=R12b-surround-engine-ui retire-after=never
// R12b surround panner UI: in a new music project with one audio track, (1) with the Labs flag off neither the master format
// menu nor the track panner exists; (2) with labs.surroundPanner on, Song -> Master format 5.1 shows the panner in the track
// Inspector with the five ear-level 5.1 speakers; (3) two Left-arrow nudges on the pad, each committed on key up, add up to
// 10° left and the readout never flashes back; (4) shots in Mirage, Light and High contrast at 1366x768 and 1440x900.
// R12b-surround-lanes: the flag is turned on through Settings -> Advanced -> Labs; stereo input dots; 11 px speaker labels;
// a Spread move commits on key up and a double-click reset commits (both read back after the section re-mounts).
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-surround-pan.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const SIZES = (process.env.SIZES || '1366x768,1440x900').split(',')
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const setTheme = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-surround-'))
const wav = path.join(scratch, 'tone.wav')
{
  const sr = 48000, frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const W = `const w = (ms) => new Promise((r) => setTimeout(r, ms));`
const waitFor = (sel) => `${W} const d = Date.now() + 8000; while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < d) await w(200); const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)});`
const click = (sel, ms = 600) => `${waitFor(sel)} el.click(); await w(${ms}); return true`
const openSection = (title) => `${W} const b = [...document.querySelectorAll('[data-testid="music-inspector"] button')].filter((x) => x.textContent.includes(${JSON.stringify(title)})).pop(); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); await w(500) } return { found: !!b, expanded: b?.getAttribute('aria-expanded') ?? null, song: !!document.querySelector('[data-testid="inspector-song"]') }`

const out = { sizes: {} }
const fails = []
for (const size of SIZES) {
  const res = {}
  out.sizes[size] = res
  let app = null
  try {
    app = await startFresh({ port: 9396, data: path.join(scratch, `profile-${size}`), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
    await wait(1500)
    const file = await app.makeProject({ name: `r12b-surround-${size}`, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const music = starterMusicSection({ sampleRate: 48000 })
    music.sources = [{ id: 'sur-tone', ref: wav, name: 'tone', duration: 4, channels: 2, sampleRate: 48000 }]
    const clip = (id) => ({ id, media: { kind: 'music', id: 'sur-tone' }, sourceStart: 0, length: 48000 * 4, start: 0, fadeIn: 0, fadeOut: 0, gainDb: 0, anchor: 'absolute' })
    music.tracks = [
      { id: 'sur-audio', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('sur-clip')] },
      { id: 'sur-locked', type: 'audio', name: 'Locked 2', gainDb: 0, pan: 0, mute: false, solo: false, locked: true, clips: [clip('sur-clip2')] }
    ]
    const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    await app.ev(`window.__alerts = []; window.alert = (m) => { window.__alerts.push(String(m)) }; return true`)
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
    await wait(1500)
    await app.ev(click('[data-testid="lower-tab-clip"]', 700))
    res.songOpen = await app.ev(openSection('Song'))
    res.flagOff = await app.ev(`return { kind: document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null, song: !!document.querySelector('[data-testid="inspector-song"]'), track: !!document.querySelector('[data-testid="inspector-track"]'), heads: [...document.querySelectorAll('[data-testid="music-inspector"] button')].map((b) => b.textContent.trim().slice(0, 30)).slice(0, 12), format: !!document.querySelector('[data-testid="insp-master-format"]'), panner: !!document.querySelector('[data-testid="insp-surround"]') }`)
    if (res.flagOff.format || res.flagOff.panner) fails.push(`${size}: surround UI visible with the Labs flag off`)
    // Labs flag on through Settings -> Advanced -> Labs (R12b-surround-lanes cp3): Edit menu -> Preferences, tick the row, close.
    res.labs = await app.ev(`${W}
      const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }
      let b = [...document.querySelectorAll('.menu-bar button, [role="menubar"] button, .menubar-btn')].find((x) => x.textContent.replace('&', '').trim() === 'Edit')
      if (!b) return { ok: false, why: 'no Edit menu' }
      press(b); b.click(); await w(400)
      const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => /^(Preferences|Settings)/.test((e.textContent || '').trim()))
      if (!it) return { ok: false, why: 'no Preferences item' }
      it.click(); await w(1200)
      const nav = [...document.querySelectorAll('.settings-nav-item')].find((e) => e.textContent.trim() === 'Advanced')
      if (nav) { nav.click(); await w(600) }
      const row = document.querySelector('[data-testid="labs-flag-labs.surroundPanner"]')
      if (!row) return { ok: false, why: 'no Labs row', nav: !!nav }
      row.scrollIntoView({ block: 'center' }); await w(300)
      const label = row.textContent.trim().slice(0, 60)
      const box = row.querySelector('input[type="checkbox"], [role="switch"], [role="checkbox"]')
      box.click(); await w(500)
      const stored = JSON.parse(localStorage.getItem('montage.labs.flags') || '{}')['labs.surroundPanner'] === true
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await w(300)
      const d = [...document.querySelectorAll('[role="dialog"]')].find((x) => x.getBoundingClientRect().width > 0)
      d?.querySelector('button[aria-label="Close"], .ui-dialog-close')?.click(); await w(500)
      return { ok: stored, label, closed: ![...document.querySelectorAll('[role="dialog"]')].some((x) => x.getBoundingClientRect().width > 0) }`)
    if (!res.labs?.ok) fails.push(`${size}: Settings -> Labs did not turn the surround panner on (${JSON.stringify(res.labs)})`)
    res.songAgain = await app.ev(openSection('Song'))
    res.formatMenu = await app.ev(`${waitFor('[data-testid="insp-master-format"]')}
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
      set.call(el, '5.1'); el.dispatchEvent(new Event('change', { bubbles: true })); await w(800)
      return { value: document.querySelector('[data-testid="insp-master-format"]').value, options: [...el.options].map((o) => o.textContent) }`)
    if (res.formatMenu.value !== '5.1') fails.push(`${size}: master format did not change to 5.1`)
    await app.ev(click('[data-testid="arr-track-select"]', 700))
    await app.ev(openSection('Audio 1'))
    res.panner = await app.ev(`${waitFor('[data-testid="insp-surround-pad"]')}
      el.scrollIntoView({ block: 'center' }); await w(400)
      const speakers = [...document.querySelectorAll('[data-testid^="insp-surround-speaker-"]')].map((s) => s.dataset.testid.replace('insp-surround-speaker-', ''))
      const before = document.querySelector('[data-testid="insp-surround-readout"]').textContent
      el.focus()
      const readout = () => document.querySelector('[data-testid="insp-surround-readout"]').textContent
      const seen = []
      // two fast nudges, each committed on key up: they add up, and the readout never flashes back to the old position
      for (const t of ['keydown', 'keyup', 'keydown', 'keyup']) { el.dispatchEvent(new KeyboardEvent(t, { key: 'ArrowLeft', bubbles: true, cancelable: true })); await w(0); seen.push(readout()) }
      for (let i = 0; i < 8; i++) { await w(100); seen.push(readout()) }
      const after = readout()
      const r = el.getBoundingClientRect()
      const label = el.querySelector('[data-testid="insp-surround-speaker-L"] text')
      return {
        speakers, before, after, seen: [...new Set(seen)], focused: document.activeElement === el, inside: r.top >= 0 && r.bottom <= innerHeight && r.width > 0,
        sliders: [...document.querySelectorAll('[data-testid="insp-surround"] .ui-slider .ui-label')].map((l) => l.textContent),
        inputs: ['l', 'r'].map((k) => !!el.querySelector('[data-testid="insp-surround-input-' + k + '"]')),
        labelPx: label ? parseFloat(getComputedStyle(label).fontSize) : null
      }`)
    if (res.panner.speakers.join(',') !== 'Rs,R,C,L,Ls') fails.push(`${size}: 5.1 speakers ${res.panner.speakers}`)
    if (!/10° left/.test(res.panner.after)) fails.push(`${size}: two keyboard nudges did not add up to 10° left (${res.panner.after})`)
    if (res.panner.seen.some((s) => /front/.test(s) && res.panner.seen.indexOf(s) > 0)) fails.push(`${size}: readout flashed back to the old position ${JSON.stringify(res.panner.seen)}`)
    if (!res.panner.inputs.every(Boolean)) fails.push(`${size}: stereo input dots missing`)
    if (!(res.panner.labelPx >= 11)) fails.push(`${size}: speaker labels ${res.panner.labelPx}px`)
    // FIX-UIREVIEW finding 1: arrows / Home on the focused pad move the pad, never the music playhead (transport ruler);
    // finding 2: Up does nothing on 5.1 (no height speakers).
    res.keys = await app.ev(`${waitFor('[data-testid="insp-surround-pad"]')}
      el.focus(); const ro = () => document.querySelector('[data-testid="insp-surround-readout"]').textContent
      const ph = () => document.querySelector('[data-testid="transport-ruler"]')?.getAttribute('aria-valuenow') ?? null
      const k = async (key) => { el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); el.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true })); await w(400); return [ro(), el.getAttribute('aria-valuetext'), ph()] }
      const ph0 = ph()
      const steps = { left1: await k('ArrowLeft'), left2: await k('ArrowLeft'), right: await k('ArrowRight'), up: await k('ArrowUp'), home: await k('Home') }
      return { ph0, steps, playheads: [ph0, ...Object.values(steps).map((s) => s[2])] }`)
    if (res.keys.ph0 === null) fails.push(`${size}: no transport ruler to read the playhead from`)
    if (new Set(res.keys.playheads).size !== 1) fails.push(`${size}: pad keys moved the playhead ${JSON.stringify(res.keys.playheads)}`)
    // the two nudges above left the pad at 10° left
    if (!/20° left/.test(res.keys.steps.left2[0]) || !/15° left/.test(res.keys.steps.right[0]) || !/front/.test(res.keys.steps.home[0])) fails.push(`${size}: pad did not follow the keys ${JSON.stringify(res.keys.steps)}`)
    if (!/elevation 0°/.test(res.keys.steps.up[1])) fails.push(`${size}: ArrowUp changed elevation on 5.1 (${res.keys.steps.up[1]})`)
    // findings 4/5: the whole pad is visible inside the Inspector's scroll area once scrolled to it
    const padFit = `${W} const el = document.querySelector('[data-testid="insp-surround-pad"]'); el.scrollIntoView({ block: 'nearest' }); await w(400)
      // the visible box = the intersection of every clipping ancestor (overflow other than visible)
      const s = { top: 0, bottom: innerHeight, left: 0, right: innerWidth }; const clips = []
      for (let p = el.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.overflowY !== 'visible' || cs.overflowX !== 'visible') { const b = p.getBoundingClientRect(); s.top = Math.max(s.top, b.top); s.bottom = Math.min(s.bottom, b.bottom); s.left = Math.max(s.left, b.left); s.right = Math.min(s.right, b.right); clips.push({ cls: String(p.className).slice(0, 40), tid: p.dataset.testid ?? null, ox: cs.overflowX, oy: cs.overflowY, cw: p.clientWidth, sw: p.scrollWidth, ch: p.clientHeight }) } }
      const r = el.getBoundingClientRect()
      const ro = document.querySelector('[data-testid="insp-surround-readout"]').getBoundingClientRect()
      const wide = [...document.querySelectorAll('[data-testid="music-inspector"] *')].filter((x) => x.getBoundingClientRect().right > s.right + 1).slice(0, 6).map((x) => (x.dataset.testid || x.tagName + '.' + String(x.className).slice(0, 30)) + ':' + Math.round(x.getBoundingClientRect().width))
      const chain = []; for (let p = document.querySelector('[data-testid="insp-surround"]'); p && chain.length < 8; p = p.parentElement) { chain.push(String(p.className || p.tagName).slice(0, 30) + ':' + p.clientWidth + '/' + p.scrollWidth + ':' + getComputedStyle(p).display); if (/inspector-body/.test(String(p.className))) break }
      return { chain, pad: Math.round(r.width), visible: [Math.round(s.top), Math.round(s.bottom), Math.round(s.left), Math.round(s.right)], whole: r.top >= s.top - 1 && r.bottom <= s.bottom + 1, readoutInside: ro.right <= s.right + 1, hScroll: clips.some((c) => c.cls.startsWith('inspector-body') && c.sw > c.cw + 1), clips, wide }`
    // hScroll is the Inspector column only: at 200 % on 1366x768 the whole Music studio (music-main / music-workspace) scrolls
    // sideways, an app-wide layout issue outside this control (UIREVIEW observation).
    res.fit100 = await app.ev(padFit)
    if (!res.fit100.whole) fails.push(`${size}: pad not wholly visible at 100 % ${JSON.stringify(res.fit100)}`)
    // Spread: a slider move commits on key up; a double-click reset commits too (checked after the section is re-opened)
    const spreadText = `[...document.querySelectorAll('[data-testid="insp-surround"] .ui-slider')].find((s) => s.querySelector('.ui-label').textContent === 'Spread')`
    // collapsing the section unmounts the panner (checked), so the value shown after re-opening is the stored one, not a draft
    const reopen = `${W} const h = [...document.querySelectorAll('[data-testid="music-inspector"] button')].filter((x) => x.textContent.includes('Audio 1')).pop(); h.click(); await w(400); if (document.querySelector('[data-testid="insp-surround"]')) return 'not unmounted'; h.click(); await w(600)`
    res.spread = await app.ev(`${W}
      let s = ${spreadText}
      const input = s.querySelector('input')
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(input, '40'); input.dispatchEvent(new Event('input', { bubbles: true })); await w(100)
      input.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })); await w(600)
      return { moved: ${spreadText}.querySelector('.ui-slider-readout').textContent }`)
    res.spreadKept = await app.ev(`${reopen}; const s = ${spreadText}; return s ? s.querySelector('.ui-slider-readout').textContent : null`)
    res.spreadReset = await app.ev(`${W}
      const input = ${spreadText}.querySelector('input')
      input.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await w(600)
      return true`)
    res.spreadAfterReset = await app.ev(`${reopen}; const s = ${spreadText}; return s ? s.querySelector('.ui-slider-readout').textContent : null`)
    if (res.spreadKept !== '40 %') fails.push(`${size}: spread move not committed (${res.spreadKept})`)
    if (res.spreadAfterReset !== '0 %') fails.push(`${size}: double-click reset not committed (${res.spreadAfterReset})`)
    // put the spread back to a visible value for the shots
    await app.ev(`${W} const input = ${spreadText}.querySelector('input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, '15'); input.dispatchEvent(new Event('input', { bubbles: true })); await w(100); input.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })); await w(500); return true`)
    // a visible position for the shots (30° left; at front the source dot covers the C label)
    await app.ev(`${waitFor('[data-testid="insp-surround-pad"]')} el.focus(); for (let i = 0; i < 6; i++) { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await w(20) } el.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await w(600); return true`)
    for (const th of THEMES) {
      await app.ev(setTheme(th))
      await app.ev(`${W} document.querySelector('[data-testid="insp-surround-pad"]')?.scrollIntoView({ block: 'nearest' }); await w(300); return true`)
      await app.shot(path.join(shotsDir, `r12b-surround-${size}-${th.id}.png`))
    }
    // 200 % root zoom (the app's uiScale) at 1366x768: no horizontal overflow, the readout wraps inside the Inspector
    if (size === '1366x768') {
      res.zoom200 = {}
      for (const th of THEMES) {
        await app.ev(setTheme(th))
        await app.ev(`document.documentElement.style.zoom = '2'; await new Promise((x) => setTimeout(x, 600)); return true`)
        res.zoom200[th.id] = await app.ev(padFit)
        await app.shot(path.join(shotsDir, `r12b-surround-${size}-${th.id}-200.png`))
        await app.ev(`document.documentElement.style.zoom = ''; await new Promise((x) => setTimeout(x, 600)); return true`)
        const z = res.zoom200[th.id]
        if (!z.readoutInside || z.hScroll) fails.push(`${size} ${th.id} 200 %: overflow ${JSON.stringify(z)}`)
      }
      await app.ev(setTheme(THEMES[0]))
    }
    // finding 3: a locked track's panner is disabled: aria-disabled, sliders disabled, no draft and no alert on input
    await app.ev(`${W} const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')][1]; b?.click(); await w(700); return !!b`)
    await app.ev(openSection('Locked 2'))
    res.locked = await app.ev(`${waitFor('[data-testid="insp-surround-pad"]')} window.__alerts = []
      el.scrollIntoView({ block: 'nearest' }); el.focus(); const ro = () => document.querySelector('[data-testid="insp-surround-readout"]').textContent
      const before = ro(); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await w(200); const during = ro()
      el.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await w(700)
      return { ariaDisabled: el.getAttribute('aria-disabled'), title: document.querySelector('[data-testid="insp-surround"]').title, before, during, after: ro(), alerts: window.__alerts.slice(),
        sliderDisabled: [...document.querySelectorAll('[data-testid="insp-surround"] input')].map((i) => i.disabled) }`)
    const L = res.locked
    if (L.ariaDisabled !== 'true' || L.alerts.length || L.during !== L.before || L.after !== L.before || !L.sliderDisabled.length || !L.sliderDisabled.every(Boolean)) fails.push(`${size}: locked track panner not disabled ${JSON.stringify(L)}`)
    if (size === '1366x768') await app.shot(path.join(shotsDir, `r12b-surround-${size}-locked-mirage.png`))
  } catch (e) {
    res.error = String(e)
    fails.push(`${size}: ${e}`)
  }
  if (app) await app.stop()
}
out.fails = fails
console.log(JSON.stringify(out, null, 1))
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS')
