// The public-safe FFmpeg release gate (scripts/ffmpeg/release-gate.mjs): refuses GPL/nonfree/x264/x265 builds, encoders
// off the allow-list, a missing Windows H.264/AAC encoder, packaged npm static binaries and a missing source archive.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowedEncoders } from '../src/shared/codecBackends'
// @ts-expect-error plain .mjs build helper without types
import { releaseGate } from '../scripts/ffmpeg/release-gate.mjs'

const GOOD = {
  encoders: allowedEncoders('public-safe', 'win'),
  buildconf: 'configuration: --enable-version3 --enable-mediafoundation --disable-encoders',
  leaked: [],
  sourceArchives: ['ffmpeg-8.0-montage-mirage-corresponding-source.tar.gz'],
  releaseAssets: ['Montage-Maker-Setup.exe', 'ffmpeg-8.0-montage-mirage-corresponding-source.tar.gz']
}

test('a clean public-safe package passes', () => {
  assert.deepEqual(releaseGate(GOOD), { ok: true, problems: [] })
})

test('GPL / nonfree / x264 / x265 in buildconf refuse the release', () => {
  for (const flag of ['--enable-gpl', '--enable-nonfree', '--enable-libx264', '--enable-libx265']) {
    const r = releaseGate({ ...GOOD, buildconf: `${GOOD.buildconf} ${flag}` })
    assert.equal(r.ok, false, flag)
  }
})

test('a disallowed encoder, or no h264_mf / aac_mf, refuses the release', () => {
  assert.match(releaseGate({ ...GOOD, encoders: [...GOOD.encoders, 'libx264'] }).problems.join(), /not allowed.*libx264/)
  for (const e of ['h264_mf', 'aac_mf']) assert.match(releaseGate({ ...GOOD, encoders: GOOD.encoders.filter((x: string) => x !== e) }).problems.join(), new RegExp(`missing: ${e}`))
})

test('packaged ffmpeg-static or a missing source archive refuses the release', () => {
  assert.equal(releaseGate({ ...GOOD, leaked: ['app.asar/node_modules/ffmpeg-static/ffmpeg.exe'] }).ok, false)
  assert.equal(releaseGate({ ...GOOD, sourceArchives: [] }).ok, false)
  assert.match(releaseGate({ ...GOOD, releaseAssets: ['Montage-Maker-Setup.exe'] }).problems.join(), /not attached to the draft release/)
  // Assets not checked (null): the local archive is enough.
  assert.equal(releaseGate({ ...GOOD, releaseAssets: null }).ok, true)
})
