/** FIX-UIREVIEW-BC-all H1: Go Live panel re-reads Size + server after setup Apply (same storage keys). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SETUP_APPLIED_EVENT, SETUP_STORAGE } from '../src/shared/live/setupRecommend'
import { readBroadcastChromeFromStorage } from '../src/renderer/src/components/live/BroadcastPanel'

test('readBroadcastChromeFromStorage maps applied width/height and server URL', () => {
  const store: Record<string, string> = {
    'mm.live.broadcast.serverUrl': 'rtmp://127.0.0.1:1935/live',
    [SETUP_STORAGE.width]: '854',
    [SETUP_STORAGE.height]: '480'
  }
  const chrome = readBroadcastChromeFromStorage((k) => store[k] ?? null)
  assert.equal(chrome.serverUrl, 'rtmp://127.0.0.1:1935/live')
  // BroadcastPanel RES order: 720=0, 480=1, 1080=2
  assert.equal(chrome.resIdx, 1)
})

test('readBroadcastChromeFromStorage falls back when size unknown', () => {
  const chrome = readBroadcastChromeFromStorage(() => null)
  assert.equal(chrome.serverUrl, '')
  assert.equal(chrome.resIdx, 0)
})

test('SETUP_APPLIED_EVENT name is stable for wizard → panel sync', () => {
  assert.equal(SETUP_APPLIED_EVENT, 'mm-live-setup-applied')
})
