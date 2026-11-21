import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import {
  BUILTIN_CAPTURE_PROFILES,
  CAPTURE_PROFILES_FORMAT,
  CAPTURE_PROFILES_VERSION,
  applyCaptureProfile,
  emptyCaptureProfileStore,
  findCaptureProfile,
  listCaptureProfiles,
  parseCaptureProfileStore,
  profileJsonLeaksGrant,
  removeCaptureProfile,
  setActiveCaptureProfile,
  upsertCaptureProfile
} from '../src/shared/captureProfiles'
import {
  convertCaptureProfiles,
  loadCaptureProfiles,
  registerCaptureProfileIpc,
  saveCaptureProfiles
} from '../src/main/captureProfileStore'
import { newSession, reduceCapture } from '../src/shared/capture'
import { COMMANDS } from '../src/shared/commands'

test('commands register capture profiles without auto-start wording', () => {
  const ids = ['capture.profiles', 'capture.applyTutorial', 'capture.applyGameplay', 'capture.applyStreamArchive', 'capture.applyMeeting']
  for (const id of ids) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.ok(!/starts recording silently|auto-?start|silently records/i.test(c!.description + c!.label))
  }
  for (const id of ids.filter((x) => x.startsWith('capture.apply'))) {
    assert.match(COMMANDS.find((x) => x.id === id)!.description, /only when you press Record/i)
  }
})

test('builtins: Tutorial, Gameplay, Stream archive, Meeting are listed and never stored as customs', () => {
  const names = BUILTIN_CAPTURE_PROFILES.map((p) => p.name)
  assert.deepEqual(names, ['Tutorial', 'Gameplay', 'Stream archive', 'Meeting'])
  const store = emptyCaptureProfileStore()
  assert.equal(listCaptureProfiles(store).length, 4)
  assert.equal(parseCaptureProfileStore({ format: CAPTURE_PROFILES_FORMAT, version: 1, profiles: [{ ...BUILTIN_CAPTURE_PROFILES[0], builtin: false }], activeId: null })!.profiles.length, 0)
})

test('parse strips grants/URLs, keeps unknown fields, refuses newer version', () => {
  const raw = {
    format: CAPTURE_PROFILES_FORMAT,
    version: CAPTURE_PROFILES_VERSION,
    activeId: 'mine',
    profiles: [
      {
        id: 'mine',
        name: '  My setup  ',
        builtin: false,
        source: { kind: 'monitor', labelHint: 'Screen 1', grant: 'granted', url: 'https://private.example/' },
        quality: { width: 1920, height: 1080, fps: 30, encoder: 'auto' },
        audioTracks: [{ id: 'mic', role: 'mic', enabled: true, label: 'Mic' }],
        cursor: 'show',
        hotkeys: { startStop: 'Mod+Shift+R' },
        destination: 'library',
        updatedAtMs: 10,
        futureNote: 'keep-me'
      }
    ]
  }
  const store = parseCaptureProfileStore(raw)!
  assert.equal(store.profiles.length, 1)
  assert.deepEqual(store.profiles[0]!.source, { kind: 'monitor', labelHint: 'Screen 1' })
  assert.equal(store.profiles[0]!.futureNote, 'keep-me')
  const text = JSON.stringify(store)
  assert.equal(profileJsonLeaksGrant(text), false)
  assert.equal(parseCaptureProfileStore({ ...raw, version: CAPTURE_PROFILES_VERSION + 1 }), null)
})

test('apply never starts capture and does not mutate a live session', () => {
  let session = reduceCapture(newSession(), {
    type: 'start',
    source: { id: 'null:1', kind: 'null', label: 'Null', grant: 'granted' },
    userInitiated: true
  })
  assert.equal(session.state, 'recording')
  const before = structuredClone(session)
  const store = emptyCaptureProfileStore()
  const applied = applyCaptureProfile(store, 'builtin-tutorial')
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  assert.equal(applied.startsCapture, false)
  assert.match(applied.notice ?? '', /before you start/)
  assert.equal(applied.settings.source.kind, 'window')
  assert.deepEqual(session, before)
  assert.equal(session.state, 'recording')
})

test('upsert / remove / activeId round-trip; builtins cannot be overwritten', () => {
  let store = emptyCaptureProfileStore()
  const bad = upsertCaptureProfile(store, {
    id: 'builtin-tutorial',
    name: 'Hack',
    source: { kind: 'monitor' },
    quality: {},
    audioTracks: [],
    cursor: 'show',
    hotkeys: {},
    destination: 'library'
  })
  assert.equal(bad.ok, false)
  const ok = upsertCaptureProfile(store, {
    id: 'custom-1',
    name: 'Custom',
    source: { kind: 'region', labelHint: 'Region' },
    quality: { fps: 30 },
    audioTracks: [{ id: 'sys', role: 'system', enabled: true }],
    cursor: 'hide',
    hotkeys: {},
    destination: 'project'
  })
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  store = ok.store
  assert.equal(store.activeId, 'custom-1')
  assert.equal(findCaptureProfile(store, 'custom-1')!.destination, 'project')
  store = setActiveCaptureProfile(store, 'builtin-meeting')
  assert.equal(store.activeId, 'builtin-meeting')
  store = removeCaptureProfile(store, 'custom-1')
  assert.equal(findCaptureProfile(store, 'custom-1'), null)
  assert.equal(findCaptureProfile(store, 'builtin-meeting')!.name, 'Meeting')
})

