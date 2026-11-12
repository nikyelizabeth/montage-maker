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
  // DAW-E2: mm-plugin-scanner.exe links the VST3 SDK (MIT): copyright + permission notice and the trademark line ship
  // (docs/legal/VST3-NOTICES.md section 2).
  const vst = NOTICES.find((n) => n.name === 'Steinberg VST 3 SDK')
  assert.ok(vst)
  assert.match(vst.licence, /Copyright \(c\) 2025, Steinberg Media Technologies GmbH/)
  assert.match(vst.licence, /The above copyright notice and this permission notice shall be included/)
  assert.match(vst.use, /VST is a registered trademark of Steinberg Media Technologies GmbH/)
})
