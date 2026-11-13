import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import {
  BROWSER_OVERLAY_KINDS,
  BROWSER_OVERLAY_LAYER,
  allOverlayKindsOnLayer,
  overlayAccelerator,
  overlayLayerFor
} from '../src/shared/browserOverlay'
import {
  MENU_IDLE_CLOSE_MS
} from '../src/shared/menuDismiss'
import {
  OVERLAY_MENU_IDLE_MS,
  OVERLAY_MENU_PAD_PX,
  OVERLAY_MENU_ROW_PX,
  OVERLAY_MENU_SELECT_PREFIX,
  OVERLAY_MENU_SEP_PX,
  buildOverlayMenuHtml,
  estimateOverlayMenuSize,
  overlayMenuCss,
  overlayMenuEnableScrollScript,
  overlayMenuMeasureScript,
  parseOverlayMenuNavigate
} from '../src/shared/browserOverlayMenuHtml'
import { rectsOverlap, wireOverlayMenuItems } from '../src/renderer/src/store/browserChromeOverlay'

describe('browser chrome overlay layer', () => {
  test('lists every overlay kind on the chrome overlay layer when the Browser is open', () => {
    assert.deepEqual([...BROWSER_OVERLAY_KINDS], ['tooltip', 'hover-card', 'context-menu', 'bookmarks-panel', 'confirm-dialog'])
    for (const kind of BROWSER_OVERLAY_KINDS) {
      assert.equal(overlayLayerFor(kind), BROWSER_OVERLAY_LAYER, kind)
    }
    assert.deepEqual(allOverlayKindsOnLayer(), [...BROWSER_OVERLAY_KINDS])
  })

  test('wireOverlayMenuItems assigns stable ids and keeps onSelect map', () => {
    const calls: string[] = []
    const items = [
      { label: 'Open', onSelect: () => calls.push('open') },
      { separator: true, label: '' },
      { label: 'More', items: [{ label: 'Nested', onSelect: () => calls.push('nested') }] }
    ]
    const map = new Map<string, () => void>()
    const wired = wireOverlayMenuItems(items, map)
    assert.equal(wired[0]?.id, '0')
    assert.equal(wired[1]?.separator, true)
    assert.equal(wired[2]?.items?.[0]?.id, '2.0')
    map.get('0')?.()
    map.get('2.0')?.()
    assert.deepEqual(calls, ['open', 'nested'])
  })

  test('overlayAccelerator maps Ctrl/Mod shortcuts', () => {
    assert.equal(overlayAccelerator('Ctrl+Shift+B'), 'CommandOrControl+Shift+B')
    assert.equal(overlayAccelerator('Mod+H'), 'CommandOrControl+H')
    assert.equal(overlayAccelerator(undefined), null)
  })

  test('rectsOverlap detects page coverage', () => {
    const page = { left: 100, top: 100, right: 500, bottom: 400, width: 400, height: 300, x: 100, y: 100, toJSON: () => ({}) } as DOMRect
    const over = { left: 200, top: 150, right: 260, bottom: 180, width: 60, height: 30, x: 200, y: 150, toJSON: () => ({}) } as DOMRect
    const aside = { left: 10, top: 10, right: 80, bottom: 40, width: 70, height: 30, x: 10, y: 10, toJSON: () => ({}) } as DOMRect
    assert.equal(rectsOverlap(over, page), true)
    assert.equal(rectsOverlap(aside, page), false)
  })

  test('app menus park the page via appOverlay still (no chrome-overlay Popup path)', () => {
    const view = readFileSync(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url), 'utf8')
    const popup = readFileSync(new URL('../src/renderer/src/components/Popup.tsx', import.meta.url), 'utf8')
    assert.match(view, /data-page-live/)
    assert.match(view, /act\('captureStill'\)/)
    assert.match(view, /browser-parked-still/)
    assert.match(popup, /useAppOverlay/)
    assert.doesNotMatch(popup, /openBrowserOverlayMenu/)
    assert.doesNotMatch(popup, /browserPageLive/)
  })

  test('VIEW_INVOKE allows browser:overlay', () => {
    const src = readFileSync(new URL('../src/main/windows.ts', import.meta.url), 'utf8')
    assert.match(src, /browser:overlay/)
  })

  test('browser.ts exposes captureStill for page park', () => {
    const page = readFileSync(new URL('../src/main/browser.ts', import.meta.url), 'utf8')
    assert.match(page, /action === 'captureStill'/)
    assert.match(page, /capturePage\(\)/)
  })

  test('overlay menus render shared .menu markup (not OS Menu.popup)', () => {
    const html = buildOverlayMenuHtml('context-menu', [
      { id: 'back', label: 'Back', enabled: true },
      { id: 'sep-1', label: '', separator: true },
      { id: 'reload', label: 'Reload', shortcut: 'Ctrl+R' }
    ])
    assert.match(html, /class="menu"/)
    assert.match(html, /role="menu"/)
    assert.match(html, /data-mm-shared-menu="1"/)
    assert.match(html, /data-mm-overlay-layer="browser-chrome-overlay"/)
    assert.match(html, /role="menuitem"/)
    assert.match(html, /Back/)
    assert.match(html, /Ctrl\+R/)
    assert.match(overlayMenuCss(), /\.menu\{/)
    assert.match(overlayMenuCss(), /var\(--surface-raised\)/)
    assert.match(overlayMenuCss(), /max-height:none/)
    assert.doesNotMatch(overlayMenuCss(), /max-height:70vh/)
    assert.match(overlayMenuCss(), /data-mm-menu-scroll/)
    assert.equal(OVERLAY_MENU_IDLE_MS, MENU_IDLE_CLOSE_MS)
    assert.equal(OVERLAY_MENU_IDLE_MS, 8000)
    assert.deepEqual(parseOverlayMenuNavigate(`${OVERLAY_MENU_SELECT_PREFIX}back`), { type: 'select', id: 'back' })
    assert.deepEqual(parseOverlayMenuNavigate('mm-menu://dismiss/escape'), { type: 'dismiss', reason: 'escape' })
    const main = readFileSync(new URL('../src/main/browserChromeOverlay.ts', import.meta.url), 'utf8')
    assert.match(main, /buildOverlayMenuHtml/)
    assert.match(main, /showSharedMenu/)
    assert.match(main, /overlayMenuMeasureScript/)
    assert.match(main, /did-finish-load/)
    assert.doesNotMatch(main, /Menu\.buildFromTemplate/)
    const pageMenu = readFileSync(new URL('../src/main/browser.ts', import.meta.url), 'utf8')
    assert.match(pageMenu, /runBrowserChromeOverlay\(host,\s*\{\s*action:\s*'menu'/)
    assert.doesNotMatch(pageMenu, /Menu\.buildFromTemplate/)
  })

  test('estimateOverlayMenuSize fits top-level rows and ignores nested flyout height', () => {
    const items = [
      { id: 'a', label: 'Preferences' },
      { id: 'b', label: 'Security' },
      { id: 'sep', label: '', separator: true },
      { id: 'c', label: 'Save and exit' },
      { id: 'd', label: 'Switch profile' },
      {
        id: 'more',
        label: 'More',
        items: [
          { id: 'm1', label: 'Nested one' },
          { id: 'm2', label: 'Nested two' },
          { id: 'm3', label: 'Nested three' }
        ]
      }
    ]
    const size = estimateOverlayMenuSize(items)
    const expected =
      OVERLAY_MENU_PAD_PX + OVERLAY_MENU_ROW_PX * 5 + OVERLAY_MENU_SEP_PX
    assert.equal(size.height, expected)
    assert.ok(size.width >= 220)
    assert.ok(size.height > OVERLAY_MENU_ROW_PX * 2, 'account menu must not estimate to ~2 rows')
    assert.match(overlayMenuMeasureScript(), /scrollHeight/)
    assert.match(overlayMenuMeasureScript(), /maxHeight = 'none'/)
    assert.match(overlayMenuEnableScrollScript(), /data-mm-menu-scroll/)
  })

  test('overlay menu keyboard script covers Esc / arrows / idle', () => {
    const html = buildOverlayMenuHtml('bookmarks-panel', [{ id: 'a', label: 'All bookmarks' }])
    assert.match(html, /key==='Escape'/)
    assert.match(html, /ArrowDown/)
    assert.match(html, /ArrowUp/)
    assert.match(html, /dismiss\('idle'\)/)
    assert.match(html, new RegExp(String(MENU_IDLE_CLOSE_MS)))
  })
})
