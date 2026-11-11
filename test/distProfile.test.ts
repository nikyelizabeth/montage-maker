import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error plain .mjs packaging helper without types
import * as dp from '../scripts/ffmpeg/dist-profile.mjs'
import { resolveBuildProfile } from '../src/shared/exportFormats'

const root = join(import.meta.dirname, '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

test('private profile: package.json build config is used unchanged (vendor/ffmpeg + static fallback)', () => {
  assert.equal(dp.distProfile({}), 'private')
  assert.equal(dp.distProfile({ MM_BUILD_PROFILE: 'internal' }), 'private')
  assert.equal(dp.buildConfigFor(pkg.build, 'private'), pkg.build)
  assert.equal(dp.ffmpegDirFor('private'), 'vendor/ffmpeg')
})

test('public-safe profile: ships vendor/ffmpeg-public-safe, no npm static FFmpeg binaries, profile in metadata', () => {
  assert.equal(dp.distProfile({ MM_BUILD_PROFILE: 'public-safe' }), 'public-safe')
  const before = JSON.stringify(pkg.build)
  const cfg = dp.buildConfigFor(pkg.build, 'public-safe')
  assert.equal(JSON.stringify(pkg.build), before, 'input not mutated')
  const froms = cfg.win.extraResources.map((r: { from: string }) => r.from)
  assert.ok(froms.includes('vendor/ffmpeg-public-safe'))
  assert.ok(!froms.includes('vendor/ffmpeg'))
  for (const ex of dp.STATIC_BINARY_EXCLUDES) assert.ok(cfg.files.includes(ex), ex)
  assert.ok(!cfg.asarUnpack.some((p: string) => /ffmpeg-static|ffprobe-static/.test(p)))
  assert.ok(cfg.asarUnpack.includes('node_modules/sharp/**'), 'other unpack entries kept')
  assert.equal(cfg.extraMetadata.mmBuildProfile, 'public-safe')
  // Everything else (identity, nsis, publish) is unchanged.
  assert.deepEqual(cfg.nsis, pkg.build.nsis)
  assert.deepEqual(cfg.publish, pkg.build.publish)
  assert.equal(cfg.appId, pkg.build.appId)
})

test('public-safe refuses a config with no vendor/ffmpeg resource to swap', () => {
  assert.throws(() => dp.buildConfigFor({ win: { extraResources: [] } }, 'public-safe'), /no "vendor\/ffmpeg"/)
})

test('baked profile: a public-safe bundle stays public-safe without (or against) the env var', () => {
  assert.equal(resolveBuildProfile({}, undefined), 'private')
  assert.equal(resolveBuildProfile({}, 'private'), 'private')
  assert.equal(resolveBuildProfile({}, 'public-safe'), 'public-safe')
  assert.equal(resolveBuildProfile({ MM_BUILD_PROFILE: 'private' }, 'public-safe'), 'public-safe')
  assert.equal(resolveBuildProfile({ MM_BUILD_PROFILE: 'public-safe' }, 'private'), 'public-safe')
})

test('dist.mjs and electron.vite.config wire the profile (gate + bake)', () => {
  const dist = readFileSync(join(root, 'scripts/dist.mjs'), 'utf8')
  assert.match(dist, /buildConfigFor\(pkg\.build, profile\)/)
  assert.match(dist, /audit\.mjs --profile public-safe --os win \$\{dir\}/)
  assert.match(dist, /FORBIDDEN_PUBLIC_SAFE_PATHS/)
  const vite = readFileSync(join(root, 'electron.vite.config.ts'), 'utf8')
  assert.equal((vite.match(/__MM_BUILD_PROFILE__: buildProfile/g) ?? []).length, 2)
})
