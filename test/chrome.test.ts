import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHROME_H, STRIP_H, chromeOptions, isIntegrated, overlayHeight, parseChromeMode } from '../src/shared/chrome'
import { THEME } from '../src/shared/theme'
import { DELIVERY } from '../src/main/windows'

test('Windows editor and pop-outs get a hidden title bar with a themed overlay', () => {
  const e = chromeOptions('editor', 'win32')
  assert.equal(e.titleBarStyle, 'hidden')
  assert.deepEqual(e.titleBarOverlay, { color: THEME.panel, symbolColor: THEME.text, height: CHROME_H })
  assert.equal(chromeOptions('workspace', 'win32').titleBarOverlay?.height, STRIP_H)
})

test('monitors and the hidden worker keep the OS frame', () => {
  assert.deepEqual(chromeOptions('monitor', 'win32'), {})
  assert.deepEqual(chromeOptions('worker', 'win32'), {})
})

test('MM_CHROME=native forces the OS frame; Linux and macOS are not integrated unless asked / until H4b', () => {
  assert.deepEqual(chromeOptions('editor', 'win32', 'native'), {})
  assert.equal(isIntegrated('linux', 'editor', 'auto'), false)
  assert.equal(isIntegrated('linux', 'editor', 'integrated'), true)
  assert.equal(isIntegrated('darwin', 'editor', 'integrated'), false)
  assert.equal(parseChromeMode('integrated'), 'integrated')
  assert.equal(parseChromeMode('bogus'), 'auto')
  assert.equal(parseChromeMode(undefined), 'auto')
})

test('the overlay height follows the interface zoom and stays in range', () => {
  assert.equal(overlayHeight(CHROME_H, 1), CHROME_H)
  assert.equal(overlayHeight(CHROME_H, 1.5), Math.round(CHROME_H * 1.5))
  assert.equal(overlayHeight(CHROME_H, 2), CHROME_H * 2)
  assert.equal(overlayHeight(CHROME_H, NaN), CHROME_H)
  assert.equal(overlayHeight(CHROME_H, 99), CHROME_H * 3)
  assert.equal(chromeOptions('editor', 'win32', 'auto', 1.5).titleBarOverlay?.height, Math.round(CHROME_H * 1.5))
})

test('window:state goes to the editor only', () => {
  assert.equal(DELIVERY['window:state'], 'editor')
})
