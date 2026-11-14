import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
// @ts-ignore plain ESM helper
import { parseCheckTag, classifyCheckFile, formatCheckTagLine } from '../scripts/maintenance/lib.mjs'

const checksDir = path.join(process.cwd(), 'planning', 'app', 'checks')

test('every planning/app/checks/*.mjs has a // check: registry tag', () => {
  assert.ok(existsSync(checksDir), 'checks dir missing')
  const missing: string[] = []
  const bad: string[] = []
  for (const name of readdirSync(checksDir)) {
    if (!name.endsWith('.mjs')) continue
    const text = readFileSync(path.join(checksDir, name), 'utf8')
    const tag = parseCheckTag(text)
    if (!tag) missing.push(name)
    else if (!['smoke', 'regression', 'oneoff'].includes(tag.kind)) bad.push(name)
  }
  assert.deepEqual(missing, [], `untagged check files: ${missing.join(', ')}`)
  assert.deepEqual(bad, [], `bad kind in: ${bad.join(', ')}`)
})

test('parseCheckTag + classifyCheckFile cover the obvious cases', () => {
  assert.deepEqual(parseCheckTag('// check: smoke owner=x retire-after=never\n'), { kind: 'smoke', owner: 'x', retireAfter: 'never' })
  assert.equal(parseCheckTag('// no tag\n'), null)
  const qa = classifyCheckFile('qa-ui-harness.mjs')
  assert.equal(qa.kind, 'regression')
  assert.equal(qa.confidence, 'certain')
  const shot = classifyCheckFile('ux-home-compact-shot.mjs')
  assert.equal(shot.kind, 'oneoff')
  assert.match(formatCheckTagLine(shot), /^\/\/ check: oneoff /)
  const ver = classifyCheckFile('162-qa-run.mjs')
  assert.equal(ver.retireAfter, '1.6.2')
})
