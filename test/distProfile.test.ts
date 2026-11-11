import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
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

test('post-package scan finds static FFmpeg binaries packed inside app.asar (not only unpacked)', () => {
  const listing = [
    '\\node_modules\\ffmpeg-static\\index.js',
    '\\node_modules\\ffmpeg-static\\ffmpeg.exe',
    '\\node_modules\\ffprobe-static\\index.js',
    '\\node_modules\\ffprobe-static\\bin\\win32\\x64\\ffprobe.exe',
    '\\out\\main\\index.js'
  ]
  assert.deepEqual(dp.leakedAsarBinaries(listing), ['/node_modules/ffmpeg-static/ffmpeg.exe', '/node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe'])
  assert.deepEqual(dp.leakedAsarBinaries(['/node_modules/ffmpeg-static/index.js', '/node_modules/ffprobe-static/index.js']), [])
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

test('hardware cache key: public-safe never reuses a private cache; private key unchanged from before profiles', async () => {
  process.env.MM_STUB_USERDATA ??= mkdtempSync(join(tmpdir(), 'mm-hwkey-'))
  const { hardwareCacheKey } = await import('../src/main/hardware')
  const gpus = [{ name: 'GPU', vendorId: '10de', deviceId: '1', driverVersion: '1', status: 'ok' }] as unknown as Parameters<typeof hardwareCacheKey>[2]
  const priv = hardwareCacheKey('7.1', ['b', 'a'], gpus, 'private')
  const legacy = createHash('sha1').update(JSON.stringify(['7.1', ['a', 'b'], [['GPU', '10de', '1', '1', 'ok']]])).digest('hex')
  assert.equal(priv, legacy)
  assert.notEqual(hardwareCacheKey('7.1', ['b', 'a'], gpus, 'public-safe'), priv)
})

test('encoder list from probe/cache: null, empty or old cache (no list) trusts the profile; a list without SVT-AV1 picks libaom', async () => {
  process.env.MM_STUB_USERDATA ??= mkdtempSync(join(tmpdir(), 'mm-hwkey-'))
  const { applyEncoderList, ffmpegEncoders } = await import('../src/main/hardware')
  const { getAv1CpuEncoder, setAv1CpuEncoder } = await import('../src/main/encoderArgs')
  const before = getAv1CpuEncoder()
  try {
    for (const list of [null, undefined, []]) {
      applyEncoderList(list)
      assert.equal(ffmpegEncoders(), null)
      assert.equal(getAv1CpuEncoder(), 'libsvtav1')
    }
    applyEncoderList(['libx264', 'libaom-av1'])
    assert.equal(getAv1CpuEncoder(), 'libaom-av1')
    assert.ok(ffmpegEncoders()?.has('libx264'))
  } finally {
    applyEncoderList(null)
    setAv1CpuEncoder(before)
  }
})

test('dist.mjs and electron.vite.config wire the profile (gate + bake)', () => {
  const dist = readFileSync(join(root, 'scripts/dist.mjs'), 'utf8')
  assert.match(dist, /buildConfigFor\(pkg\.build, profile\)/)
  assert.match(dist, /audit\.mjs --profile public-safe --os win \$\{dir\}/)
  assert.match(dist, /FORBIDDEN_PUBLIC_SAFE_PATHS/)
  const vite = readFileSync(join(root, 'electron.vite.config.ts'), 'utf8')
  assert.equal((vite.match(/__MM_BUILD_PROFILE__: buildProfile/g) ?? []).length, 2)
})
