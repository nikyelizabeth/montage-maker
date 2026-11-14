import assert from 'node:assert/strict'
import test from 'node:test'
import { stubDialogsForTests, type DialogLike } from '../src/main/testDialogs'

function fake(): { dialog: DialogLike; shown: string[] } {
  const shown: string[] = []
  const boom = (n: string) => (): never => {
    shown.push(n)
    throw new Error(`native ${n} shown`)
  }
  const dialog: DialogLike = {
    showMessageBox: boom('showMessageBox') as never,
    showMessageBoxSync: boom('showMessageBoxSync') as never,
    showErrorBox: boom('showErrorBox') as never,
    showOpenDialog: boom('showOpenDialog') as never,
    showSaveDialog: boom('showSaveDialog') as never
  }
  return { dialog, shown }
}

test('under test hooks message boxes resolve at once with the cancel/default button and are logged', async () => {
  const { dialog, shown } = fake()
  const log: string[] = []
  stubDialogsForTests(dialog, (l) => log.push(l))
  // The Browser safety notice: no parent, single "Got it" button.
  const r = (await dialog.showMessageBox({ title: 'Browser safety', buttons: ['Got it'], defaultId: 0 })) as { response: number }
  assert.equal(r.response, 0)
  // Parented call with a cancel button.
  const r2 = (await dialog.showMessageBox({}, { title: 'Work', buttons: ['Quit', 'Cancel'], defaultId: 0, cancelId: 1 })) as { response: number }
  assert.equal(r2.response, 1)
  assert.equal(dialog.showMessageBoxSync({ title: 'Sync', cancelId: 2 }), 2)
  dialog.showErrorBox('Boom', 'x')
  assert.deepEqual(log, ['testDialog:Browser safety', 'testDialog:Work', 'testDialog:Sync', 'testDialog:Boom'])
  assert.deepEqual(shown, [])
})

test('under test hooks pickers answer canceled and never open natively', async () => {
  const { dialog, shown } = fake()
  const log: string[] = []
  stubDialogsForTests(dialog, (l) => log.push(l))
  assert.deepEqual(await dialog.showOpenDialog({}, { title: 'Pick' }), { canceled: true, filePaths: [] })
  assert.deepEqual(await dialog.showSaveDialog({ title: 'Save' }), { canceled: true, filePath: '' })
  assert.deepEqual(log, ['testDialog:Pick', 'testDialog:Save'])
  assert.deepEqual(shown, [])
})
