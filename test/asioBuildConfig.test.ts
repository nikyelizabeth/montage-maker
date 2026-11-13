// DAW-ASIO1: the default native build never enables ASIO, the opt-in needs env + the owner's SDK path, and no Steinberg
// ASIO SDK file is ever tracked (proprietary agreement; planning/legal/ASIO-STATUS.md).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
// @ts-expect-error plain .mjs script
import { asioCmakeArgs } from '../scripts/native-asio-config.mjs'

const cmake = fs.readFileSync('native/audio-service/CMakeLists.txt', 'utf8')
const sdk = path.resolve('C:/sdk/common')
const hasSdk = (p: string) => p === path.join(sdk, 'asio.h') || p === path.join(sdk, 'iasiodrv.h')

test('asio config: default and malformed env give an explicit OFF', () => {
  for (const env of [{}, { MM_ENABLE_ASIO: '' }, { MM_ENABLE_ASIO: '0' }, { MM_ENABLE_ASIO: 'true' }, { MM_ASIO_SDK_DIR: sdk }]) {
    const r = asioCmakeArgs(env, 'win32', hasSdk)
    assert.equal(r.enabled, false)
    assert.equal(r.error, undefined)
    assert.deepEqual(r.args, ['-DMM_ENABLE_ASIO=OFF', '-DMM_ASIO_SDK_DIR='])
  }
})

test('asio config: opt-in needs Windows and an SDK common folder with asio.h + iasiodrv.h', () => {
  assert.match(asioCmakeArgs({ MM_ENABLE_ASIO: '1' }, 'win32', hasSdk).error, /needs MM_ASIO_SDK_DIR/)
  assert.match(asioCmakeArgs({ MM_ENABLE_ASIO: '1', MM_ASIO_SDK_DIR: 'C:/elsewhere' }, 'win32', hasSdk).error, /no asio\.h/)
  assert.match(asioCmakeArgs({ MM_ENABLE_ASIO: '1', MM_ASIO_SDK_DIR: sdk }, 'linux', hasSdk).error, /Windows only/)
  for (const bad of [asioCmakeArgs({ MM_ENABLE_ASIO: '1' }, 'win32', hasSdk), asioCmakeArgs({ MM_ENABLE_ASIO: '1', MM_ASIO_SDK_DIR: sdk }, 'linux', hasSdk)]) {
    assert.equal(bad.enabled, false)
    assert.ok(bad.args.includes('-DMM_ENABLE_ASIO=OFF'))
  }
  const ok = asioCmakeArgs({ MM_ENABLE_ASIO: '1', MM_ASIO_SDK_DIR: sdk }, 'win32', hasSdk)
  assert.equal(ok.enabled, true)
  assert.equal(ok.error, undefined)
  assert.deepEqual(ok.args, ['-DMM_ENABLE_ASIO=ON', `-DMM_ASIO_SDK_DIR=${sdk.split(path.sep).join('/')}`])
})

test('CMakeLists: ASIO is OFF by default, uses the external SDK only, never a literal JUCE_ASIO=1', () => {
  assert.match(cmake, /option\(MM_ENABLE_ASIO\s+"[^"]*"\s+OFF\)/)
  assert.match(cmake, /set\(MM_JUCE_ASIO 0\)/)
  assert.match(cmake, /JUCE_ASIO=\$\{MM_JUCE_ASIO\}/)
  assert.match(cmake, /JUCE_ASIO_USE_EXTERNAL_SDK=1/)
  // release-auto.ps1 refuses a release when CMakeLists.txt contains JUCE_ASIO=1 (same regex).
  assert.doesNotMatch(cmake, /JUCE_ASIO\s*=\s*1/)
  // WASAPI stays on.
  assert.match(cmake, /JUCE_WASAPI=1/)
})

test('build-native passes the ASIO args to every configure and keys the fast path on them', () => {
  const script = fs.readFileSync('scripts/build-native.mjs', 'utf8')
  const configures = script.match(/run\(\['-S'[^\n]*/g) ?? []
  assert.equal(configures.length, 2)
  for (const line of configures) assert.match(line, /\.\.\.asio\.args/)
  assert.match(script, /readFileSync\(stamp, 'utf8'\) === stampText/)
})

test('build-native can reproduce the release build: separate build dir and forced ASIO off', () => {
  const script = fs.readFileSync('scripts/build-native.mjs', 'utf8')
  // Default build dir unchanged; MM_NATIVE_BUILD_DIR / --build-dir only override it.
  assert.match(script, /--build-dir=/)
  assert.match(script, /MM_NATIVE_BUILD_DIR/)
  assert.match(script, /\|\| `\$\{source\}\/build`/)
  // --asio-off clears MM_ENABLE_ASIO before asioCmakeArgs, which then yields MM_ENABLE_ASIO=OFF.
  assert.match(script, /'--asio-off'\) \? \{ \.\.\.process\.env, MM_ENABLE_ASIO: '' \}/)
})

test('build-native retries a compiler out-of-heap failure once with capped parallelism (R-1.6.10 fresh build)', () => {
  const script = fs.readFileSync('scripts/build-native.mjs', 'utf8')
  assert.match(script, /C1060/)
  assert.match(script, /_CL_: `\$\{process\.env\._CL_ \?\? ''\} \/MP\$\{n\}`/)
  assert.match(script, /capped\(2\)/)
  // Both the quick and the configured path build through the retrying helper.
  assert.equal((script.match(/buildRelease\(\)/g) ?? []).length, 2)
  assert.doesNotMatch(script, /run\(\['--build', build, '--config', 'Release'\]\), 'native build'/)
})

test('no Steinberg ASIO SDK file is tracked (only JUCE\'s own dual-licensed bundled copy, never compiled)', () => {
  const r = spawnSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true })
  assert.equal(r.status, 0, r.stderr)
  const juceBundled = 'native/third_party/JUCE/modules/juce_audio_devices/native/asio/'
  const sdkNames = new Set(['asio.h', 'iasiodrv.h', 'asio.cpp', 'asiodrivers.cpp', 'asiodrivers.h', 'asiolist.cpp', 'asiodrvr.h'])
  const tracked = r.stdout.split('\0').filter(Boolean)
  const offenders = tracked.filter((f) =>
    (sdkNames.has(path.posix.basename(f).toLowerCase()) && !f.startsWith(juceBundled)) || /(^|\/)(asiosdk[^/]*|ASIO-SDK[^/]*)\//i.test(f))
  assert.deepEqual(offenders, [])
})

test('.gitignore guards the SDK folders', () => {
  const ignore = fs.readFileSync('.gitignore', 'utf8').split(/\r?\n/)
  for (const rule of ['asiosdk*/', 'native/third_party/asiosdk*/', 'native/third_party/ASIO-SDK*/']) assert.ok(ignore.includes(rule), rule)
})
