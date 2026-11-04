import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { normalizeStudios } from '../src/shared/layoutPrefs'
import { normalizeProject } from '../src/shared/montage/migrate'
import { hubRecents, hubTiles } from '../src/shared/startup'
import { parseWorkspaceMode, switchMode } from '../src/shared/workspaceMode'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const item = (i: number): MediaItem => ({
  id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 2, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: []
})
const music = { tracks: [{ id: 't1', notes: [60, 62], plugin: { state: 'AAEC/w==' }, automation: [[0, 0.5]] }] }

test('Library store: a rejected snapshot read is not shown as an empty (decoy) Library', () => {
  const src = readFileSync(path.join(process.cwd(), 'src', 'renderer', 'src', 'store', 'library.ts'), 'utf8')
  assert.match(src, /failed = true/)
  assert.match(src, /if \(failed\) break/)
})

// 1) Old project save round trip: every file version loads, saves, loads again with nothing changed.
for (const version of [1, 2, 3, 4]) {
  test(`version ${version} project: load -> save -> load is stable and keeps media, audio, seed and music`, () => {
    const raw = {
      version, media: [item(0), item(1)], audio: [], panels: [], seed: 42, render: DEFAULT_RENDER_SETTINGS,
      ...(version === 4 ? { music } : {})
    } as never
    const first = normalizeProject(raw)
    const saved = JSON.stringify(first)
    const second = normalizeProject(JSON.parse(saved))
    // Allowed to differ from the old file: version (upgraded to 4) and the generated arrangement/kinds. Nothing after that.
    assert.equal(JSON.stringify(second), saved)
    assert.equal(first.version, 4)
    assert.equal(first.seed, 42)
    assert.deepEqual(first.media.map((m) => m.path), ['C:/lib/0.mp4', 'C:/lib/1.mp4'])
    if (version === 4) assert.deepEqual(first.music, music)
    else assert.equal(first.music, undefined)
  })
}

// 2) Hand-edited studios / workspaceMode values: invalid -> safe default, never a throw.
test('hand-edited workspaceMode values fall back to Video Studio', () => {
  for (const bad of [undefined, null, 0, 1, '', 'Music', 'MUSIC', 'daw', {}, [], ['music'], true, NaN]) {
    assert.equal(parseWorkspaceMode(bad), 'video')
  }
  assert.equal(parseWorkspaceMode('music'), 'music')
  assert.equal(switchMode('video', parseWorkspaceMode('music'), { musicStudio: false }), 'video')
})

test('hand-edited studios values are dropped or repaired without a crash', () => {
  for (const bad of [null, 0, 'x', [], true, { video: null }, { video: 5 }, { nope: { mode: 'quick' } }, { music: 'a' }]) {
    const out = normalizeStudios(bad as never)
    assert.equal(out, undefined)
  }
  const out = normalizeStudios({
    video: { mode: 'weird', quick: { left: 'wide', right: NaN, bottom: 99999 }, advanced: null, detached: 'x' },
    bogus: { mode: 'advanced' }
  } as never)
  assert.ok(out && out.video)
  assert.equal(out.video.mode, 'quick')
  assert.equal(Object.keys(out).length, 1)
  for (const v of [out.video.quick.left, out.video.quick.right, out.video.quick.bottom]) assert.ok(Number.isFinite(v) && v >= 120 && v <= 2000)
  assert.equal(out.video.detached, undefined)
})

// 3) Locked / hidden / decoy never on Home.
test('Home lists only fixed tools and the profile recents; nothing from locked, hidden or decoy areas', () => {
  for (const flags of [{ musicStudio: false }, { musicStudio: true }]) {
    const text = JSON.stringify(hubTiles(flags)).toLowerCase()
    for (const w of ['locked', 'hidden', 'decoy', 'protected', 'private', 'vault', 'secret']) assert.ok(!text.includes(w), w)
  }
  assert.deepEqual(hubRecents(['a.mmproj', 'a.mmproj', '', 5 as never, null as never, 'b.mmproj']), ['a.mmproj', 'b.mmproj'])
  assert.equal(hubRecents(Array.from({ length: 20 }, (_, i) => `f${i}`)).length, 6)
  const src = readFileSync(path.join('src', 'renderer', 'src', 'components', 'HubView.tsx'), 'utf8')
  assert.ok(!/decoy|vault|hiddenArea|lockedArea|protectedMedia/i.test(src))
})

// 4) Feature-inventory file references resolve.
test('feature-inventory.csv: every docs/src/test file it names exists', () => {
  const csv = readFileSync(path.join('docs', 'roadmap', 'feature-inventory.csv'), 'utf8')
  const refs = new Set(csv.match(/\b(?:docs|src|test)\/[A-Za-z0-9_.\-/]*[A-Za-z0-9_]\.(?:md|txt|ts|tsx|mjs|csv|json)\b/g) ?? [])
  assert.ok(refs.size > 0)
  const missing = [...refs].filter((r) => !existsSync(r))
  assert.deepEqual(missing, [])
})
