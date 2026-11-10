import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NOTICES, NOTICE_PACKAGES } from '../src/shared/notices'

test('every shipped dependency has a third-party notice', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const names = new Set(NOTICES.map((n) => n.name))
  const shipped = [...Object.keys(pkg.dependencies), 'electron', 'react', 'react-dom']
  for (const dep of shipped) {
    const n = NOTICE_PACKAGES[dep]
    assert.ok(n, `no notice mapping for ${dep}`)
    assert.ok(names.has(n), `notice "${n}" missing for ${dep}`)
  }
  for (const n of NOTICES) assert.ok(n.licence && n.source && n.use, n.name)
})

test('JUCE notice text is present and the existing notices are kept', () => {
  const j = NOTICES.find((n) => n.name === 'JUCE')
  assert.ok(j)
  assert.match(j.use, /Built with JUCE/)
  assert.match(j.licence, /JUCE 9 End User Licence/)
  assert.match(j.source, /juce\.com/)
  assert.ok(NOTICES.some((n) => n.name === 'ffmpeg-static'))
  const ff = NOTICES.find((n) => n.name === 'FFmpeg')
  assert.ok(ff)
  assert.match(ff.use, /Self-built ffmpeg\.exe and ffprobe\.exe/)
  assert.match(ff.licence, /GPL-3\.0-or-later/)
  assert.match(ff.source, /Corresponding source archive|FFMPEG-COMPLIANCE/)
  // no VST3 code ships yet (plugin hosting is 1.6.8), so no VST3 SDK notice
  assert.ok(!NOTICES.some((n) => /VST/.test(n.name)))
})
