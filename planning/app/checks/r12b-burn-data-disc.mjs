// check: oneoff owner=r12b-burn-data-disc-b retire-after=1.6.13
// R12b-burn-data-disc-b: File > Export > Burn to disc... in the Video studio (no music flag). Adds one file
// (MM_TEST_DISC_FILES) and one folder with a subfolder (MM_TEST_DISC_FOLDER), sets the disc label, then Save ISO...
// (MM_TEST_DISC_ISO) writes a real IMAPI2 image. The ISO is read back here: ISO 9660 primary volume descriptor "CD001"
// with the label, a Joliet supplementary descriptor, a UDF "NSR0" descriptor, and both files' bytes inside the image.
// Saving again to the same path is refused (an existing file is never replaced). The writer list is the real IMAPI2
// query (this machine has no optical drive -> "No disc writer found", Burn disabled).
// Shots: empty (Mirage) and ready + ISO saved (Mirage/Light/HC) at 1366x768.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-burn-data-disc.mjs   (after `npm run build`)
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { writeFileSync, mkdtempSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-dd-'))
const src = path.join(scratch, 'src')
const folder = path.join(src, 'Show Clips')
mkdirSync(path.join(folder, 'Day 2'), { recursive: true })
const single = path.join(src, 'notes.txt')
const MARK_A = 'MM-DATA-DISC-NOTES-' + 'A'.repeat(40)
const MARK_B = 'MM-DATA-DISC-DAY2-' + 'B'.repeat(40)
writeFileSync(single, MARK_A)
writeFileSync(path.join(folder, 'Day 2', 'take.bin'), Buffer.concat([Buffer.from(MARK_B), Buffer.alloc(300_000, 7)]))
writeFileSync(path.join(folder, 'cover.bin'), Buffer.alloc(5000, 3))
const iso = path.join(scratch, 'Mirage Show.iso')
const file = path.join(scratch, 'dd.montage.json')
const out = { shots: [] }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const SIZE = '1366x768'
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const dlg = `document.querySelector('[data-testid="dd-items"]').closest('[role="dialog"]')`
const state = `const d = ${dlg}; return { items: [...d.querySelectorAll('[data-testid="dd-item"]')].map((l) => l.textContent), size: d.querySelector('[data-testid="dd-size"]')?.textContent ?? null, issues: [...d.querySelectorAll('[data-testid="dd-issues"] li')].map((l) => l.textContent), save: !d.querySelector('[data-testid="dd-save-iso"]').disabled, burn: !d.querySelector('[data-testid="dd-burn"]').disabled, iso: d.querySelector('[data-testid="dd-iso-result"]')?.textContent ?? null, drive: [...d.querySelectorAll('[data-testid="dd-drive"] option')].map((o) => o.textContent), label: d.querySelector('[data-testid="dd-label"] input, input[data-testid="dd-label"]')?.value ?? d.querySelector('input')?.value, fits: d.getBoundingClientRect().bottom <= innerHeight + 1 && [...d.querySelectorAll('[data-testid="dd-item"] button')].every((b) => b.getBoundingClientRect().right <= d.getBoundingClientRect().right - 8) && [...d.querySelectorAll('*')].every((e) => !(e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX))) }`
const click = (id, ms = 800) => `document.querySelector('[data-testid="${id}"]').click(); await new Promise((r) => setTimeout(r, ${ms})); return true`

const app = await startFresh({ port: 9437, env: { MM_TEST_SAVEAS_PATH: file, MM_TEST_DISC_FILES: single, MM_TEST_DISC_FOLDER: folder, MM_TEST_DISC_ISO: iso, MM_TEST_WINDOW_SIZE: SIZE, MM_TEST_WINDOW_MODE: 'desktop' } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'dd', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(made)
  await wait(1500)
  // Open through the menu: File > Export > Burn to disc...
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.menuItem = await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Burn to disc')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await wait(4000) // the IMAPI2 drive query (PowerShell) answers within a few seconds
  out.empty = await app.ev(`return document.querySelector('[data-testid="dd-empty"]')?.textContent ?? null`)
  out.emptyState = await app.ev(state)
  const ef = path.join(shotsDir, `r12b-burn-data-disc-empty-mirage-${SIZE}.png`)
  await app.shot(ef)
  out.shots.push(ef)
  await app.ev(click('dd-add-files'))
  await app.ev(click('dd-add-folder'))
  await app.ev(`const i = ${dlg}.querySelector('input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Mirage Show'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 1200)); return i.value`)
  out.ready = await app.ev(state)
  await app.ev(click('dd-save-iso', 500))
  for (let i = 0; i < 40 && !(await app.ev(`return !!${dlg}.querySelector('[data-testid="dd-iso-result"]')`)); i++) await wait(500)
  out.saved = await app.ev(state)
  for (const t of THEMES) {
    await app.ev(look(t))
    const f = path.join(shotsDir, `r12b-burn-data-disc-ready-${t.id}-${SIZE}.png`)
    await app.shot(f)
    out.shots.push(f)
  }
  await app.ev(look(THEMES[0]))
  // A second save to the same path must not replace the image.
  out.isoBytesBefore = existsSync(iso) ? statSync(iso).size : 0
  await app.ev(click('dd-save-iso', 500))
  for (let i = 0; i < 20 && !/never replaced/.test((await app.ev(state)).iso ?? ''); i++) await wait(500)
  out.second = await app.ev(state)
} catch (e) {
  out.error = String(e)
}
await app.stop()

// Read the image back.
const img = existsSync(iso) ? readFileSync(iso) : Buffer.alloc(0)
const desc = (sector) => img.subarray(sector * 2048, sector * 2048 + 2048)
const pvd = img.length > 17 * 2048 ? desc(16) : Buffer.alloc(2048)
const descriptors = []
for (let s = 16; s < 40 && (s + 1) * 2048 <= img.length; s++) descriptors.push({ type: desc(s)[0], id: desc(s).subarray(1, 6).toString('latin1') })
out.readBack = {
  bytes: img.length,
  pvdId: pvd.subarray(1, 6).toString('latin1'),
  volumeId: pvd.subarray(40, 72).toString('latin1').trim(),
  descriptors,
  hasA: img.includes(Buffer.from(MARK_A)),
  hasB: img.includes(Buffer.from(MARK_B))
}
out.pass = {
  menuItem: out.menuItem === true,
  empty: !!out.empty && out.emptyState?.save === false && out.emptyState?.burn === false,
  items: out.ready?.items?.length === 2 && /notes\.txt/.test(out.ready.items[0]) && /Show Clips/.test(out.ready.items[1]) && /2 files/.test(out.ready.items[1]),
  sizeBar: /of .*smallest disc: CD/.test(out.ready?.size ?? '') && /ISO 9660 \+ Joliet \+ UDF/.test(out.ready?.size ?? ''),
  saveEnabled: out.ready?.save === true,
  saved: /ISO image saved: Mirage Show\.iso/.test(out.saved?.iso ?? ''),
  isoReadBack: out.readBack.pvdId === 'CD001' && /^MIRAGE[ _]SHOW$/i.test(out.readBack.volumeId) && out.readBack.descriptors.some((d) => d.type === 2 && d.id === 'CD001') && out.readBack.descriptors.some((d) => d.id === 'NSR02' || d.id === 'NSR03') && out.readBack.hasA && out.readBack.hasB,
  noReplace: /never replaced/.test(out.second?.iso ?? '') && existsSync(iso) && statSync(iso).size === out.isoBytesBefore,
  noDriveNoBurn: out.saved?.burn === false && (out.saved?.drive ?? []).length >= 1,
  fits: out.ready?.fits === true && out.saved?.fits === true,
  shots: out.shots.length === THEMES.length + 1 && out.shots.every((f) => existsSync(f)),
  noErrors: !out.error
}
out.passAll = Object.values(out.pass).every(Boolean)
console.log(JSON.stringify(out, null, 1))
process.exit(out.passAll ? 0 : 1)
