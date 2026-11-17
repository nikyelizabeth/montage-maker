/**
 * R13-combined-model: the Combined (music + video) project model over the whole golden corpus.
 * Checkpoint 1: every stored version opens, music stays optional/opaque, nothing is bumped or required.
 * Checkpoint 2: a video-only project round-trips unchanged and its playback decision never starts the audio service.
 * Backup-before-rewrite and kill-mid-migrate recovery are covered by test/foundations/projectCompatibility.test.ts;
 * the additive shape by test/foundations/migration-combined-additive.test.ts; contract in
 * docs/architecture/migration-combined-schema.md.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PROJECT_VERSION, newerFileReason, normalizeProject } from '../src/shared/montage/migrate'
import { kindsOf } from '../src/shared/projectKind'
import { decideAuthority, type PlaybackKind } from '../src/shared/music/transportAuthority'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/projects-golden')
const goldens = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()
const load = (f: string): Record<string, unknown> => JSON.parse(readFileSync(path.join(DIR, f), 'utf8')) as Record<string, unknown>
const reopen = (p: unknown): ReturnType<typeof normalizeProject> => normalizeProject(JSON.parse(JSON.stringify(p)) as never)

/** What the playback layer would be told for an opened project (kinds is derived; absent means video). */
const playbackKind = (p: { kinds?: readonly ('video' | 'music')[] }): PlaybackKind => {
  const k = kindsOf(p)
  return k.includes('music') ? (k.includes('video') ? 'combined' : 'music') : 'video-only'
}

test('corpus: every golden opens at the current version and re-opens identically', () => {
  assert.ok(goldens.length >= 5, 'the corpus is present')
  for (const f of goldens) {
    const opened = normalizeProject(load(f) as never)
    assert.equal(opened.version, PROJECT_VERSION, f)
    assert.equal(newerFileReason(opened), null, `${f}: this build may save it`)
    assert.deepEqual(reopen(opened), opened, `${f}: round-trip is stable`)
  }
})

test('corpus: only files that carry music get music/kinds; legacy video files gain neither', () => {
  for (const f of goldens) {
    const raw = load(f)
    const opened = normalizeProject(raw as never) as unknown as Record<string, unknown>
    const hadMusic = !!raw.music && Object.keys(raw.music as object).length > 0
    assert.equal('music' in opened, hadMusic, `${f}: music present only if it was stored`)
    assert.equal('kinds' in opened, hadMusic, `${f}: kinds derived only from music content`)
  }
})

test('video-only goldens never ask for the audio service, even if the service is idle', () => {
  for (const f of goldens) {
    const opened = normalizeProject(load(f) as never)
    if ('music' in opened) continue
    assert.equal(playbackKind(opened), 'video-only', f)
    for (const service of ['idle', 'starting', 'ready', 'unavailable', 'stopped'] as const) {
      const a = decideAuthority({ kind: playbackKind(opened), service, device: 'none' })
      assert.equal(a.startService, false, `${f}/${service}`)
      assert.equal(a.master, 'preview-clock')
      assert.equal(a.notice, null)
    }
  }
})

test('a combined project does start the service when idle (the gate is content, not a flag)', () => {
  const video = normalizeProject(load('v4-current.json') as never)
  const combined = normalizeProject({ ...video, music: { version: 1, tracks: [{ id: 't1', name: 'Lead' }], markers: [] } } as never)
  assert.equal(playbackKind(combined), 'combined')
  assert.equal(decideAuthority({ kind: 'combined', service: 'idle', device: 'none' }).startService, true)
})
