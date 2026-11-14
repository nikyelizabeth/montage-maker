// LGPL notices for the public-safe FFmpeg: the texts travel next to ffmpeg.exe in the package, About shows the LGPL
// text, and the release gate refuses a package without them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { NOTICES, noticesFor } from '../src/shared/notices'
import { FFMPEG_LGPL3_TEXT } from '../src/renderer/src/components/LegalFfmpegLicence'
// @ts-expect-error untyped .mjs build script
import { NOTICE_FILES, ffmpegSourceDir, noticeText } from '../scripts/ffmpeg/notices.mjs'
// @ts-expect-error untyped .mjs build script
import { releaseGate } from '../scripts/ffmpeg/release-gate.mjs'
// @ts-expect-error untyped .mjs build script
import { PUBLIC_SAFE_FFMPEG_DIR, buildConfigFor } from '../scripts/ffmpeg/dist-profile.mjs'

const root = path.join(import.meta.dirname, '..')

test('About text: the LGPL-3.0 text is the FFmpeg tree copy, verbatim', () => {
  assert.match(FFMPEG_LGPL3_TEXT, /^\s*GNU LESSER GENERAL PUBLIC LICENSE\s+Version 3, 29 June 2007/)
  assert.match(FFMPEG_LGPL3_TEXT, /incorporates\s+the terms and conditions of version 3 of the GNU General Public\s+License/)
  const src = path.join(ffmpegSourceDir(), 'COPYING.LGPLv3')
  if (existsSync(src)) assert.equal(FFMPEG_LGPL3_TEXT, readFileSync(src, 'utf8').replace(/\r\n/g, '\n'))
})

test('notices: private unchanged; public-safe names the LGPL build and where the texts are', () => {
  assert.deepEqual(noticesFor('private'), NOTICES)
  const pub = noticesFor('public-safe')
  assert.equal(pub.length, NOTICES.length)
  const ff = pub.find((n) => n.name === 'FFmpeg')!
  assert.match(ff.licence, /^LGPL-3\.0-or-later/)
  assert.match(ff.licence, /LICENSE-LGPL-3\.0\.txt and LICENSE-GPL-3\.0\.txt/)
  assert.match(ff.source, /[Cc]orresponding source/)
  for (const n of pub) assert.doesNotMatch(`${n.use} ${n.licence}`, /--enable-gpl --enable-version3|runs? the self-built ffmpeg\.exe 6\.1\.1-montage-mirage \(GPL\)/)
})

test('NOTICE-FFmpeg.txt: version, LGPL, source offer, replaceability and the configure flags', () => {
  const t = noticeText({ version: '6.1.1', buildconf: '  configuration:\n    --enable-version3\n    --enable-mediafoundation\n' })
  for (const re of [/FFmpeg 6\.1\.1/, /LGPL-3\.0-or-later/, /corresponding-source/, /replace ffmpeg\.exe/, /--enable-mediafoundation/]) assert.match(t, re)
})

test('release gate refuses a package without the licence notices', () => {
  const ok = { encoders: ['h264_mf', 'aac_mf', 'libopus'], buildconf: '--enable-version3', sourceArchives: ['ffmpeg-corresponding-source.tar.gz'] }
  assert.equal(releaseGate(ok).ok, true)
  const r = releaseGate({ ...ok, noticeFiles: ['ffmpeg.exe', 'ffprobe.exe', 'NOTICE-FFmpeg.txt'] })
  assert.equal(r.ok, false)
  assert.ok(r.problems.some((p: string) => p.includes('LICENSE-LGPL-3.0.txt')))
})

test('packaged resources: the public-safe FFmpeg folder ships whole (notices included) as resources/ffmpeg', () => {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  const entry = buildConfigFor(pkg.build, 'public-safe').win.extraResources.find((e: { to: string }) => e.to === 'ffmpeg')
  assert.equal(entry.from, PUBLIC_SAFE_FFMPEG_DIR)
  // The filter only drops README.md, so every notice file goes with the programs.
  for (const f of NOTICE_FILES) for (const rule of entry.filter ?? []) if (rule.startsWith('!')) assert.notEqual(rule.slice(1), f)
  const staged = path.join(root, PUBLIC_SAFE_FFMPEG_DIR)
  if (existsSync(path.join(staged, 'ffmpeg.exe')) && existsSync(path.join(staged, NOTICE_FILES[2]))) {
    for (const f of NOTICE_FILES) assert.ok(existsSync(path.join(staged, f)), f)
    assert.match(readFileSync(path.join(staged, NOTICE_FILES[2]), 'utf8'), /--enable-mediafoundation/)
  }
})
