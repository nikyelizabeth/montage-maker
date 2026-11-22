import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  OBS_IMPORT_MAX_CHARS,
  OBS_IMPORT_MAX_DEPTH,
  mergeObsImport,
  parseObsSceneCollectionJson,
  parseObsSceneCollectionText
} from '../src/shared/live/obsImport'
import { validateLiveSceneSet, type LiveSceneSet } from '../src/shared/live/scene'

const fix = (...p: string[]) =>
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'obs-import', ...p), 'utf8')

test('minimal OBS collection maps camera+text into a Live scene (pip heuristic)', () => {
  const r = parseObsSceneCollectionText(fix('minimal-ok.json'))
  assert.equal(r.ok, true)
  assert.equal(r.collectionName, 'MirageSanitized')
  assert.equal(r.mapped.sources.length, 2)
  assert.equal(r.mapped.scenes.length, 1)
  assert.equal(validateLiveSceneSet(r.mapped), null)
  const kinds = r.mapped.sources.map((s) => s.kind).sort()
  assert.deepEqual(kinds, ['camera', 'text'])
  const text = r.mapped.sources.find((s) => s.kind === 'text')
  assert.equal(text?.text, 'Hello Live')
  assert.equal(r.mapped.scenes[0]?.layout.id, 'pip')
  assert.ok(r.issues.some((i) => i.code === 'mapped'))
})

test('browser source maps but never copies URL; secret token absent from report', () => {
  const r = parseObsSceneCollectionText(fix('with-browser.json'))
  assert.equal(r.ok, true)
  const b = r.mapped.sources.find((s) => s.kind === 'browser')
  assert.ok(b)
  assert.equal(b?.ref, undefined)
  assert.equal(b?.browserUrl, undefined)
  const blob = JSON.stringify(r.issues)
  assert.equal(blob.includes('SECRET_SHOULD_NOT_APPEAR'), false)
  assert.equal(blob.includes('token='), false)
  assert.ok(r.issues.some((i) => i.code === 'browser-needs-authorize'))
})

test('plugin-bearing source skipped; image still maps with path stripped', () => {
  const r = parseObsSceneCollectionText(fix('plugin-bearing.json'))
  assert.equal(r.ok, true)
  assert.ok(r.issues.some((i) => i.code === 'plugin-bearing'))
  assert.equal(r.mapped.sources.some((s) => s.label === 'EvilPlugin'), false)
  const logo = r.mapped.sources.find((s) => s.label === 'Logo')
  assert.ok(logo)
  assert.equal(logo?.kind, 'image')
  assert.equal(logo?.ref, undefined)
  assert.ok(r.issues.some((i) => i.code === 'path-stripped'))
  const blob = JSON.stringify(r)
  assert.equal(blob.toLowerCase().includes('evil.dll'), false)
  assert.equal(blob.includes('C:\\\\Users'), false)
})

test('path-traversal file field never becomes a Live ref', () => {
  const r = parseObsSceneCollectionText(fix('path-traversal.json'))
  assert.equal(r.ok, true)
  const img = r.mapped.sources.find((s) => s.kind === 'image')
  assert.ok(img)
  assert.equal(img?.ref, undefined)
  assert.ok(r.issues.some((i) => i.code === 'path-stripped'))
  assert.equal(JSON.stringify(r.mapped).includes('System32'), false)
  assert.equal(JSON.stringify(r.issues).includes('System32'), false)
})

test('prototype pollution / reserved keys refuse the file', () => {
  const r = parseObsSceneCollectionText(fix('prototype-pollution.json'))
  assert.equal(r.ok, false)
  assert.ok(r.issues.some((i) => i.code === 'reserved-key'))
  assert.deepEqual(r.mapped, { sources: [], scenes: [] })
})

test('malformed / empty / oversize / too-deep / not-object refuse safely', () => {
  assert.equal(parseObsSceneCollectionText('{').ok, false)
  assert.equal(parseObsSceneCollectionText('').issues[0]?.code, 'empty')
  assert.equal(parseObsSceneCollectionText('x'.repeat(OBS_IMPORT_MAX_CHARS + 1)).issues[0]?.code, 'oversize')
  assert.equal(parseObsSceneCollectionJson(null).issues[0]?.code, 'not-object')
  assert.equal(parseObsSceneCollectionJson([]).issues[0]?.code, 'not-object')

  let deep: unknown = { leaf: true }
  for (let i = 0; i < OBS_IMPORT_MAX_DEPTH + 3; i++) deep = { nest: deep }
  const deepR = parseObsSceneCollectionJson({ name: 'D', sources: [], nest: deep })
  // sources:[] is valid shape but depth on nest trips too-deep (or reserved walk)
  assert.equal(deepR.ok, false)
  assert.ok(['too-deep', 'reserved-key'].includes(deepR.issues[0]?.code ?? ''))
})

test('unsupported ffmpeg_source reported; no side-effect fields on mapped set', () => {
  const r = parseObsSceneCollectionJson({
    name: 'Media',
    sources: [
      {
        uuid: 'a',
        id: 'scene',
        versioned_id: 'scene',
        name: 'S',
        settings: { items: [{ name: 'Clip', source_uuid: 'b' }] }
      },
      {
        uuid: 'b',
        id: 'ffmpeg_source',
        versioned_id: 'ffmpeg_source',
        name: 'Clip',
        settings: { local_file: 'C:\\\\media\\\\clip.mp4' }
      }
    ]
  })
  assert.equal(r.ok, true)
  assert.ok(r.issues.some((i) => i.code === 'unsupported-source'))
  assert.equal(r.mapped.sources.length, 0)
  assert.equal(JSON.stringify(r.issues).includes('clip.mp4'), false)
})

test('mergeObsImport appends without overwriting; respects camera cap', () => {
  const current: LiveSceneSet = {
    sources: [
      { id: 'cam-a', kind: 'camera', label: 'A' },
      { id: 'cam-b', kind: 'camera', label: 'B' }
    ],
    scenes: [{ id: 's0', name: 'Existing', layout: { id: 'single' }, sources: ['cam-a'] }]
  }
  const report = parseObsSceneCollectionText(fix('minimal-ok.json'))
  assert.equal(report.ok, true)
  const m = mergeObsImport(current, report)
  assert.equal(m.error, null)
  // Existing 2 cameras remain; imported camera skipped by LIVE_MAX_CAMERAS; text may still add.
  assert.equal(m.set.sources.filter((s) => s.kind === 'camera').length, 2)
  assert.ok(m.set.sources.some((s) => s.kind === 'text'))
  assert.ok(m.set.scenes.some((s) => s.name === 'Main' || s.name === 'Existing'))
  assert.equal(current.scenes.length, 1) // input not mutated
})

test('no network/process markers: parse is pure (report has no file:// or executable paths)', () => {
  const r = parseObsSceneCollectionText(fix('plugin-bearing.json'))
  const blob = JSON.stringify(r)
  assert.equal(/file:\/\//i.test(blob), false)
  assert.equal(/\.dll/i.test(blob), false)
  assert.equal(/alert\(/i.test(blob), false)
})
