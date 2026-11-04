import assert from 'node:assert/strict'
import { test } from 'node:test'
import { panelProxyKey, panelProxyRequest } from '../src/shared/panelProxy'

test('GIFs and animated WebPs get the transparent stand-in, keyed apart from the plain copy', () => {
  assert.deepEqual(panelProxyRequest({ path: 'C:/a.gif', kind: 'gif' }), { path: 'C:/a.gif', kind: 'alphaMotion' })
  assert.deepEqual(panelProxyRequest({ path: 'C:/a.webp', kind: 'gif' }), { path: 'C:/a.webp', kind: 'alphaMotion' })
  assert.equal(panelProxyKey({ path: 'C:/a.gif', kind: 'gif' }), 'alphaMotion|C:/a.gif')
})

test('videos and photos keep their own copy and key', () => {
  assert.deepEqual(panelProxyRequest({ path: 'C:/v.mp4', kind: 'video' }), { path: 'C:/v.mp4', kind: 'video' })
  assert.equal(panelProxyKey({ path: 'C:/v.mp4', kind: 'video' }), 'C:/v.mp4')
  assert.equal(panelProxyKey({ path: 'C:/p.heic', kind: 'image' }), 'C:/p.heic')
})
