// check: oneoff owner=R12b-targets-ui-b retire-after=1.6.13
// Mixer master section: "Normalize loudness" on -> platform preset picker is offered; changing it
// stores the LUFS value; the status block appears. Screenshots for the loudness-targets help page.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-targets-ui-b.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500))
}

const toMusicMix = `const b = document.querySelector('[data-studio="music"]'); if (b) { b.click() } else {
  const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music Video)\\s*▾?$/.test(x.textContent.trim()));
  if (t) { t.click(); await new Promise((r) => setTimeout(r, 300));
    [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click() }
}
await new Promise((r) => setTimeout(r, 1600));
document.querySelector('[data-testid="music-view-mix"]')?.click();
await new Promise((r) => setTimeout(r, 900));
return !!document.querySelector('[data-testid="mixer"]:not(.docked)')`

const turnOn = `const cb = [...document.querySelectorAll('label.check')].find((l) => /Normalize loudness/.test(l.textContent))?.querySelector('input[type=checkbox]');
if (!cb) return { ok: false, reason: 'no checkbox' };
if (!cb.checked) cb.click();
await new Promise((r) => setTimeout(r, 500));
const sel = document.querySelector('select[aria-label="Loudness target"]');
return { ok: !!sel, options: sel ? [...sel.options].map((o) => o.textContent.trim()) : [], value: sel?.value }`

const app = await startFresh({
  port: 9428,
  env: {
    MM_FLAG_MUSIC_STUDIO: '1',
    MM_TEST_WINDOW_SIZE: '1366x768',
    MM_TEST_WINDOW_MODE: process.env.MM_TEST_WINDOW_MODE || 'desktop'
  }
})

try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-video"]')?.click(); return true`)
  await wait(2500)
  const opened = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /mixer/i.test((x.getAttribute('aria-label') || '') + ' ' + (x.title || '') + ' ' + x.textContent) && !/close/i.test(x.getAttribute('aria-label') || ''));
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    return { clicked: b ? (b.getAttribute('aria-label') || b.title || b.textContent).slice(0, 60) : null, mixer: !!document.querySelector('[data-testid="mixer-help-levels"]') }`)
  check('Video mixer open', opened?.mixer, opened)

  const on = await app.ev(turnOn)
  check('Normalize on: preset picker offered', on?.ok && on.options.length >= 3, on)
  const unique = on?.options && new Set(on.options).size === on.options.length
  check('one entry per preset label', unique, on?.options)
  await app.shot(path.join(shotsDir, 'r12b-targets-ui-b-picker.png'))

  const picked = await app.ev(`const sel = document.querySelector('select[aria-label="Loudness target"]');
    const other = [...sel.options].find((o) => o.value !== sel.value);
    if (!other) return { ok: false };
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(sel, other.value); sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    const now = document.querySelector('select[aria-label="Loudness target"]');
    return { ok: now?.value === other.value, value: now?.value, wanted: other.value, status: !!document.querySelector('.normalize-status'), readout: document.querySelector('[data-testid="loudness-readout"]')?.textContent ?? null }`)
  check('changing the target stores the new LUFS value', picked?.ok, picked)
  check('status block present', picked?.status, picked)
  await app.shot(path.join(shotsDir, 'r12b-targets-ui-b-changed.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'r12b-targets-ui-b-failure.png')).catch(() => {})
} finally {
  await app.stop()
}

const passed = results.filter((r) => r.pass).length
console.log(`${passed}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
