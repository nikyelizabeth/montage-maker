import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appFirstUseWhere, appStripSaveStatus, appStudioStripLine } from '../src/renderer/src/store/appComplexityHelpers'

test('appFirstUseWhere maps music and hub screens', () => {
  assert.equal(appFirstUseWhere('music-arrange'), 'music')
  assert.equal(appFirstUseWhere('music-mix'), 'music')
  assert.equal(appFirstUseWhere('music-edit'), 'music')
  assert.equal(appFirstUseWhere('home'), 'any')
  assert.equal(appFirstUseWhere('player'), 'any')
  assert.equal(appFirstUseWhere('library'), 'library')
  assert.equal(appFirstUseWhere('montage'), 'montage')
})

test('appStripSaveStatus prefers saving then unsaved then saved', () => {
  assert.equal(appStripSaveStatus(true, false, null, 0, 0), 'saving')
  assert.equal(appStripSaveStatus(false, true, 'a.montage.json', 0, 0), 'unsaved')
  assert.equal(appStripSaveStatus(false, false, null, 1, 0), 'unsaved')
  assert.equal(appStripSaveStatus(false, false, null, 0, 2), 'unsaved')
  assert.equal(appStripSaveStatus(false, false, 'a.montage.json', 1, 1), 'saved')
  assert.equal(appStripSaveStatus(false, false, null, 0, 0), 'saved')
})

test('appStudioStripLine covers player, media tools, and studio labels', () => {
  assert.equal(
    appStudioStripLine({
      view: 'player',
      studio: 'video',
      projectName: 'Song',
      mediaTools: true,
      playerTitle: 'clip',
      queueLen: 2
    }),
    'Player · clip · 2 in queue'
  )
  assert.equal(
    appStudioStripLine({
      view: 'convert',
      studio: 'video',
      projectName: 'Song',
      mediaTools: true,
      playerTitle: null,
      queueLen: 0
    }),
    'Media tools · Song'
  )
  assert.equal(
    appStudioStripLine({
      view: 'montage',
      studio: 'music',
      projectName: 'Song',
      mediaTools: false,
      playerTitle: null,
      queueLen: 0
    }),
    'Music Studio · Song'
  )
  assert.equal(
    appStudioStripLine({
      view: 'image',
      studio: 'video',
      projectName: 'Untitled',
      mediaTools: false,
      playerTitle: null,
      queueLen: 0
    }),
    'Image Studio · Untitled'
  )
  assert.equal(
    appStudioStripLine({
      view: 'documents',
      studio: 'video',
      projectName: 'DocProject',
      mediaTools: false,
      playerTitle: null,
      queueLen: 0
    }),
    'Documents · DocProject'
  )
})
