/**
 * R12a-pq2-verify cp3: the Combined (music + video) schema is additive.
 * Music is an optional, opaque section; `kinds` is derived, never required. A video-only project stays byte-shape
 * identical (no `music`, no `kinds`), and a combined one round-trips with unknown music fields intact.
 * See docs/architecture/migration-combined-schema.md.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PROJECT_VERSION, newerFileReason, normalizeProject } from '../../src/shared/montage/migrate'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const golden = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(path.join(ROOT, 'test/fixtures/projects-golden', name), 'utf8')) as Record<string, unknown>

const reopen = (p: unknown): ReturnType<typeof normalizeProject> => normalizeProject(JSON.parse(JSON.stringify(p)) as never)

// A music section from a future build: typed fields plus keys this build does not know.
const MUSIC = {
  version: 1,
  tracks: [{ id: 't1', name: 'Lead', futureTrackField: { depth: [1, 2, 3] } }],
  markers: [],
  futureSectionField: 'kept'
}

test('video-only stays video-only: no music, no kinds, no schema bump', () => {
  const raw = golden('v4-current.json')
  assert.equal('music' in raw, false)
  const opened = normalizeProject(raw as never)
  assert.equal(opened.version, PROJECT_VERSION)
  assert.equal('music' in opened, false)
  assert.equal('kinds' in opened, false)
  assert.equal(newerFileReason(opened), null, 'this build may save a video-only project over')
  assert.deepEqual(reopen(opened), opened, 'video-only round-trip is stable')
})

test('adding an optional music section to a video project: kinds derived, video data untouched, round-trip stable', () => {
  const video = normalizeProject(golden('v4-current.json') as never)
  const combined = normalizeProject({ ...video, music: MUSIC } as never)
  assert.equal(combined.version, PROJECT_VERSION, 'additive: PROJECT_VERSION does not change')
  assert.deepEqual(combined.music, MUSIC, 'music kept byte-for-byte, unknown keys included')
  assert.deepEqual(combined.kinds, ['video', 'music'])
  // Everything that is not music/kinds is exactly what the video-only project had.
  const { music: _m, kinds: _k, ...rest } = combined as unknown as Record<string, unknown>
  assert.deepEqual(rest, video as unknown as Record<string, unknown>)
  const again = reopen(combined)
  assert.deepEqual(again, combined, 'combined round-trip is stable')
  assert.equal(JSON.stringify(again.music), JSON.stringify(MUSIC))
})

test('removing the music section returns to a plain video project (no stale kinds)', () => {
  const video = normalizeProject(golden('v4-current.json') as never)
  const combined = normalizeProject({ ...video, music: MUSIC } as never)
  const { music: _m, kinds: _k, ...stripped } = combined as unknown as Record<string, unknown>
  const back = normalizeProject(stripped as never)
  assert.equal('kinds' in back, false)
  assert.deepEqual(back, video)
})

test('an empty music section is not content: no kinds are stored', () => {
  const video = normalizeProject(golden('v4-current.json') as never)
  const opened = normalizeProject({ ...video, music: {} } as never)
  assert.equal('music' in opened, false)
  assert.equal('kinds' in opened, false)
})

test('the unknown-music golden (v4) keeps its music through open and save', () => {
  const raw = golden('v4-unknown-music.json')
  const before = JSON.stringify(raw.music)
  const opened = normalizeProject(raw as never)
  assert.equal(JSON.stringify(opened.music), before)
  assert.equal(JSON.stringify(reopen(opened).music), before)
})
