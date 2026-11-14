// check: oneoff owner=legal-edit-master-export-picker retire-after=never
// LEGAL-rename-prores-and-vendor-tag: open Export video, assert Edit master (MOV) in the format
// picker (no "ProRes"), shoot the dialog. Run via hw.ps1 check.
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const app = await startFresh({ port: 9488, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}

try {
  const file = await app.makeProject({
    name: 'edit-master-picker',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 2,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }]
  })
  await app.open(file)
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /Export video/.test(x.textContent)); if (b) b.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  // 3511c: the format picker is in Advanced › Format and encoder (the window opens in Normal).
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const state = await app.ev(`
    const dlg = document.querySelector('.modal.export-dialog') ?? [...document.querySelectorAll('[role=dialog]')].find((d) => /Export video/.test(d.innerText));
    const text = dlg?.innerText ?? '';
    const labels = [...(dlg?.querySelectorAll('label, option, button, [role="option"], .format-option, select option') ?? [])].map((el) => el.textContent.trim()).filter(Boolean);
    const hasEditMaster = /Edit master \\(MOV\\)/.test(text) || labels.some((t) => /Edit master \\(MOV\\)/.test(t));
    const hasProRes = /ProRes/i.test(text);
    return { open: !!dlg, hasEditMaster, hasProRes, sample: text.slice(0, 400), labels: labels.slice(0, 30) }
  `)
  check('Export dialog open', state.open, state)
  check('Format picker shows Edit master (MOV)', state.hasEditMaster, state)
  check('Export dialog UI text has no ProRes', !state.hasProRes, state)
  await app.shot(path.join(shotsDir, 'legal-edit-master-export-picker.png'))
  check('Shot written', true, { path: 'planning/app/shots/legal-edit-master-export-picker.png' })
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
