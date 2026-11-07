import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'

const mk = (id: string, type = 'audio', extra: Record<string, unknown> = {}) => ({ id, type, name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [], ...extra })
const base = (locked: boolean): MusicSection => ({
  ...emptyMusicSection(),
  tracks: [mk('t1', 'audio', locked ? { locked: true, futureField: 7 } : {}), mk('aux1', 'aux'), mk('bus1', 'bus')]
})

test('MX-1b2 lock: a locked strip refuses fader, pan, mute, solo, polarity, trim, output and send changes', () => {
  const s = base(true)
  const refused: MusicCommand[] = [
    { op: 'setTrack', id: 't1', gainDb: -3 },
    { op: 'setTrack', id: 't1', pan: 0.5 },
    { op: 'setTrack', id: 't1', mute: true },
    { op: 'setTrack', id: 't1', solo: true },
    { op: 'setTrack', id: 't1', invert: true },
    { op: 'setTrack', id: 't1', inputTrimDb: 3 },
    { op: 'setTrack', id: 't1', gainDb: -3, locked: false },
    { op: 'setOutput', id: 't1', to: 'bus1' },
    { op: 'setSend', trackId: 't1', send: { id: 's1', to: 'aux1', level: -6, post: false } },
    { op: 'removeSend', trackId: 't1', sendId: 's1' },
    { op: 'batch', label: 'x', commands: [{ op: 'setTrack', id: 't1', gainDb: -3 }] } as MusicCommand
  ]
  for (const c of refused) {
    const r = applyMusicCommand(s, c)
    assert.equal(r.ok, false, JSON.stringify(c))
    if (!r.ok) assert.match(r.reason, /locked/i, 'the refusal says why')
  }
})

test('MX-1b2 lock: colour, icon and renaming still work, other strips are not affected, unlock is accepted', () => {
  const s = base(true)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 't1', color: '#aa0000' }).ok, true)
  assert.equal(applyMusicCommand(s, { op: 'renameTrack', id: 't1', name: 'Lead' }).ok, true)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'bus1', gainDb: -2 }).ok, true)
  const un = applyMusicCommand(s, { op: 'setTrack', id: 't1', locked: false })
  assert.ok(un.ok)
  if (!un.ok) return
  assert.equal('locked' in un.section.tracks[0], false, 'unlocked is not stored')
  assert.equal(un.section.tracks[0].futureField, 7, 'unknown fields survive')
  assert.equal(applyMusicCommand(un.section, { op: 'setTrack', id: 't1', gainDb: -3 }).ok, true)
})

test('MX-1b2 lock: lock is saved with the project and a bad saved value is refused', () => {
  const locked = applyMusicCommand(base(false), { op: 'setTrack', id: 't1', locked: true })
  assert.ok(locked.ok)
  if (!locked.ok) return
  assert.equal(locked.section.tracks[0].locked, true)
  const reread = readMusic(JSON.parse(JSON.stringify(locked.section)))
  assert.equal(reread.status, 'ok')
  if (reread.status === 'ok') assert.equal(reread.section.tracks[0].locked, true)
  const broken = JSON.parse(JSON.stringify(locked.section))
  broken.tracks[0].locked = 'yes'
  assert.notEqual(readMusic(broken).status, 'ok')
})
