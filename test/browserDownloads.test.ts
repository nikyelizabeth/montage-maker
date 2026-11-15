import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activeBrowserDownloadCount, browserDownloadJobs } from '../src/renderer/src/store/browserDownloads'
import {
  BROWSER_DOWNLOADS_EMPTY,
  BROWSER_DOWNLOADS_HELP,
  BROWSER_DOWNLOADS_PRIVATE_HELP,
  downloadNote
} from '../src/renderer/src/components/BrowserDownloads'
import type { JobSummary } from '../src/shared/jobs'

function job(partial: Partial<JobSummary> & Pick<JobSummary, 'id' | 'type' | 'status' | 'createdAt'>): JobSummary {
  return {
    title: partial.title ?? partial.id,
    total: 1,
    done: 0,
    failed: 0,
    skipped: 0,
    running: 0,
    outputs: [],
    eta: null,
    ...partial
  }
}

test('browserDownloadJobs keeps only extract jobs, newest first', () => {
  const list = browserDownloadJobs([
    job({ id: 'r1', type: 'render', status: 'done', createdAt: 30 }),
    job({ id: 'e1', type: 'extract', status: 'running', createdAt: 10 }),
    job({ id: 'e2', type: 'extract', status: 'done', createdAt: 20 }),
    job({ id: 'c1', type: 'convert', status: 'running', createdAt: 40 })
  ])
  assert.deepEqual(
    list.map((j) => j.id),
    ['e2', 'e1']
  )
})

test('activeBrowserDownloadCount counts queued/running/paused extracts only', () => {
  const jobs = [
    job({ id: 'e1', type: 'extract', status: 'running', createdAt: 1 }),
    job({ id: 'e2', type: 'extract', status: 'queued', createdAt: 2 }),
    job({ id: 'e3', type: 'extract', status: 'paused', createdAt: 3 }),
    job({ id: 'e4', type: 'extract', status: 'done', createdAt: 4 }),
    job({ id: 'e5', type: 'extract', status: 'failed', createdAt: 5 }),
    job({ id: 'r1', type: 'render', status: 'running', createdAt: 6 })
  ]
  assert.equal(activeBrowserDownloadCount(jobs), 3)
})

test('browser.downloads is registered, searchable and under Tools › Browser', async () => {
  const { commandById } = await import('../src/shared/commands')
  const { searchCommands } = await import('../src/shared/commandSearch')
  const { MENU_MODEL } = await import('../src/shared/menuModel')
  const { commandOrganisation, tierIn } = await import('../src/shared/commandOrganisation')
  const c = commandById('browser.downloads')
  assert.ok(c)
  assert.equal(c.label, 'Browser downloads')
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
  assert.ok(searchCommands('downloads', ctx as never, 'win32', { limit: 50 }).some((h) => h.id === 'browser.downloads'))
  const tools = MENU_MODEL.find((m) => m.label === 'Tools')
  const browser = tools?.items.find((i) => 'submenu' in i && i.submenu === 'Browser')
  assert.ok(browser && 'items' in browser)
  assert.ok(JSON.stringify(browser.items).includes('"browser.downloads"'))
  const org = commandOrganisation('browser.downloads')
  assert.equal(tierIn(org, 'browser'), 'secondary')
  assert.ok(org.surfaces.some((s) => s.label === 'Downloads'))
})

test('help copy is exported for the ? popover; empty state stays one short line', () => {
  assert.match(BROWSER_DOWNLOADS_HELP, /Media downloads from this Browser/)
  assert.match(BROWSER_DOWNLOADS_HELP, /Locking the Browser pauses/)
  assert.match(BROWSER_DOWNLOADS_PRIVATE_HELP, /Private Browsing/)
  assert.match(BROWSER_DOWNLOADS_EMPTY, /No downloads yet/)
  assert.ok(!BROWSER_DOWNLOADS_EMPTY.includes('\n'))
})

test('downloadNote builds one status line with library, bytes and eta', () => {
  const running = job({
    id: 'e1',
    type: 'extract',
    status: 'running',
    createdAt: 1,
    title: 'Wind on dunes.wav',
    eta: 6.2,
    extract: {
      stage: 'downloading',
      bytes: 18_400_000,
      totalBytes: 29_600_000,
      convert: false,
      destination: '',
      items: []
    }
  })
  const note = downloadNote(running)
  assert.match(note, /of/)
  assert.match(note, /6 s left/)

  const done = job({
    id: 'e2',
    type: 'extract',
    status: 'done',
    createdAt: 2,
    library: { folderId: null, domain: null, keepFile: false, delivered: 1 },
    extract: {
      stage: 'saving',
      bytes: 1,
      totalBytes: 1,
      convert: false,
      destination: 'Sounds › Coast',
      items: []
    }
  })
  assert.equal(downloadNote(done), 'Sounds › Coast · Saved to Library')
})
