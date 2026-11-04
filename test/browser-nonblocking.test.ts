import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const src = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('the media dialog is a Browser-area sheet, not an app-wide modal', () => {
  const dlg = src('src/renderer/src/components/BrowserMediaDialog.tsx')
  assert.ok(!/className="[^"]*modal-backdrop/.test(dlg))
  assert.ok(dlg.includes('browser-sheet'))
  const css = src('src/renderer/src/styles.css')
  assert.match(css, /\.browser-sheet\s*\{[^}]*position:\s*absolute/)
  assert.match(css, /\.browser-view\s*\{\s*position:\s*relative/)
  // The sheet hides the page (native view) inside the Browser only.
  assert.ok(src('src/renderer/src/components/BrowserView.tsx').includes('.browser-sheet'))
})

test('starting an extraction returns without waiting for the work', () => {
  const x = src('src/main/extract.ts')
  const body = x.slice(x.indexOf('async function startExtractionNow'), x.indexOf('export function initExtract'))
  assert.match(body, /\n  drive\(job\)\n  return \{ ok: true \}/)
  assert.ok(!/await drive\(/.test(body))
})

test('the extract and convert paths do no synchronous process work', () => {
  for (const f of ['src/main/extract.ts', 'src/main/convert.ts']) {
    const s = src(f)
    assert.ok(!/spawnSync|execFileSync|execSync|readFileSync/.test(s), f)
  }
})
