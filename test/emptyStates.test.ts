import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandById } from '../src/shared/commands'
import { DOCUMENTS_EMPTY, EMPTY_STATE_COMMANDS, JOBS_ARCHIVE_EMPTY, JOBS_EMPTY, LIBRARY_NONE, RECENT_EMPTY, TIMELINE_EMPTY, libraryFirstModel } from '../src/shared/emptyStates'
import { clearCommands, registerCommand } from '../src/renderer/src/store/commands'
import { runEmptyCommand } from '../src/renderer/src/store/emptyActions'

const MODELS = [TIMELINE_EMPTY, JOBS_EMPTY, JOBS_ARCHIVE_EMPTY, LIBRARY_NONE, DOCUMENTS_EMPTY, RECENT_EMPTY, libraryFirstModel('t', 'h')]

test('every empty state has a title, text, screen-reader text and unique action ids', () => {
  for (const m of MODELS) {
    assert.ok(m.title && m.text && m.srText, m.id)
    const ids = m.actions.map((a) => a.id)
    assert.equal(new Set(ids).size, ids.length, m.id)
    assert.ok(m.actions.filter((a) => a.primary).length <= 1, m.id)
  }
})

test('every command an empty state names is a real command', () => {
  for (const m of MODELS) for (const a of m.actions) if (a.command) assert.ok(commandById(a.command), `${m.id}: ${a.command}`)
  assert.deepEqual([...EMPTY_STATE_COMMANDS].sort(), ['file.export', 'media.fromLibrary', 'media.importFiles', 'workspace.convert'])
})

test('Timeline and Jobs actions run the real command in the editor window', async () => {
  for (const m of [TIMELINE_EMPTY, JOBS_EMPTY]) {
    for (const a of m.actions) {
      clearCommands()
      const ran: string[] = []
      registerCommand(a.command!, { run: () => void ran.push(a.command!) })
      const sent: string[] = []
      assert.equal(await runEmptyCommand(a, (n, args) => sent.push(`${n}:${args}`)), 'local')
      assert.deepEqual(ran, [a.command])
      assert.deepEqual(sent, [])
    }
  }
  clearCommands()
})

test('in a pop-out the editor is asked to run the command, and only an allowed one', async () => {
  clearCommands()
  const sent: string[] = []
  const send = (n: string, args: unknown, focus: boolean): void => void sent.push(`${n}:${args}:${focus}`)
  assert.equal(await runEmptyCommand(JOBS_EMPTY.actions[1]!, send), 'editor')
  assert.deepEqual(sent, ['command:file.export:true'])
  assert.equal(await runEmptyCommand({ id: 'x', label: 'x', title: 'x', command: 'file.save' }, send), null)
  assert.equal(await runEmptyCommand({ id: 'y', label: 'y', title: 'y' }, send), null)
  assert.equal(sent.length, 1)
})
