import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCueTime } from '../src/renderer/src/components/music/PostCueSheetPanel'
import { COMMANDS } from '../src/shared/commands'
import { LABS_FLAGS } from '../src/shared/flags'

test('cue times: m:ss.mmm, h:mm:ss, plain seconds; anything else is refused', () => {
  assert.equal(parseCueTime('1:02.500'), 62.5)
  assert.equal(parseCueTime('1:02:03.5'), 3723.5)
  assert.equal(parseCueTime(' 12 '), 12)
  for (const bad of ['', 'a', '1:2:3:4', '-1', '1:-2', '1e3', '99999999']) assert.equal(parseCueTime(bad), null, bad)
})

test('the command is registered, Tools-menu scoped to the music studios and behind its own Labs flag', () => {
  const c = COMMANDS.find((x) => x.id === 'music.postCueSheet')
  assert.ok(c)
  assert.ok(c!.needs?.includes('studio:music+combined'))
  assert.ok(c!.needs?.includes('project-writable'))
  const f = LABS_FLAGS.find((x) => x.id === 'labs.postCueSheet')
  assert.equal(f?.defaultEnabled, false)
})
