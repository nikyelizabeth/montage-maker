import test from 'node:test'
import assert from 'node:assert/strict'
import { APP_COMMAND_IDS } from '../src/renderer/src/store/menuItems.ts'
import { commandById } from '../src/shared/commands.ts'

// IMG-core-d: the Image page commands had handlers in App.tsx but were missing from APP_COMMAND_IDS, so the Image tab and
// "Edit in Image Studio" did nothing (found by the real-input harness check).
test('Image Studio commands are bound by App (listed in APP_COMMAND_IDS)', () => {
  for (const id of ['workspace.image', 'image.editIn']) {
    assert.ok(commandById(id), `${id} is a registered command`)
    assert.ok(APP_COMMAND_IDS.includes(id), `${id} has an App binding`)
  }
})
