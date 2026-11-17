import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import {
  armBrowserSendToProject,
  browserSendToProjectBlockReason,
  browserSendToProjectPending,
  flushPendingSendToProject,
  markBrowserForceSendToProject,
  peekBrowserForceSendToProject,
  sendCaptureAssetsToProject,
  setBrowserSendToProjectHost,
  takeBrowserForceSendToProject
} from '../src/renderer/src/store/browserSendToProject'
import type { AssetView } from '../src/shared/library'

function asset(partial: Partial<AssetView> & Pick<AssetView, 'id' | 'kind'>): AssetView {
  return {
    id: partial.id,
    kind: partial.kind,
    title: partial.title ?? partial.id,
    originalName: partial.originalName ?? `${partial.id}.bin`,
    path: partial.path ?? `C:\\lib\\${partial.id}`,
    src: partial.src ?? `C:\\lib\\${partial.id}`,
    domain: null,
    origin: partial.origin ?? 'download',
    importedAt: partial.importedAt ?? new Date().toISOString(),
    prep: partial.prep ?? 'ready'
  } as AssetView
}

test('force-Send flag is one-shot until taken (REACH-10)', () => {
  markBrowserForceSendToProject()
  assert.equal(peekBrowserForceSendToProject(), true)
  assert.equal(takeBrowserForceSendToProject(), true)
  assert.equal(takeBrowserForceSendToProject(), false)
  assert.equal(peekBrowserForceSendToProject(), false)
})

test('pending arm flushes new Browser captures to the host once (REACH-10)', () => {
  const added: AssetView[][] = []
  setBrowserSendToProjectHost({
    addAssets: (a) => added.push(a),
    addJobOutputs: async () => {},
    projectLocked: () => false,
    notice: () => {}
  })
  armBrowserSendToProject(1)
  assert.equal(browserSendToProjectPending(), true)
  const a = asset({ id: 'cap-1', kind: 'image', origin: 'download', importedAt: new Date().toISOString() })
  flushPendingSendToProject([a])
  assert.equal(added.length, 1)
  assert.equal(added[0]![0]!.id, 'cap-1')
  assert.equal(browserSendToProjectPending(), false)
  flushPendingSendToProject([a])
  assert.equal(added.length, 1, 'idempotent after pending clears')
  setBrowserSendToProjectHost(null)
})

test('Captures send refuses when the project is locked (REACH-10)', () => {
  const notices: string[] = []
  const added: AssetView[][] = []
  setBrowserSendToProjectHost({
    addAssets: (a) => added.push(a),
    addJobOutputs: async () => {},
    projectLocked: () => true,
    notice: (t) => notices.push(t)
  })
  sendCaptureAssetsToProject([asset({ id: 'x', kind: 'video' })])
  assert.equal(added.length, 0)
  assert.match(notices[0] ?? '', /locked/i)
  setBrowserSendToProjectHost(null)
})

test('toolbar block reason: no Library / locked project (FIX-REACH-10)', () => {
  setBrowserSendToProjectHost({
    addAssets: () => {},
    addJobOutputs: async () => {},
    projectLocked: () => false,
    notice: () => {}
  })
  assert.match(browserSendToProjectBlockReason(true) ?? '', /no Library/i)
  assert.equal(browserSendToProjectBlockReason(false), null)
  setBrowserSendToProjectHost({
    addAssets: () => {},
    addJobOutputs: async () => {},
    projectLocked: () => true,
    notice: () => {}
  })
  assert.match(browserSendToProjectBlockReason(false) ?? '', /locked/i)
  setBrowserSendToProjectHost(null)
})

test('PageMedia / Captures / Downloads / dialog wire Send to project (REACH-10)', () => {
  const media = readSource(new URL('../src/renderer/src/components/PageMedia.tsx', import.meta.url))
  assert.match(media, /Send to project \$\{live\.length\}/)
  assert.match(media, /armBrowserSendToProject/)
  const caps = readSource(new URL('../src/renderer/src/components/BrowserCaptures.tsx', import.meta.url))
  assert.match(caps, /browser-capture-send/)
  assert.match(caps, /Send to project/)
  assert.match(caps, /flushPendingSendToProject/)
  assert.match(caps, /Icon name="importFolder"/)
  const dl = readSource(new URL('../src/renderer/src/components/BrowserDownloads.tsx', import.meta.url))
  assert.match(dl, /browser-download-send/)
  assert.match(dl, /sendDownloadJobToProject/)
  assert.match(dl, /Icon name="importFolder"/)
  assert.match(media, /mm-seed-browser-page-media/)
  const dlg = readSource(new URL('../src/renderer/src/components/BrowserMediaDialog.tsx', import.meta.url))
  assert.match(dlg, /project: 'Send to project'/)
  assert.match(dlg, /armBrowserSendToProject\(ev\.ids\.length\)/)
  const menu = readSource(new URL('../src/shared/browserMenu.ts', import.meta.url))
  assert.match(menu, /media:project/)
  assert.match(menu, /Send to project…/)
})
