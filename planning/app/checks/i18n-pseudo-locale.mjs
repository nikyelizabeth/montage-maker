// check: oneoff owner=i18n-pseudo-locale retire-after=never
// PQ-3b: New Music Project dialog in the pseudo-locale (MM_LOCALE=en-XA): every string is accented, padded and bracketed,
// and nothing clips or overlaps at 1280x800 (150 %) and 3840x2160 (100 %); the English run keeps the original text.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/i18n-pseudo-locale.mjs (needs `npm run build`).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
// Every dialog child must sit inside the dialog, no two label/control rows overlap, and no text node is cut off (scroll > client).
const geometry = `
const sheet = document.querySelector('[data-testid="new-music-sheet"]'); if (!sheet) return 'no-sheet'
const dlg = sheet.closest('[role="dialog"]') || sheet.parentElement
const d = dlg.getBoundingClientRect(); const bad = []
const rows = [...sheet.querySelectorAll('label.field, p')].map((e) => e.getBoundingClientRect())
for (const e of dlg.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width > 0 && (r.right > d.right + 1 || r.left < d.left - 1)) bad.push('out:' + (e.className || e.tagName)) }
for (let i = 1; i < rows.length; i++) if (rows[i].top < rows[i - 1].bottom - 1) bad.push('overlap:' + i)
for (const e of dlg.querySelectorAll('span, p, button, h1, h2, h3, label')) if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') bad.push('cut:' + e.textContent.slice(0, 20))
const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight
const inside = d.left >= 0 && d.top >= 0 && d.right <= vw && d.bottom <= vh
return { bad: bad.slice(0, 6), inside, text: dlg.innerText.replace(/\\s+/g, ' ').slice(0, 400) }`

async function run(locale, size, zoom) {
  const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size }
  if (locale) env.MM_LOCALE = locale
  const app = await startFresh({ port: 9397, env })
  try {
    await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
    if (zoom !== 1) await app.ev(`document.documentElement.style.zoom = '${zoom}'; return true`)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
    await wait(800)
    const g = await app.ev(geometry)
    const tag = `${locale || 'en'}-${size}-${Math.round(zoom * 100)}`
    await app.shot(path.join(shotsDir, `i18n-new-music-${tag}.png`))
    return { tag, g }
  } finally { await app.stop() }
}

try {
  const en = await run('', '1280x800', 1)
  check('English run keeps the original text', typeof en.g === 'object' && en.g.text.includes('New Music Project') && en.g.text.includes('Sample rate') && !en.g.text.includes('['), en.g.text)
  for (const [size, zoom] of [['1280x800', 1.5], ['3840x2160', 1]]) {
    const { tag, g } = await run('en-XA', size, zoom)
    const ok = typeof g === 'object'
    check(`pseudo text shown (${tag})`, ok && g.text.includes('[') && g.text.includes('Nëw') === false && /[àéìöüçñšž]/.test(g.text), ok ? g.text : g)
    check(`no clipping or overlap (${tag})`, ok && g.inside && g.bad.length === 0, ok ? { inside: g.inside, bad: g.bad } : g)
  }
} catch (error) { check('check completed', false, String(error)) }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
