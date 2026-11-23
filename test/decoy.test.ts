import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { readSource } from './helpers/source'
import path from 'node:path'
import { NEUTRAL_ASSISTANT_ASK, NEUTRAL_ASSISTANT_STATUS } from '../src/shared/ai'
import { blankBrowserSnapshot } from '../src/shared/browser'
import { DECOY_PASS, DECOY_REPLIES, decoyAllows } from '../src/main/decoy'

const dir = path.join(import.meta.dirname, '..', 'src', 'main')
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.ts') ? [path.join(d, e.name)] : []))

/** Every channel any main-process module registers (through handle, guardedHandle or guardedOn). */
function registered(): Set<string> {
  const out = new Set<string>()
  for (const f of files(dir)) {
    for (const m of readSource(f).matchAll(/\b(?:handle|guardedHandle|guardedOn)\(\s*'([a-zA-Z:.]+)'/g)) out.add(m[1]!)
  }
  return out
}

test('every channel a decoy session can reach is a registered one and the list stays small (default deny for everything else)', () => {
  const all = registered()
  assert.ok(all.size > 100, `found ${all.size} channels`)
  const allowed = [...all].filter((c) => decoyAllows(c))
  for (const c of [...DECOY_PASS, ...Object.keys(DECOY_REPLIES), 'settings:get']) assert.ok(all.has(c), `${c} is not a registered channel`)
  // 24 + the three window-chrome channels (window:info / fullscreen / zoom: booleans and a number, no profile data), so the decoy window looks like a real one.
  assert.ok(allowed.length <= 27, `decoy reaches ${allowed.length} channels: ${allowed.join(', ')}`)
  // Nothing that touches files, projects, jobs' contents, the Library, the Browser or security settings.
  for (const c of all) {
    if (/^(library:(?!snapshot)|project:|browser:|media:|jobs:(?!list)|export|render|split|convert|shell:|fonts:|text:|workspace:|monitor:|storage:|cover:|security:(?!get|lock|activity))/.test(c)) {
      assert.equal(decoyAllows(c), false, `${c} must be refused in a decoy session`)
    }
  }
  assert.equal(decoyAllows('some:newChannel'), false, 'a channel added later is refused until it is listed')
})

test('a decoy session cannot reach card offload: no ingest channel is allowed and the dialog is not mounted or opened', () => {
  for (const ch of ['ingest:pick', 'ingest:run', 'ingest:cancel', 'ingest:eject', 'ingest:progress']) {
    assert.equal(decoyAllows(ch), false, ch)
    assert.ok(!DECOY_PASS.has(ch) && !(ch in DECOY_REPLIES), ch)
  }
  const app = readSource('src/renderer/src/App.tsx')
  assert.match(app, /showIngestOffload && !readySecurity\?\.decoy && <IngestOffloadDialog/)
  assert.match(app, /'file\.ingestOffload': \{ run: \(\) => \{ if \(!security\?\.decoy\) setShowIngestOffload\(true\)/)
})

test('the Browser a decoy session falls back to is one blank tab with no data (not a loading screen)', () => {
  const s = blankBrowserSnapshot()
  assert.equal(s.state.locked, false)
  assert.equal(s.state.tabs.length, 1)
  assert.equal(s.state.tabs[0]!.url, '')
  assert.equal(s.state.active, s.state.tabs[0]!.id)
  assert.ok(s.data)
  assert.equal(s.data.bookmarks.length, 0)
  assert.equal(s.data.historyCount, 0)
})

test('what the decoy gets back is blank', () => {
  assert.equal(DECOY_REPLIES['library:snapshot']!([]), null)
  assert.deepEqual(DECOY_REPLIES['jobs:list']!([]), [])
  assert.equal(DECOY_REPLIES['session:get']!([]), null)
  assert.deepEqual(DECOY_REPLIES['assistant:status']!([]), NEUTRAL_ASSISTANT_STATUS)
  assert.deepEqual(DECOY_REPLIES['assistant:suggest']!(['c', 'hi', 'digest']), NEUTRAL_ASSISTANT_ASK)
  for (const c of ['chats:list', 'chats:create', 'chats:open', 'chats:append', 'chats:remove', 'chats:rename', 'chats:setChange']) assert.equal(decoyAllows(c), false, c)
  assert.deepEqual(DECOY_REPLIES['assistant:repair']!([[]]), NEUTRAL_ASSISTANT_ASK)
})
