import { test } from 'node:test'
import assert from 'node:assert/strict'
import { offlineHelpPage, offlineHelpPages, searchOfflineHelp } from '../src/shared/offlineHelp'
import { HELP_PAGE_CMD_PREFIX, helpPageIdFromResult, searchHelpArticles } from '../src/shared/commandSearch'

test('offline help catalog ships bundled Markdown pages (HD-3)', () => {
  const pages = offlineHelpPages()
  assert.ok(pages.length >= 40, `expected many pages, got ${pages.length}`)
  const inApp = pages.find((p) => p.path === 'settings/in-app-help.md')
  assert.ok(inApp, 'in-app-help.md must be in the catalog')
  assert.match(inApp!.title, /help/i)
  assert.ok(inApp!.body.includes('F1'))
  assert.equal(offlineHelpPage(inApp!.id)?.path, 'settings/in-app-help.md')
  assert.equal(offlineHelpPage('no-such-page'), null)
})

test('searchOfflineHelp finds by keyword and stays offline (no empty-body pages)', () => {
  const hits = searchOfflineHelp('export')
  assert.ok(hits.length > 0)
  assert.ok(hits.every((p) => p.body.length > 20 && p.title.length > 0))
  const maintenance = searchOfflineHelp('maintenance')
  assert.ok(maintenance.some((p) => /maintenance/i.test(p.title) || p.path.includes('maintenance')))
  assert.deepEqual(searchOfflineHelp('').map((p) => p.id).sort(), offlineHelpPages().map((p) => p.id).sort())
})

test('Ctrl K HELP group includes offline Markdown pages', () => {
  const found = searchHelpArticles('in-app help')
  assert.ok(found.some((r) => r.id.startsWith(HELP_PAGE_CMD_PREFIX)))
  const pageHit = found.find((r) => r.id.startsWith(HELP_PAGE_CMD_PREFIX))
  assert.ok(pageHit)
  const id = helpPageIdFromResult(pageHit!.id)
  assert.ok(id)
  assert.ok(offlineHelpPage(id!))
  assert.equal(helpPageIdFromResult('help.tutorial'), null)
  assert.equal(helpPageIdFromResult('help.topic.export'), null)
})
