// DAW-E4: plugin slots + saved state in the music section, missing-plugin recovery, relink, version portability,
// corrupt blobs contained to their slot, old projects unchanged, protected projects + per-profile presets with no
// plaintext on disk.
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { Keyring } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, sealProject } from '../src/main/projectFile'
import { loadPresets, savePresets } from '../src/main/pluginPresets'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import {
  PLUGIN_STATE_CAPS, blobProblem, crc32, decodeBase64, decodeState, discardPrevious, encodeBase64, makeBlob, newSlot, readChain,
  readSlot, relinkCandidates, relinkSlot, setApplyAnyway, slotView, withState, type PluginSlot,
} from '../src/shared/plugins/pluginState'
import { emptyPresetStore, parsePresetStore, presetSaveAllowed, presetsFor, removePreset, savePreset } from '../src/shared/plugins/presets'
import type { PluginDescription } from '../src/shared/plugins/scan'

const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [{ inputs: [2], outputs: [2] }] }
const OTHER: PluginDescription = { ...STUB, uid: '00112233445566778899AABBCCDDEEFF', name: 'Other Gain', vendor: 'Montage Mirage Test' }
// The stub's state: its single "gain" parameter at a known value (what the host returns from getStateInformation).
const STATE = new TextEncoder().encode('MirageStubGain;gain=0.25;zz-known-7731')

function section(): MusicSection {
  let s = emptyMusicSection()
  for (const [id, name] of [['t1', 'Vox'], ['t2', 'Drums']]) {
    const r = applyMusicCommand(s, { op: 'addTrack', id, name })
    assert.ok(r.ok)
    if (r.ok) s = r.section
  }
  return s
}

const put = (s: MusicSection, target: string, slots: unknown[]): MusicSection => {
  const r = applyMusicCommand(s, { op: 'setPluginSlots', target, slots })
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.ok ? r.section : s
}

const reopen = (s: unknown): unknown => JSON.parse(JSON.stringify(s))

test('base64 and CRC-32 match Node', () => {
  for (let n = 0; n < 40; n++) {
    const b = randomBytes(n)
    assert.equal(encodeBase64(b), b.toString('base64'))
    assert.deepEqual(Buffer.from(decodeBase64(b.toString('base64'))), b)
  }
  assert.equal(crc32(new TextEncoder().encode('123456789')), 'cbf43926')
})

test('round trip: save, reopen, the stub state is restored byte for byte and handed to the host', () => {
  const slot = withState(newSlot('p1', STUB), makeBlob(STATE, STUB.version))
  const s = put(section(), 't1', [slot])
  const back = reopen({ version: 4, music: s }) as { music: unknown }
  const read = readMusic(back.music)
  assert.equal(read.status, 'ok')
  if (read.status !== 'ok') return
  const chain = readChain(read.section.tracks[0].pluginSlots)
  assert.ok(chain.status === 'ok' && chain.slots.length === 1)
  if (chain.status !== 'ok') return
  const r = chain.slots[0]
  const view = slotView(r, [STUB])
  assert.deepEqual([view.status, view.engine, view.restoreState], ['ok', 'host', true])
  assert.ok(r.status === 'ok')
  if (r.status === 'ok') assert.equal(new TextDecoder().decode(decodeState(r.slot)!), 'MirageStubGain;gain=0.25;zz-known-7731')
})

test('missing plugin: project loads, slot passes through, saves with the blob byte-identical, other tracks unaffected', () => {
  const slot = { ...withState(newSlot('p1', STUB), makeBlob(STATE, STUB.version)), futureKey: { keep: [1, 2] } }
  const s = put(put(section(), 't1', [slot]), 't2', [newSlot('p2', OTHER)])
  const saved = JSON.stringify(s)
  const read = readMusic(JSON.parse(saved))
  assert.equal(read.status, 'ok')
  if (read.status !== 'ok') return
  const c1 = readChain(read.section.tracks[0].pluginSlots)
  const c2 = readChain(read.section.tracks[1].pluginSlots)
  assert.ok(c1.status === 'ok' && c2.status === 'ok')
  if (c1.status !== 'ok' || c2.status !== 'ok') return
  const v1 = slotView(c1.slots[0], [OTHER])
  assert.deepEqual([v1.status, v1.engine, v1.restoreState], ['missing', 'pass-through', false])
  assert.match(v1.notice ?? '', /Missing plugin: Mirage Stub Gain/)
  assert.equal(slotView(c2.slots[0], [OTHER]).status, 'ok', 'the other track is not affected')
  // An unrelated edit (rename the OTHER track) saves the missing slot unchanged, byte for byte.
  const r = applyMusicCommand(read.section, { op: 'renameTrack', id: 't2', name: 'Kit' })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(JSON.stringify(r.section.tracks[0]), JSON.stringify(JSON.parse(saved).tracks[0]))
})

