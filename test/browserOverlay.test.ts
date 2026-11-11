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

  test('opening All bookmarks must not hide the page via useCovered menu detection', () => {
    const src = readFileSync(new URL('../src/renderer/src/components/BrowserView.tsx', import.meta.url), 'utf8')
    assert.match(src, /data-page-live/)
    assert.doesNotMatch(src, /\.menu\[role="menu"\]/)
    assert.match(src, /chrome overlay layer/)
  })

  test('VIEW_INVOKE allows browser:overlay', () => {
    const src = readFileSync(new URL('../src/main/windows.ts', import.meta.url), 'utf8')
    assert.match(src, /browser:overlay/)
  })
})
