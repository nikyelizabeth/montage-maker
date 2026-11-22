import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  checkImageExportTarget,
  cleanImageExportOptions,
  imageExportExt,
  isImageStudioStill,
  requestImageHandoff
} from '../src/shared/imageStudio'
import { requestImageHandoff as viaHandoff } from '../src/shared/handoff'
import { PAGE_DESTINATIONS, pageDestinationsFor } from '../src/shared/pageDestinations'
import { navFor } from '../src/shared/navModel'
import { commandById, commandState } from '../src/shared/commands'
import { decoyAllows } from '../src/main/decoy'
import { IMAGE_STUDIO_CHANNELS } from '../src/main/imageStudio'
import { devImageStudioFlag } from '../src/shared/testHooks'

test('dark by default: no Image page, no nav tab, no decoy access', () => {
  assert.equal(pageDestinationsFor({}), PAGE_DESTINATIONS)
  assert.ok(!navFor({ studio: 'video', flags: { musicStudio: false } }).tabs.includes('image'))
  for (const ch of IMAGE_STUDIO_CHANNELS) assert.equal(decoyAllows(ch), false, ch)
  assert.equal(devImageStudioFlag({ MM_FLAG_IMAGE_STUDIO: '1' }, true), false)
})

test('flag on: one page list gains Image (shared selector, no second one)', () => {
  const ids = pageDestinationsFor({ imageStudio: true }).map((d) => d.id)
  assert.equal(ids.filter((i) => i === 'image').length, 1)
  assert.ok(navFor({ studio: 'video', flags: { musicStudio: false, imageStudio: true } }).tabs.includes('image'))
})

test('image.editIn is hidden with the flag off, visible with it on, hidden while locked', () => {
  const c = commandById('image.editIn')!
  const base = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'library', capabilities: { assistant: true, aiModels: true } }
  assert.equal(commandState(c, base).visible, false)
  assert.equal(commandState(c, { ...base, imageStudio: true }).visible, true)
  assert.equal(commandState(c, { ...base, imageStudio: true, locked: true }).visible, false)
})

test('export never targets the source and needs a matching still extension', () => {
  assert.equal(checkImageExportTarget('C:\\a\\p.jpg', 'c:/A/P.JPG', 'jpeg').ok, false)
  assert.equal(checkImageExportTarget('C:\\a\\p.png', 'C:\\a\\p-edit.png', 'jpeg').ok, false)
  assert.equal(checkImageExportTarget('C:\\a\\p.png', 'C:\\a\\p-edit.jpeg', 'jpeg').ok, true)
  assert.equal(checkImageExportTarget('C:\\a\\p.png', 'C:\\a\\q.webp', 'webp').ok, true)
  assert.equal(checkImageExportTarget('C:\\a\\p.png', '', 'png').ok, false)
})

test('export options are cleaned; unknown formats fall back; strip is opt-in only', () => {
  assert.deepEqual(cleanImageExportOptions({ format: 'gif', quality: 500 }), { format: 'jpeg', quality: 100, stripMetadata: false })
  assert.deepEqual(cleanImageExportOptions({ format: 'webp', quality: 0 }), { format: 'webp', quality: 1, stripMetadata: false })
  assert.deepEqual(cleanImageExportOptions(null), { format: 'jpeg', quality: 90, stripMetadata: false })
  assert.deepEqual(cleanImageExportOptions({ format: 'jpeg', quality: 90, stripMetadata: true }), { format: 'jpeg', quality: 90, stripMetadata: true })
  assert.deepEqual(cleanImageExportOptions({ format: 'jpeg', quality: 90, stripMetadata: 'yes' }), { format: 'jpeg', quality: 90, stripMetadata: false })
  assert.equal(imageExportExt('jpeg'), '.jpg')
})

test('hand-off is path-only and lives in handoff.ts', () => {
  assert.equal(viaHandoff, requestImageHandoff)
  assert.deepEqual(requestImageHandoff('C:\\x\\a.PNG'), { ok: true, request: { studio: 'image', path: 'C:\\x\\a.PNG' } })
  assert.equal(requestImageHandoff('C:\\x\\a.mp4').ok, false)
  assert.equal(requestImageHandoff(null).ok, false)
  assert.equal(isImageStudioStill('a.psd'), false)
})

test('Player "Edit in Image Studio" entry is flag-gated, pictures only, not detached, uses the shared hand-off', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../src/renderer/src/components/MediaPlayer.tsx', import.meta.url), 'utf8')
  assert.match(src, /flagOn=\{imageStudioOn\}/)
  assert.match(src, /if \(!flagOn \|\| detached \|\| kind !== 'image'\) return null/)
  assert.match(src, /requestEditInImageStudio\(path\)/)
  assert.match(src, /getBinding\('image\.editIn'\)\?\.run\(\)/)
  assert.match(src, /disabled=\{protectedPath\}/)
})
