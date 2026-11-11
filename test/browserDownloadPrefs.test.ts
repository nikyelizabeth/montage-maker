import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import {
  DEFAULT_BROWSER_DOWNLOAD,
  cleanBrowserDownload,
  downloadPrefsFromTarget,
  extractOptionsFromDownloadPrefs,
  formatsFor,
  mergeFormatMemory,
  readMemory,
  resolvedBrowserDownload,
  targetFromDownloadPrefs
} from '../src/shared/extract'

test('new profile defaults: Library on, Downloads off', () => {
  assert.deepEqual(DEFAULT_BROWSER_DOWNLOAD, { keepFile: false, library: true, folderId: null })
  assert.deepEqual(resolvedBrowserDownload(undefined), DEFAULT_BROWSER_DOWNLOAD)
  assert.deepEqual(resolvedBrowserDownload(null), DEFAULT_BROWSER_DOWNLOAD)
  assert.deepEqual(resolvedBrowserDownload({}), DEFAULT_BROWSER_DOWNLOAD)
  assert.deepEqual(resolvedBrowserDownload('x'), DEFAULT_BROWSER_DOWNLOAD)
  const t = targetFromDownloadPrefs(resolvedBrowserDownload(undefined))
  assert.deepEqual(t, { keepFile: false, library: true, folderId: null })
  assert.deepEqual(extractOptionsFromDownloadPrefs(DEFAULT_BROWSER_DOWNLOAD), {
    keepFile: false,
    library: { folderId: null }
  })
})

test('explicit choice is kept (migration: absent → defaults; present → kept)', () => {
  const saved = { keepFile: true, library: false, folderId: null, format: 'webm', quality: 'high' as const, maxSize: 720 }
  assert.deepEqual(cleanBrowserDownload(saved), saved)
  assert.deepEqual(resolvedBrowserDownload(saved), saved)
  const kept = cleanBrowserDownload({ keepFile: true, library: true, folderId: 'folder-a' })
  assert.deepEqual(kept, { keepFile: true, library: true, folderId: 'folder-a' })
})

test('choice persists across target round-trip without wiping format', () => {
  const prev = { keepFile: false, library: true, folderId: null, format: 'webm', quality: 'high' as const, maxSize: 1080 }
  const next = downloadPrefsFromTarget({ keepFile: true, library: true, folderId: 'f1' }, prev)
  assert.deepEqual(next, { keepFile: true, library: true, folderId: 'f1', format: 'webm', quality: 'high', maxSize: 1080 })
})

test('format not applicable to a media type does not wipe the saved format', () => {
  const prev = { keepFile: false, library: true, folderId: null, format: 'png', quality: 'small' as const, maxSize: 720 }
  const video = formatsFor(['video'])
  const mem = readMemory(prev, video)
  assert.equal(mem.format, 'mp4') // display fallback
  assert.equal(mem.quality, 'small') // quality kept
  assert.equal(mem.maxSize, 720)
  const merged = mergeFormatMemory(prev, mem, false, video)
  assert.equal(merged.format, 'png') // saved format not wiped
  assert.equal(merged.quality, 'small')
  const touched = mergeFormatMemory(prev, { ...mem, format: 'webm' }, true, video)
  assert.equal(touched.format, 'webm') // user change wins
})

test('normalizeUi omits absent browserDownload and keeps a valid save', async () => {
  process.env.MM_STUB_USERDATA = mkdtempSync(path.join(tmpdir(), 'mm-bdl-norm-'))
  const { normalizeUi } = await import('../src/main/settings')
  assert.equal(normalizeUi({}).browserDownload, undefined)
  assert.equal(normalizeUi({ browserDownload: { keepFile: true } as never }).browserDownload, undefined)
  const kept = normalizeUi({
    browserDownload: { keepFile: true, library: false, folderId: null, format: 'mp4', quality: 'high', maxSize: 480 }
  })
  assert.deepEqual(kept.browserDownload, {
    keepFile: true,
    library: false,
    folderId: null,
    format: 'mp4',
    quality: 'high',
    maxSize: 480
  })
})