test('relink: candidates by id, name + vendor, name; old blob kept until discarded', () => {
  const slot = withState(newSlot('p1', STUB), makeBlob(STATE, STUB.version))
  const moved = { ...STUB, version: '1.0.1' }
  const lookalike = { ...OTHER, name: 'Mirage Stub Gain' }
  const inst: PluginDescription = { ...STUB, uid: 'FF', name: 'Mirage Stub Gain', category: 'instrument' }
  assert.deepEqual(relinkCandidates(slot, [OTHER, inst, lookalike, moved]).map((p) => p.uid), [moved.uid, lookalike.uid, OTHER.uid])
  const same = relinkSlot(slot, moved)
  assert.ok(same.ok && same.slot.state === slot.state && same.slot.plugin.version === '1.0.1' && !same.slot.previous, 'same id keeps the state')
  const other = relinkSlot(slot, lookalike)
  assert.ok(other.ok)
  if (!other.ok) return
  assert.equal(other.slot.state, undefined)
  assert.equal(other.slot.previous?.plugin.uid, STUB.uid)
  assert.equal(other.slot.previous?.state?.data, slot.state?.data, 'old blob kept')
  assert.equal(readSlot(other.slot).status, 'ok')
  // With a new state AND a kept old one, another relink is refused rather than drop either blob.
  const twice = relinkSlot(withState(other.slot, makeBlob(new Uint8Array([1]), '1')), STUB)
  assert.ok(!twice.ok)
  assert.equal(discardPrevious(other.slot).previous, undefined)
  assert.ok(!relinkSlot(slot, inst).ok, 'category must match')
})

test('version/device portability: a state from another version or platform is kept and flagged, not applied', () => {
  const slot = withState(newSlot('p1', STUB), makeBlob(STATE, '0.9.0'))
  const v = slotView(readSlot(slot), [STUB])
  assert.deepEqual([v.status, v.engine, v.restoreState], ['version-differs', 'host', false])
  assert.match(v.notice ?? '', /version 0\.9\.0 \(installed: 1\.0\.0\)/)
  const other = slotView(readSlot(withState(newSlot('p1', STUB), makeBlob(STATE, '1.0.0', 'darwin-arm64'))), [STUB])
  assert.equal(other.status, 'version-differs')
  const yes = slotView(readSlot(setApplyAnyway(slot, true)), [STUB])
  assert.deepEqual([yes.status, yes.restoreState], ['ok', true])
  assert.equal(withState(setApplyAnyway(slot, true), makeBlob(STATE, '1.0.0')).applyAnyway, undefined, 'a fresh state clears the choice')
})

