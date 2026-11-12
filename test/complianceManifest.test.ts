import { test } from 'node:test'
import assert from 'node:assert/strict'
import { APPROVED_BINARY_ROLES, buildManifest, type BinaryInput } from '../scripts/ffmpeg/compliance-manifest'

const npm = { production: 10, problems: [] as string[] }
const bin = (o: Partial<BinaryInput>): BinaryInput => ({ path: 'vendor/ffmpeg/ffmpeg.exe', role: 'ffmpeg', sha256: 'x', bytes: 1, ...o })

test('public-safe: allow-listed encoders only, LGPL build → pass, entries carry licence/patent/permission', () => {
  const m = buildManifest('public-safe', 'win', [bin({ encoders: ['libsvtav1', 'libopus', 'ffv1', 'flac'], buildconf: '--enable-libsvtav1' }), bin({ path: 'ffprobe.exe', role: 'ffprobe' })], npm)
  assert.equal(m.ok, true, m.failures.join('\n'))
  const ff = m.binaries[0]
  assert.equal(ff.licence, 'LGPL')
  assert.equal(ff.distribution, 'approved')
  const svt = ff.encoders!.find((e) => e.name === 'libsvtav1')!
  assert.deepEqual([svt.codec, svt.licence, svt.patent, svt.distribution], ['av1', 'bsd', 'royalty-free', 'allowed'])
  assert.match(m.note, /not legal conclusions/)
  assert.ok(m.evidence.profiles.endsWith('DISTRIBUTION-PROFILES.md'))
})

test('public-safe: GPL build with x264 fails with the encoder list and flags', () => {
  const m = buildManifest('public-safe', 'win', [bin({ encoders: ['libx264', 'libsvtav1', 'a64multi'], buildconf: '--enable-gpl --enable-libx264' })], npm)
  assert.equal(m.ok, false)
  assert.ok(m.failures.some((f) => f.includes('libx264') && f.includes('a64multi') && !f.includes('libsvtav1')))
  assert.ok(m.failures.some((f) => f.includes('--enable-gpl')))
  assert.equal(m.binaries[0].distribution, 'not-approved')
  assert.equal(m.binaries[0].licence, 'GPL')
})

test('public-safe: npm static FFmpeg binary is not an approved binary; private allows it', () => {
  const s = bin({ path: 'node_modules/ffmpeg-static/ffmpeg.exe', role: 'npm-static-ffmpeg', encoders: [] })
  assert.ok(!APPROVED_BINARY_ROLES['public-safe'].includes('npm-static-ffmpeg'))
  const pub = buildManifest('public-safe', 'win', [bin({ encoders: ['flac'], buildconf: '' }), s], npm)
  assert.equal(pub.ok, false)
  assert.match(pub.failures.join('\n'), /npm-static-ffmpeg binary is not approved/)
  const priv = buildManifest('private', 'win', [bin({ encoders: ['libx264', 'a64multi'], buildconf: '--enable-gpl' }), s], npm)
  assert.equal(priv.ok, true, priv.failures.join('\n'))
  assert.equal(priv.binaries[0].encoders!.find((e) => e.name === 'a64multi')!.distribution, 'private-only')
})

test('missing FFmpeg, probe errors and npm licence problems fail', () => {
  assert.equal(buildManifest('private', 'win', [], npm).ok, false)
  assert.equal(buildManifest('private', 'win', [bin({ error: 'missing', sha256: null })], npm).ok, false)
  assert.equal(buildManifest('private', 'win', [bin({ encoders: [] })], { production: 1, problems: ['x@1: GPL-3.0'] }).ok, false)
})
