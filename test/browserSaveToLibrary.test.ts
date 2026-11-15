import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'

test('force-Library flag is one-shot and sticky until taken (REACH-09)', async () => {
  const mod = await import('../src/renderer/src/store/browserSaveToLibrary')
  assert.equal(mod.takeBrowserForceLibrary(), false)
  mod.markBrowserForceLibrary()
  assert.equal(mod.takeBrowserForceLibrary(), true)
  assert.equal(mod.takeBrowserForceLibrary(), false)
})

test('PageMedia forces Library on Save to Library and labels the bulk CTA (REACH-09)', () => {
  const src = readSource(new URL('../src/renderer/src/components/PageMedia.tsx', import.meta.url))
  assert.match(src, /takeBrowserForceLibrary/)
  assert.match(src, /mm-browser-save-to-library/)
  assert.match(src, /library: true/)
  assert.match(src, /Save to Library \$\{live\.length\}/)
  assert.match(src, /data-testid="browser-media-save"/)
  assert.match(src, /Add to the Library|Save the selected items to the Library/)
})

test('Save to Library toolbar: primary when panel closed; no-Library tooltip (FIX-REACH-09)', () => {
  const view = readSource(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url))
  const store = readSource(new URL('../src/renderer/src/store/browserSaveToLibrary.ts', import.meta.url))
  assert.match(view, /data-testid="browser-save-to-library"/)
  assert.match(view, /kind=\{panel === 'media' \? 'secondary' : 'primary'\}/)
  assert.match(view, /useLibraryMissing/)
  assert.match(view, /libraryMissing/)
  assert.match(view, /there is no Library yet\. Set one up in the Library tab first/)
  assert.match(store, /export function useLibraryMissing/)
  assert.match(store, /libApi[\s\n]*\.snapshot\(/)
})
