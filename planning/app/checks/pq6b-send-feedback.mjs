// check: oneoff owner=pq6b-send-feedback retire-after=never
// PQ-6b: in-app evidence for "Send feedback". Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/pq6b-send-feedback.mjs
// Isolated data under %TEMP%; the zip is saved through the MM_TEST_BUNDLE_PATH hook (src/shared/testHooks.ts). Nothing leaves the machine.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-pq6b-'))
const zipPath = path.join(tmpRoot, 'feedback.zip')
const out = { checks: {}, shots: [] }
const ok = (name, pass, detail) => { out.checks[name] = { pass: !!pass, detail }; console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '') }

/** Entry names + sizes from a zip's central directory (stored or deflated; names only). */
function zipNames(file) {
  const b = fs.readFileSync(file)
  let e = b.length - 22
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--
  if (e < 0) throw new Error('not a zip')
  const n = b.readUInt16LE(e + 10)
  let p = b.readUInt32LE(e + 16)
  const names = []
  for (let i = 0; i < n; i++) {
    const nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32)
    names.push({ name: b.toString('utf8', p + 46, p + 46 + nl), bytes: b.readUInt32LE(p + 24) })
    p += 46 + nl + xl + cl
  }
  return names
}

const DLG =`document.querySelector('[role="dialog"], .modal')`
const button = (label) => `[...${DLG}.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(label)}))`
const openByKey = (app) => app.ev(`
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 900));
  return !!${DLG}`)
const typeNote = (app, text) => app.ev(`
  const i = ${DLG}.querySelector('input[type="text"], input:not([type])');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(text)});
  i.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 300));
  return i.value`)
const review = (app) => app.ev(`
  ${button('Review')}.click();
  await new Promise((r) => setTimeout(r, 1800));
  return [...${DLG}.querySelectorAll('details summary')].map((s) => s.textContent.trim())`)
const closeDlg = (app) => app.ev(`${button('Close')}?.click(); await new Promise((r) => setTimeout(r, 400)); return !${DLG}`)
const resources = (app) => app.ev(`return performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /^https?:/i.test(n))`)

const app = await startFresh({ port: 9391, env: { MM_TEST_WINDOW_SIZE: '1440x900', MM_ENABLE_LOCK: '1', MM_TEST_BUNDLE_PATH: zipPath } })
app.shotNow = app.shot // fresh.mjs exposes `shot` (it first leaves the profile chooser, harmless here)
try {
  await wait(1500)
  const netBefore = await resources(app)

  // 1. Ctrl+Alt+F opens the dialog; screenshot box unticked; review has feedback.txt and no screenshot.png.
  const opened = await openByKey(app)
  ok('1a ctrl-alt-f opens dialog', opened)
  const state = await app.ev(`const c = ${DLG}.querySelector('input[type="checkbox"]'); return { has: !!c, checked: !!c?.checked, text: ${DLG}.innerText.slice(0, 160) }`)
  ok('1b screenshot checkbox present and unticked', state.has && !state.checked, JSON.stringify(state))
  await typeNote(app, 'PQ-6b harness note')
  await app.shotNow(path.join(shotsDir, 'pq6b-feedback-dialog.png')).then((f) => out.shots.push(f))
  let names = await review(app)
  await app.shotNow(path.join(shotsDir, 'pq6b-feedback-review-no-screenshot.png')).then((f) => out.shots.push(f))
  ok('1c review lists feedback.txt, no screenshot.png', names.some((n) => n.startsWith('feedback.txt')) && !names.some((n) => n.startsWith('screenshot.png')), JSON.stringify(names))
  await closeDlg(app)

  // 2. Tick the screenshot, review, save through the hook, compare zip entries with the preview.
  await openByKey(app)
  await typeNote(app, 'PQ-6b with screenshot')
  await app.ev(`${DLG}.querySelector('input[type="checkbox"]').click(); await new Promise((r) => setTimeout(r, 300)); return 1`)
  names = await review(app)
  await app.shotNow(path.join(shotsDir, 'pq6b-feedback-review-screenshot.png')).then((f) => out.shots.push(f))
  const shotEntry = names.find((n) => n.startsWith('screenshot.png'))
  ok('2a review lists screenshot.png with size', !!shotEntry, shotEntry)
  const readmeText = await app.ev(`const d = [...${DLG}.querySelectorAll('details')].find((x) => x.querySelector('summary').textContent.startsWith('README')); if (d) d.open = true; return d?.innerText ?? null`)
  ok('2b README says screenshot included', /screenshot/i.test(readmeText ?? '') && !/No screenshot/i.test(readmeText ?? ''), (readmeText ?? '').slice(0, 200))
  await app.ev(`${button('Save feedback')}.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  const zipOk = fs.existsSync(zipPath)
  const zn = zipOk ? zipNames(zipPath) : []
  const previewNames = names.map((n) => n.split(' (')[0]).sort()
  ok('2c zip entry names equal preview', zipOk && JSON.stringify(zn.map((z) => z.name).sort()) === JSON.stringify(previewNames), JSON.stringify({ zip: zn, preview: previewNames }))
  await closeDlg(app)

  // 3. Encrypted profile: no checkbox, and a forced screenshot:true yields none.
  const forcedPlain = await app.ev(`const r = await window.api.diagnostics.bundlePreview({ note: 'x', workspace: 'video', screenshot: true }); return r.map((e) => e.name)`)
  ok('3a control: forced screenshot works in an ordinary profile', forcedPlain.includes('screenshot.png'), JSON.stringify(forcedPlain))
  const pin = await app.ev(`const r = await window.api.security.setPrimary('', 'pin', '7391'); return r?.ok ?? r`)
  const enc = await app.ev(`const r = await window.api.security.setEncrypted('7391', true); await new Promise((r2) => setTimeout(r2, 1500)); const s = await window.api.security.get(); return { ok: r?.ok ?? r, encrypted: !!s?.encrypted }`, 60000)
  ok('3b profile encrypted', pin === true && enc.encrypted, JSON.stringify({ pin, enc }))
  await openByKey(app)
  const encState = await app.ev(`return { dialog: !!${DLG}, checkbox: !!${DLG}?.querySelector('input[type="checkbox"]') }`)
  ok('3c checkbox absent in encrypted profile', encState.dialog && !encState.checkbox, JSON.stringify(encState))
  await app.shotNow(path.join(shotsDir, 'pq6b-feedback-encrypted.png')).then((f) => out.shots.push(f))
  await closeDlg(app)
  const forcedEnc = await app.ev(`const r = await window.api.diagnostics.bundlePreview({ note: 'x', workspace: 'video', screenshot: true }); return r.map((e) => e.name)`)
  ok('3d forced screenshot:true yields no screenshot.png when encrypted', !forcedEnc.includes('screenshot.png') && forcedEnc.includes('feedback.txt'), JSON.stringify(forcedEnc))

  // 4. Network zero: no http(s) resource requests from the page during the flow.
  const netAfter = await resources(app)
  ok('4 no http(s) requests during the flow', netAfter.length === netBefore.length, JSON.stringify({ before: netBefore.length, after: netAfter.length }))
} catch (e) {
  ok('script ran to the end', false, e?.message ?? String(e))
} finally {
  await app.stop()
}
const failed = Object.entries(out.checks).filter(([, v]) => !v.pass)
console.log(failed.length ? `FAILED: ${failed.map(([k]) => k).join(', ')}` : `ALL ${Object.keys(out.checks).length} CHECKS PASSED`)
console.log(JSON.stringify(out.shots))
process.exitCode = failed.length ? 1 : 0
