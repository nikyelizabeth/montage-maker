import test from 'node:test'
import assert from 'node:assert/strict'
import { userDataFor } from '../src/main/profileContext'
import { parsePrefs } from '../src/shared/music/onScreenKeyboard'
import { parseModePrefs } from '../src/shared/music/keyboardModes'
import { parseScaleAssist } from '../src/shared/music/keyboardExtras'

// The keyboard keeps its prefs in the renderer's localStorage (mm.onScreenKeyboard*). Each profile runs with its own
// Electron userData folder, so each has its own localStorage: a pref saved in one profile never shows in another.
const A = '0123456789abcdef'
const B = 'fedcba9876543210'

test('keyboard prefs persist per profile (own userData = own localStorage)', () => {
  const dirA = userDataFor({ kind: 'profile', folderId: A }, 'X', 'Data', 'R')
  const dirB = userDataFor({ kind: 'profile', folderId: B }, 'X', 'Data', 'R')
  assert.notEqual(dirA, dirB)
  const stores = new Map<string, Map<string, string>>([[dirA, new Map()], [dirB, new Map()]])
  const base = parsePrefs(null)
  stores.get(dirA)!.set('mm.onScreenKeyboard', JSON.stringify({ ...base, octave: 6, velocity: 40, velocityMode: 'curve' }))
  stores.get(dirA)!.set('mm.onScreenKeyboard.scaleAssist', 'snap')
  const a = parsePrefs(JSON.parse(stores.get(dirA)!.get('mm.onScreenKeyboard') ?? 'null'))
  const b = parsePrefs(JSON.parse(stores.get(dirB)!.get('mm.onScreenKeyboard') ?? 'null'))
  assert.equal(a.octave, 6)
  assert.equal(a.velocity, 40)
  assert.equal(a.velocityMode, 'curve')
  assert.equal(parseScaleAssist(stores.get(dirA)!.get('mm.onScreenKeyboard.scaleAssist')), 'snap')
  assert.deepEqual(b, base)
  assert.equal(parseScaleAssist(stores.get(dirB)!.get('mm.onScreenKeyboard.scaleAssist') ?? null), 'off')
  assert.deepEqual(parseModePrefs(null), parseModePrefs(JSON.parse(JSON.stringify(parseModePrefs(null)))))
})