test('corrupt blob: that slot is corrupt, the rest of the music section and the chain stay intact', () => {
  const good = withState(newSlot('p1', STUB), makeBlob(STATE, STUB.version))
  const s = put(section(), 't1', [good, newSlot('p2', OTHER)])
  const raw = JSON.parse(JSON.stringify(s))
  const blob = raw.tracks[0].pluginSlots[0].state
  blob.data = blob.data.slice(0, 4) + 'AAAA' + blob.data.slice(8) // flipped bytes, same length
  raw.tracks[0].pluginSlots.push({ v: 1, id: 'junk' }, 'not a slot', { v: 99, id: 'future', whatever: true })
  const read = readMusic(raw)
  assert.equal(read.status, 'ok', 'the music section is not corrupt')
  if (read.status !== 'ok') return
  const chain = readChain(read.section.tracks[0].pluginSlots)
  assert.ok(chain.status === 'ok')
  if (chain.status !== 'ok') return
  assert.deepEqual(chain.slots.map((x) => x.status), ['corrupt', 'ok', 'corrupt', 'corrupt', 'newer'])
  assert.match(chain.slots[0].status === 'corrupt' ? chain.slots[0].reason : '', /checksum/)
  assert.deepEqual(chain.slots.map((x) => slotView(x, [STUB, OTHER]).engine), ['pass-through', 'host', 'pass-through', 'pass-through', 'pass-through'])
  // Editing the good slot keeps the damaged ones byte for byte; changing a damaged one is refused.
  const list = (read.section.tracks[0].pluginSlots as unknown[]).slice()
  list[1] = { ...(list[1] as PluginSlot), bypass: true }
  const ok = applyMusicCommand(read.section, { op: 'setPluginSlots', target: 't1', slots: list })
  assert.ok(ok.ok)
  if (ok.ok) assert.equal(JSON.stringify((ok.section.tracks[0].pluginSlots as unknown[])[0]), JSON.stringify(raw.tracks[0].pluginSlots[0]))
  const bad = list.slice()
  bad[0] = { ...(bad[0] as PluginSlot), bypass: true }
  assert.ok(!applyMusicCommand(read.section, { op: 'setPluginSlots', target: 't1', slots: bad }).ok)
  // A whole chain that is not a list: kept, not editable; the section still reads.
  const raw2 = JSON.parse(JSON.stringify(s))
  raw2.tracks[0].pluginSlots = 'garbage'
  const r2 = readMusic(raw2)
  assert.equal(r2.status, 'ok')
  if (r2.status === 'ok') {
    assert.equal(readChain(r2.section.tracks[0].pluginSlots).status, 'corrupt')
    assert.ok(!applyMusicCommand(r2.section, { op: 'setPluginSlots', target: 't1', slots: [] }).ok)
  }
})

test('blob caps are checked before decoding', () => {
  const big = { v: 1, encoding: 'base64', data: 'A'.repeat(Math.ceil(PLUGIN_STATE_CAPS.stateBytes / 3) * 4 + 4), bytes: 1, crc32: '00000000', pluginVersion: '', platform: '' }
  assert.match(blobProblem(big) ?? '', /too large/)
  assert.match(blobProblem({ ...big, data: 'AAAA', bytes: PLUGIN_STATE_CAPS.stateBytes + 1 }) ?? '', /too large/)
  assert.match(blobProblem({ ...big, data: 'AA$A', bytes: 3 }) ?? '', /base64/)
  assert.throws(() => makeBlob(new Uint8Array(PLUGIN_STATE_CAPS.stateBytes + 1), '1'))
})

test('command rules: categories, duplicate ids, master, empty list removes the key, one undo label', () => {
  const s = section()
  const inst: PluginDescription = { ...STUB, uid: 'FF', category: 'instrument' }
  assert.ok(!applyMusicCommand(s, { op: 'setPluginSlots', target: 't1', slots: [newSlot('i', inst)] }).ok, 'instrument on an audio track')
  assert.ok(!applyMusicCommand(s, { op: 'setPluginSlots', target: 't1', slots: [newSlot('a', STUB), newSlot('a', OTHER)] }).ok, 'duplicate id')
  assert.ok(!applyMusicCommand(s, { op: 'setPluginSlots', target: 'nope', slots: [] }).ok)
  const m = put(s, '@master', [newSlot('m1', STUB)])
  assert.equal(readChain(m.master.pluginSlots).status, 'ok')
  const cleared = put(m, '@master', [])
  assert.ok(!('pluginSlots' in cleared.master))
})

test('old project without plugin data loads and saves unchanged', () => {
  const old = JSON.parse(JSON.stringify(section()))
  const text = JSON.stringify(old)
  const read = readMusic(JSON.parse(text))
  assert.equal(read.status, 'ok')
  if (read.status !== 'ok') return
  assert.equal(JSON.stringify(read.section), text)
  for (const t of read.section.tracks) assert.ok(!('pluginSlots' in t))
  assert.deepEqual(readChain(read.section.tracks[0].pluginSlots), { status: 'ok', slots: [] })
})

