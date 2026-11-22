import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MAIN_SEQUENCE_ID } from '../src/shared/montage/model'
import { openableSequences, stepSequenceId } from '../src/renderer/src/store/sequenceNav'
import type { Project } from '../src/shared/types'

const arr = { scenes: [] }
const project = { arrangement: arr, sequences: [{ id: 's2', name: 'B', arrangement: arr }, { id: 's3', name: 'Unreadable', arrangement: null }, { id: 's4', name: 'C', arrangement: arr }] } as unknown as Project

test('openableSequences skips unreadable entries', () => {
  assert.deepEqual(openableSequences(project).map((s) => s.id), [MAIN_SEQUENCE_ID, 's2', 's4'])
})

test('stepSequenceId wraps both ways and ignores a single sequence', () => {
  assert.equal(stepSequenceId(project, MAIN_SEQUENCE_ID, 1), 's2')
  assert.equal(stepSequenceId(project, 's2', 1), 's4')
  assert.equal(stepSequenceId(project, 's4', 1), MAIN_SEQUENCE_ID)
  assert.equal(stepSequenceId(project, MAIN_SEQUENCE_ID, -1), 's4')
  assert.equal(stepSequenceId({ arrangement: arr } as unknown as Project, MAIN_SEQUENCE_ID, 1), MAIN_SEQUENCE_ID)
})
