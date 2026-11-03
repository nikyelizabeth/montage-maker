import test from 'node:test'
import assert from 'node:assert/strict'
import { afterOf, changeAfter, forgetAfter, projectKey, rememberExport } from '../src/renderer/src/store/afterExport'

test('project keys identify saved or protected projects only', () => {
  assert.equal(projectKey('C:/A/x.json', null), 'f:c:/a/x.json')
  assert.equal(projectKey(null, 'abc'), 'p:abc')
  assert.equal(projectKey(null, null), '')
})

test('close/ask are remembered per job, never for an unidentifiable project', () => {
  rememberExport('j1', 'close', 'f:x')
  assert.equal(afterOf('j1'), 'close')
  changeAfter('j1', 'ask', 'f:x')
  assert.equal(afterOf('j1'), 'ask')
  changeAfter('j1', 'keep', 'f:x')
  assert.equal(afterOf('j1'), 'keep')
  rememberExport('j2', 'close', '')
  assert.equal(afterOf('j2'), 'keep')
  rememberExport('j3', 'ask', 'f:y')
  forgetAfter('j3')
  assert.equal(afterOf('j3'), 'keep')
})
