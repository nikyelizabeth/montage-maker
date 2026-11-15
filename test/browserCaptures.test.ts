import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  browserCaptureAssets,
  captureMeta,
  captureTitle,
  isBrowserCaptureAsset
} from '../src/renderer/src/store/browserCaptures'
import {
  BROWSER_CAPTURES_EMPTY,
  BROWSER_CAPTURES_HELP,
  BROWSER_CAPTURES_PRIVATE_HELP
} from '../src/renderer/src/components/BrowserCaptures'
import { isBrowserCapture } from '../src/renderer/src/components/libraryViewComplexityHelpers'
import type { AssetView } from '../src/shared/library'

function asset(partial: Partial<AssetView> & Pick<AssetView, 'id' | 'origin'>): AssetView {
  return {
    kind: 'audio',
    storage: { type: 'object', object: `${partial.id}.wav`, encrypted: false },
    originalName: partial.originalName ?? `${partial.id}.wav`,
    size: 1000,
    mtimeMs: 1,
    folderId: null,
    favorite: false,
    tags: [],
    importedAt: partial.importedAt ?? '2026-11-15T00:00:00.000Z',
    prep: 'ready',
    version: 1,
    path: null,
    src: `mmlib:${partial.id}.wav`,
    domain: null,
    ...partial
  }
}

test('browserCaptureAssets keeps download/source assets, newest import first', () => {
  const list = browserCaptureAssets([
    asset({ id: 'a', origin: 'import', importedAt: '2026-11-15T03:00:00.000Z' }),
    asset({ id: 'b', origin: 'download', importedAt: '2026-11-15T01:00:00.000Z' }),
    asset({
      id: 'c',
      origin: 'import',
      importedAt: '2026-11-15T02:00:00.000Z',
      source: { page: 'https://example.org/p', title: 'Page', at: '2026-11-15T02:00:00.000Z' }
    }),
    asset({ id: 'd', origin: 'download', importedAt: '2026-11-15T04:00:00.000Z', title: 'Waves' })
  ])
  assert.deepEqual(
    list.map((a) => a.id),
    ['d', 'c', 'b']
  )
})

test('isBrowserCaptureAsset matches Library isBrowserCapture', () => {
  const samples = [
    asset({ id: '1', origin: 'download' }),
    asset({ id: '2', origin: 'import' }),
    asset({
      id: '3',
      origin: 'import',
      source: { page: 'https://x.test/', at: '2026-11-15T00:00:00.000Z' }
    })
  ]
  for (const a of samples) {
    assert.equal(isBrowserCaptureAsset(a), isBrowserCapture(a), a.id)
  }
})

test('captureTitle and captureMeta', () => {
  assert.equal(captureTitle(asset({ id: 't', origin: 'download', title: '  Waves  ' })), 'Waves')
  assert.equal(captureTitle(asset({ id: 't2', origin: 'download', originalName: 'raw.wav' })), 'raw.wav')
  assert.match(
    captureMeta(
      asset({
        id: 'm',
        origin: 'download',
        source: { page: 'https://example.org/clip', title: 'Clip', at: '2026-11-15T00:00:00.000Z' }
      })
    ),
    /Downloaded from/
  )
  assert.equal(captureMeta(asset({ id: 'n', origin: 'download' })), 'Saved from a Browser download')
})

test('browser.captures is registered, searchable and under Tools › Browser', async () => {
  const { commandById } = await import('../src/shared/commands')
  const { searchCommands } = await import('../src/shared/commandSearch')
  const { MENU_MODEL } = await import('../src/shared/menuModel')
  const { commandOrganisation, tierIn } = await import('../src/shared/commandOrganisation')
  const c = commandById('browser.captures')
  assert.ok(c)
  assert.equal(c.label, 'Browser captures')
  assert.deepEqual(c.needs, ['unlocked'])
  const ctx = {
    locked: false,
    projectLocked: false,
    projectProtected: false,
    projectEncrypted: false,
    windowsOpen: true,
    workspace: 'browser',
    musicStudio: true,
    capabilities: { assistant: true, aiModels: true }
  } as const
  assert.ok(searchCommands('captures', ctx as never, 'win32', { limit: 50 }).some((h) => h.id === 'browser.captures'))
  const tools = MENU_MODEL.find((m) => m.label === 'Tools')
  const browser = tools?.items.find((i) => 'submenu' in i && i.submenu === 'Browser')
  assert.ok(browser && 'items' in browser)
  assert.ok(JSON.stringify(browser.items).includes('"browser.captures"'))
  const org = commandOrganisation('browser.captures')
  assert.equal(tierIn(org, 'browser'), 'secondary')
  assert.ok(org.surfaces.some((s) => s.label === 'Captures'))
})

test('help copy is exported for the ? popover; empty state stays one short line', () => {
  assert.match(BROWSER_CAPTURES_HELP, /Library/)
  assert.match(BROWSER_CAPTURES_PRIVATE_HELP, /Private Browsing/)
  assert.match(BROWSER_CAPTURES_EMPTY, /No captures yet/)
  assert.ok(!BROWSER_CAPTURES_EMPTY.includes('\n'))
})

test('Capture row stacks title + meta; Show in Library uses Media icon (not external-link)', async () => {
  const fs = await import('node:fs/promises')
  const path = await import('node:path')
  const src = await fs.readFile(
    path.join(process.cwd(), 'src/renderer/src/components/BrowserCaptures.tsx'),
    'utf8'
  )
  assert.match(src, /data-testid="browser-capture-library"/)
  assert.match(src, /browser-cap-main/)
  assert.match(src, /runCommand\('workspace\.library'\)/)
  assert.match(src, /Icon name="media"/)
  assert.ok(!src.includes('Icon name="open"'), 'external-link open glyph must not be the row action')
  assert.match(src, /browser-cap-help/)
})