test('protected project: plugin state is inside the encrypted envelope, no plaintext', async () => {
  const k = new Keyring()
  k.setKdf({ N: 1024, r: 8, p: 1 })
  const { record } = await k.create('project', 'project pass 01')
  const key = k.keyFor(record.id)!
  const s = put(section(), 't1', [withState(newSlot('p1', STUB), makeBlob(STATE, STUB.version))])
  const env = sealProject(key, record, { version: 4, media: [], music: s })
  const text = JSON.stringify(env)
  assert.ok(isProtectedEnvelope(JSON.parse(text)))
  const b64 = encodeBase64(STATE)
  for (const secret of ['zz-known-7731', b64, b64.slice(8, 40), 'Mirage Stub Gain', 'pluginSlots']) assert.ok(!text.includes(secret), secret)
  const back = openEnvelope(key, JSON.parse(text)) as { music: unknown }
  assert.equal(JSON.stringify(back.music), JSON.stringify(s), 'reopens identical')
})

test('presets: per-profile store, encrypted profile writes no plaintext (profile + temp), damaged file kept aside', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-plugpresets-'))
  const blob = makeBlob(STATE, STUB.version)
  const add = savePreset(emptyPresetStore(), { id: 'pr1', uid: STUB.uid, name: '  Quiet  ', state: blob, savedAt: '2026-11-10T00:00:00Z' })
  assert.ok(add.ok)
  if (!add.ok) return
  assert.equal(add.store.presets[0].name, 'Quiet')
  const replaced = savePreset(add.store, { id: 'pr2', uid: STUB.uid, name: 'quiet', state: blob, savedAt: 'x' })
  assert.ok(replaced.ok && replaced.store.presets.length === 1, 'same plugin + name replaces')
  assert.ok(!savePreset(add.store, { id: 'pr3', uid: STUB.uid, name: '', state: blob, savedAt: 'x' }).ok)
  assert.equal(presetsFor(add.store, OTHER.uid).length, 0)
  assert.ok(removePreset(add.store, 'pr1').ok)
  assert.equal(parsePresetStore({ version: 1, presets: [{ id: 'x' }] }), null)
  assert.deepEqual(presetSaveAllowed({ protectedProject: true, profileEncrypted: false }).ok, false)
  assert.deepEqual(presetSaveAllowed({ protectedProject: true, profileEncrypted: true }).ok, true)

  // Plain profile round trip; a damaged file is renamed aside, never overwritten.
  const plainDir = path.join(root, 'plain')
  mkdirSync(plainDir)
  const plain = { encrypted: () => false, key: () => null }
  assert.equal((await loadPresets(plainDir, plain)).state, 'new')
  await savePresets(plainDir, plain, add.store)
  assert.deepEqual((await loadPresets(plainDir, plain)).store, add.store)
  writeFileSync(path.join(plainDir, 'pluginpresets.json'), '{ damaged')
  assert.equal((await loadPresets(plainDir, plain)).state, 'damaged')
  await savePresets(plainDir, plain, emptyPresetStore(), 1234)
  assert.equal(readFileSync(path.join(plainDir, 'pluginpresets.damaged-1234.json'), 'utf8'), '{ damaged')

  // Encrypted profile: a plaintext leftover is sealed aside; nothing readable in the profile or temp folder.
  const encDir = path.join(root, 'enc')
  mkdirSync(encDir)
  writeFileSync(path.join(encDir, 'pluginpresets.json'), JSON.stringify(add.store))
  const k = randomBytes(32)
  let unlocked = true
  const enc = { encrypted: () => true, key: () => (unlocked ? k : null) }
  const temp = path.join(root, 'temp')
  mkdirSync(temp)
  const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP }
  process.env.TEMP = temp
  process.env.TMP = temp
  try {
    await savePresets(encDir, enc, add.store, 5678)
  } finally {
    process.env.TEMP = saved.TEMP
    process.env.TMP = saved.TMP
  }
  assert.deepEqual(readdirSync(temp), [])
  assert.deepEqual(readdirSync(encDir).sort(), ['pluginpresets.damaged-5678.json.enc', 'pluginpresets.enc'])
  for (const f of readdirSync(encDir)) {
    const bytes = readFileSync(path.join(encDir, f))
    for (const secret of ['zz-known-7731', blob.data.slice(0, 24), 'Quiet', STUB.uid]) assert.ok(!bytes.includes(Buffer.from(secret)), `${f}: ${secret}`)
  }
  assert.deepEqual((await loadPresets(encDir, enc)).store, add.store)
  unlocked = false
  assert.equal((await loadPresets(encDir, enc)).state, 'locked')
  await assert.rejects(savePresets(encDir, enc, add.store))
})
