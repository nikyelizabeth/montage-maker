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
import { convertMixTemplates, MIX_TEMPLATE_CHANNELS, MIX_TEMPLATES_KEPT, registerMixTemplateIpc, type MixTemplateIpcDeps } from '../src/main/mixerSnapshotTemplateStore'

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

test('M2: renderer says false, mainProtected true → mix template refused / would be stored protected', async () => {
  const s = setup({ mainProtected: () => true })
  const r = await s.call('mixTemplates:save', tpl(false), false, false)
  assert.equal(r.ok, false)
  assert.match(String(r.reason), /protected/)
  assert.deepEqual(readdirSync(s.dir), [])
  // With encryption on, the same mainProtected path stores the template as protected
  let k: Buffer | null = key
  const enc = setup({ crypto: { encrypted: () => true, key: () => k }, mainProtected: () => true })
  assert.equal((await enc.call('mixTemplates:save', tpl(false), false, false)).ok, true)
  const listed = (await enc.call('mixTemplates:list')).templates as MixTemplate[]
  assert.equal(listed[0]!.protected, true)
  enc.done()
  s.done()
})

test('L4: convertMixTemplates seals a damaged plaintext store aside when encryption turns on', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-mixtemplate-l4-'))
  writeFileSync(path.join(dir, 'mixtemplates.json'), '{not json')
  await convertMixTemplates(dir, key, true, 1_700_000_000_000)
  assert.equal(existsSync(path.join(dir, 'mixtemplates.json')), false)
  assert.equal(existsSync(path.join(dir, 'mixtemplates.damaged-1700000000000.json.enc')), true)
  rmSync(dir, { recursive: true, force: true })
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

test('encryption on/off keeps every template; no plaintext while encrypted; protected ones never in the clear', async () => {
  let encrypted = false
  const s = setup({ crypto: { encrypted: () => encrypted, key: () => key } })
  assert.equal((await s.call('mixTemplates:save', tpl(false), false, false)).ok, true)
  const ids = async (): Promise<string[]> => ((await s.call('mixTemplates:list')).templates as MixTemplate[]).map((t) => t.id).sort()
  // encryption on (storage.ts encryptAll)
  await convertMixTemplates(s.dir, key, true)
  encrypted = true
  assert.deepEqual(readdirSync(s.dir), ['mixtemplates.enc'])
  assert.equal(readFileSync(path.join(s.dir, 'mixtemplates.enc')).includes('Band mix'), false)
  assert.deepEqual(await ids(), ['mt-1'])
  assert.equal((await s.call('mixTemplates:save', { ...tpl(true), id: 'mt-p', name: 'Secret' }, false, true)).ok, true)
  assert.deepEqual(await ids(), ['mt-1', 'mt-p'])
  // encryption off: the protected template is set aside sealed, the rest is plain
  await convertMixTemplates(s.dir, key, false)
  encrypted = false
  assert.deepEqual(readdirSync(s.dir).sort(), ['mixtemplates.json', MIX_TEMPLATES_KEPT])
  assert.equal(readFileSync(path.join(s.dir, 'mixtemplates.json'), 'utf8').includes('Secret'), false)
  assert.equal(readFileSync(path.join(s.dir, MIX_TEMPLATES_KEPT)).includes('Secret'), false)
  assert.deepEqual(await ids(), ['mt-1'])
  // a save while off keeps the sealed protected copy; encryption on again merges it back
  assert.equal((await s.call('mixTemplates:save', { ...tpl(false), id: 'mt-2', name: 'Two' }, false, false)).ok, true)
  await convertMixTemplates(s.dir, key, true)
  encrypted = true
  assert.deepEqual(readdirSync(s.dir), ['mixtemplates.enc'])
  assert.deepEqual(await ids(), ['mt-1', 'mt-2', 'mt-p'])
  s.done()
})

test('a store left in the other format by an older build is recovered on load (not reported damaged, not overwritten)', async () => {
  const s = setup({ crypto: { encrypted: () => true, key: () => key } })
  writeFileSync(path.join(s.dir, 'mixtemplates.json'), JSON.stringify({ version: 1, templates: [tpl(false)] }))
  const l = await s.call('mixTemplates:list')
  assert.equal(l.state, 'ok')
  assert.deepEqual((l.templates as MixTemplate[]).map((t) => t.id), ['mt-1'])
  assert.deepEqual(readdirSync(s.dir), ['mixtemplates.enc'])
  assert.equal((await s.call('mixTemplates:save', { ...tpl(false), id: 'mt-2', name: 'Two' }, false, false)).ok, true)
  assert.deepEqual(((await s.call('mixTemplates:list')).templates as MixTemplate[]).map((t) => t.id).sort(), ['mt-1', 'mt-2'])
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
