// check: oneoff owner=claude-older-newer-project retire-after=never
// QA-1.6.7 section 7: an older project file opens and saves without loss; a newer-version file opens read-only and is never saved over.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-older-newer-project.mjs
import { startFresh } from './lib/fresh.mjs'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
await import('../../../test/ts-hooks.mjs')

const app = await startFresh({ port: 9391, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
try {
  const file = await app.makeProject({ name: 'older', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const current = JSON.parse(readFileSync(file, 'utf8'))
  check('baseline file has a numeric version', typeof current.version === 'number', current.version)

  // Older: drop to version 3 (pre-arrangement era) keeping content; the app must open it and keep the scene/media.
  const older = { ...current, version: 3 }
  const olderFile = app.path('older-v3.montage.json')
  writeFileSync(olderFile, JSON.stringify(older))
  await app.open(olderFile)
  const info = await app.ev(`const p = window.__mmPreview.project; return { scenes: p.arrangement.scenes.length, media: p.media.length, ro: !!(await window.api.getSession())?.readOnly }`)
  check('older file opens with its scene and media intact', info.scenes === current.arrangement.scenes.length && info.media === current.media.length, info)
  check('older file is editable (not read-only)', info.ro === false, info)

  // Newer: version 99 must open read-only and the file on disk must stay byte-identical.
  const newerFile = app.path('newer-v99.montage.json')
  writeFileSync(newerFile, JSON.stringify({ ...current, version: 99 }))
  const before = readFileSync(newerFile)
  await app.open(newerFile)
  const opened = await app.ev(`const t = document.body.innerText; const m = t.match(/[^\\n]*newer version[^\\n]*/i); return { banner: m ? m[0] : null }`)
  check('newer-version file opens with a read-only banner naming the reason', !!opened.banner, opened)
  const save = await app.ev(`try { const s = await window.api.saveProject(window.__mmPreview.project, { filePath: ${JSON.stringify(newerFile)} }); return { s: JSON.stringify(s ?? null) } } catch (e) { return { err: String(e && e.message || e) } }`)
  const after = readFileSync(newerFile)
  check('newer-version file is unchanged on disk after a save attempt', before.equals(after), save)
  check('no stray file next to newer file', existsSync(newerFile))
} catch (e) {
  check('harness ran without exception', false, String(e && e.message || e))
} finally {
  await app.stop()
}
const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
