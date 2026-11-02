import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { defaultPrefs, normalizePrefs } from '../src/shared/browser'
import {
  deleteLogin,
  editLogin,
  emptyStore,
  fillScript,
  literal,
  loginsFor,
  neverFor,
  normalizeStore,
  offerFor,
  parseProbe,
  PROBE_SCRIPT,
  saveLogin,
  savableOrigin
} from '../src/shared/passwords'

test('only https (and http on this computer) origins are eligible', () => {
  assert.equal(savableOrigin('https://example.com/login?x=1'), 'https://example.com')
  assert.equal(savableOrigin('https://example.com:8443/a'), 'https://example.com:8443')
  assert.equal(savableOrigin('http://127.0.0.1:5000/'), 'http://127.0.0.1:5000')
  assert.equal(savableOrigin('http://localhost/'), 'http://localhost')
  for (const bad of ['http://example.com/', 'file:///c:/x', 'data:text/html,hi', 'blob:https://a.com/1', 'about:blank', 'https://u:p@a.com/', 'media://local/x', '']) assert.equal(savableOrigin(bad), null, bad)
})

test('offers: new, update, unchanged, never, unusable', () => {
  const o = 'https://a.com'
  let st = saveLogin(emptyStore(), { id: '1', origin: o, username: 'ann', password: 'pw1', now: 1 })
  assert.equal(offerFor(st, o, 'bob', 'x').offer, 'new')
  assert.deepEqual(offerFor(st, o, 'ann', 'pw2'), { offer: 'update', existing: '1' })
  assert.equal(offerFor(st, o, 'ann', 'pw1').offer, 'none')
  assert.equal(offerFor(st, o, 'ann', '').offer, 'none')
  assert.equal(offerFor(st, 'http://a.com', 'ann', 'x').offer, 'none')
  st = neverFor(st, 'https://b.com')
  assert.equal(offerFor(st, 'https://b.com', 'u', 'p').offer, 'none')
  // Saving for a site again lifts its "never".
  st = saveLogin(st, { id: '2', origin: 'https://b.com', username: 'u', password: 'p', now: 2 })
  assert.equal(st.never.length, 0)
})

test('save, edit, delete and lookup are exact-origin', () => {
  let st = saveLogin(emptyStore(), { id: '1', origin: 'https://a.com', username: 'ann', password: 'pw1', now: 1 })
  st = saveLogin(st, { id: 'x', origin: 'https://a.com', username: 'ann', password: 'pw2', now: 5 })
  assert.equal(st.logins.length, 1)
  assert.equal(st.logins[0]!.password, 'pw2')
  assert.equal(st.logins[0]!.created, 1)
  st = saveLogin(st, { id: '2', origin: 'https://sub.a.com', username: 'ann', password: 'q', now: 6 })
  assert.deepEqual(loginsFor(st, 'https://a.com').map((l) => l.id), ['1'])
  assert.deepEqual(loginsFor(st, 'https://evil-a.com'), [])
  assert.equal('password' in loginsFor(st, 'https://a.com')[0]!, false)
  st = editLogin(st, '1', { username: 'anna' }, 9)
  assert.equal(st.logins[0]!.username, 'anna')
  assert.equal(st.logins[0]!.password, 'pw2')
  assert.equal(deleteLogin(st, '1').logins.length, 1)
})

test('a stored file is normalized: bad origins, empty passwords and duplicates dropped', () => {
  const st = normalizeStore({
    logins: [
      { id: 'a', origin: 'https://a.com/path', username: 'u', password: 'p' },
      { id: 'a', origin: 'https://a.com', username: 'dup', password: 'p' },
      { id: 'b', origin: 'file:///x', username: 'u', password: 'p' },
      { id: 'c', origin: 'https://c.com', username: 'u', password: '' }
    ],
    never: ['https://n.com', 'http://n.com', 5]
  })
  assert.deepEqual(st.logins.map((l) => l.id), ['a'])
  assert.deepEqual(st.never, ['https://n.com'])
})

test('script literals cannot break out of the script', () => {
  const evil = 'a"</script>\u2028\u2029\\\'`${x}'
  const lit = literal(evil)
  assert.ok(!lit.includes('<') && !lit.includes('\u2028') && !lit.includes('\u2029'))
  assert.equal(JSON.parse(lit), evil)
  const code = fillScript('https://a.com', evil, evil)
  // The origin check is the first statement, before any field is touched.
  assert.ok(code.indexOf('location.origin !==') < code.indexOf('pwFields()'))
  assert.ok(code.includes('window !== window.top'))
  assert.ok(!PROBE_SCRIPT.includes('console.'), 'the probe talks to main by return value, not the console')
})

test('probe replies are read defensively', () => {
  assert.deepEqual(parseProbe('{"form":true,"cap":{"u":"ann","p":"pw"}}'), { form: true, cap: { username: 'ann', password: 'pw' }, typed: null })
  assert.deepEqual(parseProbe('{"form":true,"cap":{"u":"ann","p":""}}'), { form: true, cap: null, typed: null })
  assert.deepEqual(parseProbe('{"form":"yes","cap":{"p":5}}'), { form: false, cap: null, typed: null })
  assert.deepEqual(parseProbe('not json'), { form: false, cap: null, typed: null })
  assert.equal(parseProbe(JSON.stringify({ form: true, cap: { u: 'x', p: 'y'.repeat(5000) } })).cap, null)
})

test('defaults: history kept and passwords offered; an explicit off stays off', () => {
  const d = defaultPrefs()
  assert.equal(d.saveHistory, true)
  assert.equal(d.rememberSignIns, true)
  assert.equal(d.offerPasswords, true)
  assert.equal(normalizePrefs({}).saveHistory, true)
  assert.equal(normalizePrefs({ saveHistory: false, offerPasswords: false }).offerPasswords, false)
  assert.equal(normalizePrefs({ saveHistory: false }).saveHistory, false)
})

test('the password file is kept out of backups, app files and the renderer snapshot', () => {
  const storage = readFileSync('src/main/storage.ts', 'utf8')
  assert.ok(/PASSWORDS_FILE = 'browser-passwords\.bin'/.test(storage))
  assert.ok(!/AppFile = [^\n]*password/i.test(storage), 'not an AppFile (backups and the encryption sweep use that list)')
  assert.ok(/removeAppData[\s\S]*PASSWORDS_FILE/.test(storage), 'removed with the app data')
  const main = readFileSync('src/main/browser.ts', 'utf8')
  assert.ok(!/console-message/.test(main), 'page console output is never read')
  const snap = main.slice(main.indexOf('function viewOf'), main.indexOf('function snapshot'))
  assert.ok(!/pending\.password/.test(snap), 'the tab view never carries the pending password')
})
