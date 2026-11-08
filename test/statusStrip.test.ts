import test from 'node:test'
import assert from 'node:assert/strict'
import { cpuPercent, cpuText, diskLow, diskText, saveText, STRIP_HINTS } from '../src/shared/statusStrip'

test('cpuPercent: needs an interval, clamps, ignores bad samples', () => {
  assert.equal(cpuPercent(null, { idle: 10, total: 100 }), null)
  assert.equal(cpuPercent({ idle: 0, total: 0 }, { idle: 75, total: 100 }), 25)
  assert.equal(cpuPercent({ idle: 50, total: 100 }, { idle: 50, total: 100 }), null)
  assert.equal(cpuPercent({ idle: 50, total: 100 }, { idle: 40, total: 200 }), null)
  assert.equal(cpuText(null), 'CPU …')
  assert.equal(cpuText(25), 'CPU 25%')
})

test('diskText and diskLow', () => {
  const GB = 1024 ** 3
  assert.equal(diskText(null), 'Disk …')
  assert.equal(diskText(250 * GB), 'Disk 250 GB free')
  assert.equal(diskText(12.34 * GB), 'Disk 12.3 GB free')
  assert.equal(diskText(512 * 1024 ** 2), 'Disk 512 MB free')
  assert.equal(diskLow(1 * GB), true)
  assert.equal(diskLow(5 * GB), false)
  assert.equal(diskLow(null), false)
})

test('saveText and hints', () => {
  assert.equal(saveText('saved', true), 'Saved (autosave on)')
  assert.equal(saveText('unsaved', false), 'Unsaved changes')
  assert.equal(saveText('saving', true), 'Saving…')
  assert.deepEqual(STRIP_HINTS.map((h) => h.keys), ['Ctrl+K', '?'])
})