test('plain store: save/load round-trip', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-cap-profiles-'))
  try {
    const made = upsertCaptureProfile(emptyCaptureProfileStore(), {
      id: 'p1',
      name: 'Plain',
      source: { kind: 'monitor', labelHint: 'Main' },
      quality: { width: 1280, height: 720 },
      audioTracks: [],
      cursor: 'show',
      hotkeys: {},
      destination: 'library'
    })
    assert.ok(made.ok)
    if (!made.ok) return
    const crypto = { encrypted: () => false, key: () => null }
    await saveCaptureProfiles(root, crypto, made.store)
    assert.deepEqual(readdirSync(root), ['captureprofiles.json'])
    const loaded = await loadCaptureProfiles(root, crypto)
    assert.equal(loaded.state, 'ok')
    assert.equal(loaded.store.profiles[0]!.name, 'Plain')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('protected profile: sealed store, no plaintext marker; locked refused; convert seals plaintext', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-cap-profiles-enc-'))
  try {
    const made = upsertCaptureProfile(emptyCaptureProfileStore(), {
      id: 'secret',
      name: 'SecretSetup',
      source: { kind: 'window', labelHint: 'PrivateWin' },
      quality: {},
      audioTracks: [{ id: 'mic', role: 'mic', enabled: true, label: 'SecretMic' }],
      cursor: 'show',
      hotkeys: {},
      destination: 'library'
    })
    assert.ok(made.ok)
    if (!made.ok) return
    writeFileSync(path.join(root, 'captureprofiles.json'), JSON.stringify(made.store))
    const k = randomBytes(32)
    let unlocked = true
    const enc = { encrypted: () => true, key: () => (unlocked ? k : null) }
    await saveCaptureProfiles(root, enc, made.store, 42)
    assert.deepEqual(readdirSync(root).sort(), ['captureprofiles.damaged-42.json.enc', 'captureprofiles.enc'])
    for (const f of readdirSync(root)) {
      const buf = readFileSync(path.join(root, f))
      assert.ok(!buf.includes(Buffer.from('SecretSetup')), f)
      assert.ok(!buf.includes(Buffer.from('PrivateWin')), f)
      assert.ok(!buf.includes(Buffer.from('SecretMic')), f)
    }
    const back = await loadCaptureProfiles(root, enc)
    assert.equal(back.state, 'ok')
    assert.equal(back.store.profiles[0]!.name, 'SecretSetup')
    unlocked = false
    assert.equal((await loadCaptureProfiles(root, enc)).state, 'locked')
    await assert.rejects(saveCaptureProfiles(root, enc, made.store))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('IPC list/setActive never reports startsCapture true', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-cap-profiles-ipc-'))
  try {
    const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
    registerCaptureProfileIpc(
      (c, fn) => handlers.set(c, fn as (e: unknown, ...a: unknown[]) => unknown),
      { decoy: () => false, dir: () => root, crypto: { encrypted: () => false, key: () => null } }
    )
    const list = (await handlers.get('captureProfiles:list')!(null)) as { ok: boolean; profiles: { id: string }[]; startsCapture?: boolean }
    assert.equal(list.ok, true)
    assert.ok(list.profiles.some((p) => p.id === 'builtin-tutorial'))
    assert.notEqual(list.startsCapture, true)
    const set = (await handlers.get('captureProfiles:setActive')!(null, 'builtin-tutorial')) as {
      ok: boolean
      startsCapture: boolean
      activeId: string
    }
    assert.equal(set.ok, true)
    assert.equal(set.startsCapture, false)
    assert.equal(set.activeId, 'builtin-tutorial')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('convertCaptureProfiles seals leftover plaintext', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-cap-profiles-convert-'))
  try {
    const made = upsertCaptureProfile(emptyCaptureProfileStore(), {
      id: 'c1',
      name: 'ConvertMe',
      source: { kind: 'monitor' },
      quality: {},
      audioTracks: [],
      cursor: 'show',
      hotkeys: {},
      destination: 'library'
    })
    assert.ok(made.ok)
    if (!made.ok) return
    writeFileSync(path.join(root, 'captureprofiles.json'), JSON.stringify(made.store))
    const k = randomBytes(32)
    await convertCaptureProfiles(root, k, true)
    assert.ok(readdirSync(root).includes('captureprofiles.enc'))
    assert.ok(!readdirSync(root).includes('captureprofiles.json'))
    assert.ok(!readFileSync(path.join(root, 'captureprofiles.enc')).includes(Buffer.from('ConvertMe')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
