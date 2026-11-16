// MX-8 mix templates: name matching across projects, protected templates (sealed only, protected projects only), the store's
// encryption at rest, locked refusal and damaged-file handling.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { applyTemplateCommand, captureTemplate, matchTemplate, parseMixTemplateStore, type MixTemplate } from '../src/shared/music/mixerSnapshotTemplates'
import { MIX_TEMPLATE_CHANNELS, registerMixTemplateIpc, type MixTemplateIpcDeps } from '../src/main/mixerSnapshotTemplateStore'

const must = (s: MusicSection | undefined, c: MusicCommand): MusicSection => {
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const tr = (s: MusicSection, name: string) => s.tracks.find((t) => t.name === name)!

/** Project 1: Drums, Vox, return Verb (Vox sends to Verb), mixed. */
function source(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'a1', name: 'Drums' })
  s = must(s, { op: 'addTrack', id: 'a2', name: 'Vox' })
  s = must(s, { op: 'addTrack', id: 'a3', name: 'Verb', type: 'aux' })
  s = must(s, { op: 'setSend', trackId: 'a2', send: { id: 's1', to: 'a3', level: -9, post: true } })
  s = must(s, { op: 'setTrack', id: 'a1', gainDb: -7, pan: 0.2 })
  s = must(s, { op: 'setTrack', id: 'a2', gainDb: -2 })
  return must(s, { op: 'setMaster', gainDb: -1 })
}
/** Project 2: other ids, same names in another order (vox lower case), plus Bass that the template does not know. */
function target(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'b1', name: 'Bass' })
  s = must(s, { op: 'addTrack', id: 'b2', name: 'vox' })
  s = must(s, { op: 'addTrack', id: 'b3', name: 'Verb', type: 'aux' })
  return must(s, { op: 'setTrack', id: 'b1', gainDb: -5 })
}
const tpl = (prot: boolean): MixTemplate => captureTemplate(source(), 'mt-1', 'Band mix', '2026-11-15T00:00:00Z', prot)

test('a template applies to strips with the same names in another project, sends remapped, one undo step', () => {
  const m = matchTemplate(target(), tpl(false))
  assert.deepEqual(m.unmatched, ['Drums'])
  const r = applyTemplateCommand(target(), tpl(false), false)
  assert.equal(r.ok, true)
  const cmd = (r as { command: MusicCommand }).command
  assert.equal(cmd.op, 'batch')
  const s = must(target(), cmd)
  assert.equal(tr(s, 'vox').gainDb, -2)
  assert.deepEqual(tr(s, 'vox').sends, [{ id: 's1', to: 'b3', level: -9, post: true }])
  assert.equal(tr(s, 'Bass').gainDb, -5)
  assert.equal(s.master.gainDb, -1)
})

test('protected template: refused for an unprotected project, applied to a protected one', () => {
  const r = applyTemplateCommand(target(), tpl(true), false)
  assert.equal(r.ok, false)
  assert.match((r as { reason: string }).reason, /protected/)
  assert.equal(applyTemplateCommand(target(), tpl(true), true).ok, true)
})

test('nothing matches: a plain reason', () => {
  const s = must(undefined, { op: 'addTrack', id: 'z', name: 'Other' })
  assert.match((applyTemplateCommand(s, tpl(false), false) as { reason: string }).reason, /same name/)
})

type Fn = (e: unknown, ...a: unknown[]) => Promise<Record<string, unknown>>
const key = randomBytes(32)
function setup(over: Partial<MixTemplateIpcDeps> = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-mixtemplate-'))
  const handlers = new Map<string, Fn>()
  registerMixTemplateIpc((c, fn) => handlers.set(c, fn as Fn), { enabled: () => true, decoy: () => false, dir: () => dir, crypto: { encrypted: () => false, key: () => null }, ...over })
  return { dir, handlers, call: (c: string, ...a: unknown[]) => handlers.get(c)!({}, ...a), done: () => rmSync(dir, { recursive: true, force: true }) }
}

test('store: three channels; save / list / delete; same name refused until overwrite', async () => {
  const s = setup()
  assert.deepEqual([...s.handlers.keys()].sort(), [...MIX_TEMPLATE_CHANNELS].sort())
  assert.equal((await s.call('mixTemplates:save', tpl(false), false, false)).ok, true)
  const dup = await s.call('mixTemplates:save', { ...tpl(false), id: 'mt-2', name: 'band MIX' }, false, false)
  assert.deepEqual([dup.ok, dup.exists], [false, true])
  assert.equal((await s.call('mixTemplates:save', { ...tpl(false), id: 'mt-2', name: 'band MIX' }, true, false)).ok, true)
  assert.deepEqual(((await s.call('mixTemplates:list')).templates as MixTemplate[]).map((t) => t.id), ['mt-2'])
  assert.equal((await s.call('mixTemplates:delete', 'mt-2')).ok, true)
  assert.equal(((await s.call('mixTemplates:list')).templates as unknown[]).length, 0)
  s.done()
})

test('protected path: a protected project mix is refused without profile encryption (nothing written); a template claimed unprotected from an unknown project is stored protected', async () => {
  const s = setup()
  const r = await s.call('mixTemplates:save', tpl(false), false, true)
  assert.equal(r.ok, false)
  assert.match(String(r.reason), /protected/)
  assert.equal((await s.call('mixTemplates:save', tpl(true), false, false)).ok, false)
  // protectedProject not given as false = treated as protected
  assert.equal((await s.call('mixTemplates:save', tpl(false), false, undefined)).ok, false)
  assert.deepEqual(readdirSync(s.dir), [])
  s.done()
})

test('protected path: encrypted profile seals the store (no plaintext names or levels), locked refuses list and save', async () => {
  let k: Buffer | null = key
  const s = setup({ crypto: { encrypted: () => true, key: () => k } })
  assert.equal((await s.call('mixTemplates:save', tpl(false), false, true)).ok, true)
  assert.deepEqual(readdirSync(s.dir), ['mixtemplates.enc'])
  const raw = readFileSync(path.join(s.dir, 'mixtemplates.enc'))
  assert.equal(raw.includes('Band mix') || raw.includes('Vox') || raw.includes('gainDb'), false)
  const listed = (await s.call('mixTemplates:list')).templates as MixTemplate[]
  assert.equal(listed[0].protected, true)
  k = null
  assert.equal((await s.call('mixTemplates:list')).state, 'locked')
  assert.equal((await s.call('mixTemplates:save', { ...tpl(false), id: 'x', name: 'X' }, false, false)).ok, false)
  assert.deepEqual(readdirSync(s.dir), ['mixtemplates.enc'])
  s.done()
})

test('a damaged store is kept aside, never overwritten; invalid templates are refused', async () => {
  const s = setup()
  writeFileSync(path.join(s.dir, 'mixtemplates.json'), '{"version":1,"templates":[{"id":5}]}')
  assert.equal((await s.call('mixTemplates:list')).state, 'damaged')
  assert.equal((await s.call('mixTemplates:save', { ...tpl(false), mix: { tracks: 'x' } }, false, false)).ok, false)
  assert.equal((await s.call('mixTemplates:save', tpl(false), false, false)).ok, true)
  const names = readdirSync(s.dir).sort()
  assert.equal(names.length, 2)
  assert.ok(names.some((n) => n.startsWith('mixtemplates.damaged-')))
  assert.ok(existsSync(path.join(s.dir, 'mixtemplates.json')))
  assert.equal(parseMixTemplateStore({ version: 2, templates: [] }), null)
  s.done()
})
