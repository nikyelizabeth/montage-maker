// Smoke validation for demo-projects build + populated surface list.
//   node --import ./test/ts-hooks.mjs --test test/fixtures/demo-projects/validate.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { populatedVisualCount, POPULATED_SURFACES } from '../../../scripts/qa-ui/populated-surfaces.mjs'

test('populated surface list covers home, video steps 1–5, music views, music video', () => {
  const ids = POPULATED_SURFACES.map((s) => s.id)
  assert.deepEqual(ids, [
    'home',
    'video-step1', 'video-step2', 'video-step3', 'video-step4', 'video-step5',
    'music-arrange', 'music-mix', 'music-edit',
    'music-video'
  ])
  assert.equal(populatedVisualCount(), 8 * 10 * 2)
})

test('demo-projects build: ≥20 mixed video items and 8–14 music tracks', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'mm-demo-projects-test-'))
  const r = spawnSync(process.execPath, ['--import', './test/ts-hooks.mjs', 'test/fixtures/demo-projects/build.mjs', '--out', out], {
    encoding: 'utf8', cwd: process.cwd(), windowsHide: true, maxBuffer: 1 << 26
  })
  assert.equal(r.status, 0, r.stderr || r.stdout)
  const manifest = JSON.parse(readFileSync(path.join(out, 'manifest.json'), 'utf8'))
  assert.ok(manifest.counts.videoMixedItems >= 20, JSON.stringify(manifest.counts))
  assert.ok(manifest.counts.musicTracks >= 8 && manifest.counts.musicTracks <= 14, JSON.stringify(manifest.counts))
  assert.ok(manifest.counts.musicAutomation >= 1)
  assert.ok(manifest.counts.musicMarkers >= 1)
  const song = JSON.parse(readFileSync(manifest.projects.song, 'utf8'))
  assert.ok(song.music.tracks.some((t) => t.type === 'aux'), 'aux/send return present')
  assert.ok(song.music.tracks.some((t) => (t.sends?.length ?? 0) > 0), 'sends present')
})
