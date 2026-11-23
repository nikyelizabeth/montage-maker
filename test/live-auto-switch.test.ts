import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanSwitchConfig, evaluateSwitch, initialSwitchState, manualOverride, rearmSwitch, noteProgramScene,
  upsertSwitchRule, removeSwitchRule, type LiveSwitchConfig, type LiveSwitchState,type LiveSwitchInputs, type LiveSwitchRule
} from '../src/shared/live/switchRules'

const scenes = ['a', 'b', 'c']
const inp = (o: Partial<LiveSwitchInputs> = {}): LiveSwitchInputs =>
  ({ nowMs: 10_000, levelsDb: {}, focusedApp: '', activity: false, locked: false, ...o })
const rule = (o: Partial<LiveSwitchRule>): LiveSwitchRule =>
  ({ id: 'r1', kind: 'speaker', enabled: true, priority: 10, sceneId: 'b', sourceId: 'cam1', thresholdDb: -30, holdMs: 0, ...o })
const cfg = (rules: LiveSwitchRule[], minDwellMs = 0): LiveSwitchConfig => ({ rules, minDwellMs })
const armed = (): LiveSwitchState => ({ ...initialSwitchState(0, true), programSceneId: 'a' })

test('speaker rule switches when level over threshold', () => {
  const r = evaluateSwitch(cfg([rule({})]), armed(), inp({ levelsDb: { cam1: -20 } }), scenes)
  assert.deepEqual(r.decision, { action: 'switch', sceneId: 'b', ruleId: 'r1', reason: 'Rule speaker' })
  const q = evaluateSwitch(cfg([rule({})]), armed(), inp({ levelsDb: { cam1: -50 } }), scenes)
  assert.equal(q.decision.action, 'none')
})

test('priority order: lower number wins, ties keep list order', () => {
  const rules = [rule({ id: 'lo', priority: 20, sceneId: 'c' }), rule({ id: 'hi', priority: 5, sceneId: 'b' })]
  const r = evaluateSwitch(cfg(rules), armed(), inp({ levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action === 'switch' && r.decision.ruleId, 'hi')
  const t = [rule({ id: 'x', sceneId: 'c' }), rule({ id: 'y', sceneId: 'b' })]
  const r2 = evaluateSwitch(cfg(t), armed(), inp({ levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r2.decision.action === 'switch' && r2.decision.ruleId, 'x')
})

test('manual always wins until re-armed', () => {
  let s = manualOverride(armed(), 'c', 1000)
  const c = cfg([rule({})])
  const r = evaluateSwitch(c, s, inp({ nowMs: 20_000, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action, 'none')
  s = rearmSwitch(r.state, 20_000)
  const r2 = evaluateSwitch(c, s, inp({ nowMs: 30_000, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r2.decision.action, 'switch')
})

test('debounce hold: needs continuous condition; dropout resets', () => {
  const c = cfg([rule({ holdMs: 1000 })])
  let r = evaluateSwitch(c, armed(), inp({ nowMs: 5000, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action, 'none')
  r = evaluateSwitch(c, r.state, inp({ nowMs: 5500, levelsDb: { cam1: -60 } }), scenes)
  r = evaluateSwitch(c, r.state, inp({ nowMs: 6200, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action, 'none')
  r = evaluateSwitch(c, r.state, inp({ nowMs: 7300, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action, 'switch')
})

test('min dwell blocks flapping after a switch', () => {
  const c = cfg([rule({})], 3000)
  let s = noteProgramScene(armed(), 'c', 10_000)
  const r = evaluateSwitch(c, s, inp({ nowMs: 11_000, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r.decision.action, 'none')
  s = r.state
  const r2 = evaluateSwitch(c, s, inp({ nowMs: 13_500, levelsDb: { cam1: -10 } }), scenes)
  assert.equal(r2.decision.action, 'switch')
})

test('app focus rule matches case-insensitively', () => {
  const c = cfg([rule({ kind: 'app', appMatch: 'Visual Studio', sourceId: undefined, thresholdDb: undefined, sceneId: 'c' })])
  const r = evaluateSwitch(c, armed(), inp({ focusedApp: 'main.ts - visual studio code' }), scenes)
  assert.equal(r.decision.action === 'switch' && r.decision.sceneId, 'c')
})

test('timer rule cycles scenes; idle rule needs no activity', () => {
  const t = cfg([rule({ id: 't', kind: 'timer', seconds: 5, sceneIds: ['b', 'c'], sourceId: undefined, thresholdDb: undefined })])
  let s = armed()
  let r = evaluateSwitch(t, s, inp({ nowMs: 6000 }), scenes)
  assert.equal(r.decision.action === 'switch' && r.decision.sceneId, 'b')
  s = noteProgramScene(r.state, 'b', 6000)
  r = evaluateSwitch(t, s, inp({ nowMs: 12_000 }), scenes)
  assert.equal(r.decision.action === 'switch' && r.decision.sceneId, 'c')
  const idle = cfg([rule({ id: 'i', kind: 'idle', seconds: 10, sceneId: 'c', sourceId: undefined, thresholdDb: undefined })])
  assert.equal(evaluateSwitch(idle, armed(), inp({ nowMs: 9000 }), scenes).decision.action, 'none')
  assert.equal(evaluateSwitch(idle, armed(), inp({ nowMs: 11_000 }), scenes).decision.action, 'switch')
  assert.equal(evaluateSwitch(idle, armed(), inp({ nowMs: 11_000, activity: true }), scenes).decision.action, 'none')
})

test('locked/protected session refuses; missing scene and disabled rules ignored', () => {
  const c = cfg([rule({})])
  assert.equal(evaluateSwitch(c, armed(), inp({ locked: true, levelsDb: { cam1: -10 } }), scenes).decision.action, 'refuse')
  assert.equal(evaluateSwitch(cfg([rule({ sceneId: 'zzz' })]), armed(), inp({ levelsDb: { cam1: -10 } }), scenes).decision.action, 'none')
  assert.equal(evaluateSwitch(cfg([rule({ enabled: false })]), armed(), inp({ levelsDb: { cam1: -10 } }), scenes).decision.action, 'none')
})

test('does not mutate input state; cleanSwitchConfig drops junk and clamps', () => {
  const s = armed()
  const snap = JSON.stringify(s)
  evaluateSwitch(cfg([rule({ holdMs: 500 })]), s, inp({ levelsDb: { cam1: -10 } }), scenes)
  assert.equal(JSON.stringify(s), snap)
  const c = cleanSwitchConfig({ minDwellMs: 1e9, rules: [rule({ thresholdDb: 99 }), { kind: 'x' }, rule({ id: 'bad id!' }), null, rule({ id: 'app1', kind: 'app', appMatch: '  ' })] })
  assert.equal(c.rules.length, 1)
  assert.equal(c.rules[0].thresholdDb, 0)
  assert.equal(c.minDwellMs, 600_000)
})

test('rule edits are pure (undo = keep the previous config)', () => {
  const a = cfg([])
  const b = upsertSwitchRule(a, rule({}))
  assert.equal(a.rules.length, 0)
  assert.equal(b.rules.length, 1)
  assert.equal(removeSwitchRule(b, 'r1').rules.length, 0)
  assert.equal(b.rules.length, 1)
})
