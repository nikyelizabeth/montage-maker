import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  createRegistry, isAvailable, legacyLayout, legacyPersistence, validateRegistration, withLegacyLayout, type Registration, type RegistrationContext
} from '../src/shared/studioFramework'
import { switchStudioLayouts } from '../src/shared/workspaceMode'
import type { UiPrefs } from '../src/shared/types'

// ARCH-B1: framework contracts (ADR-001, G1 D1(b)): envelope validation, availability, and the D4(a) adapter over UiPrefs.
const root = mkdtempSync(path.join(tmpdir(), 'mm-studio-framework-'))
process.env.MM_STUB_USERDATA = path.join(root, 'userdata')
const { loadSettings } = await import('../src/main/settings')
const FIX = path.join(process.cwd(), 'test', 'fixtures', 'settings-shapes')
const loadFixture = async (name: string): Promise<{ ui: UiPrefs }> => {
  const dir = path.join(root, 'userdata')
  mkdirSync(dir, { recursive: true })
  copyFileSync(path.join(FIX, name), path.join(dir, 'settings.json'))
  return loadSettings() as Promise<{ ui: UiPrefs }>
}

const ok: Registration = { id: 'demo.panel', version: 1, availability: { studios: ['music'] } }
const ctx = (p: Partial<RegistrationContext> = {}): RegistrationContext => ({ studio: 'music', decoy: false, locked: false, ...p })

test('envelope validation: good entry passes, each bad field is named, never throws', () => {
  assert.deepEqual(validateRegistration(ok), [])
  const fields = (e: unknown): string[] => validateRegistration(e as Registration).map((x) => x.field)
  assert.deepEqual(fields({ ...ok, id: '' }), ['id'])
  assert.deepEqual(fields({ ...ok, id: '1abc' }), ['id'])
  assert.deepEqual(fields({ ...ok, version: 2 }), ['version'])
  assert.deepEqual(fields({ ...ok, availability: { studios: [] } }), ['availability.studios'])
  assert.deepEqual(fields({ ...ok, availability: undefined }), ['availability'])
  assert.deepEqual(fields({ ...ok, permissions: ['root'] }), ['permissions'])
  assert.deepEqual(fields({ ...ok, compatibility: { minProjectVersion: 0 } }), ['compatibility.minProjectVersion'])
  assert.deepEqual(fields({ ...ok, lifecycle: { activate: 3 } }), ['lifecycle.activate'])
  assert.doesNotThrow(() => validateRegistration(null as unknown as Registration))
})

test('registry: refuses invalid and duplicate ids, keeps order, stores a frozen copy, validateAll is clean', () => {
  const r = createRegistry<Registration & { label: string }>((e) => (e.label ? [] : [{ id: e.id, field: 'label', problem: 'empty' }]))
  assert.deepEqual(r.register({ ...ok, id: 'a', label: 'A' }), [])
  assert.deepEqual(r.register({ ...ok, id: 'b', label: 'B', availability: { studios: 'all' } }), [])
  assert.equal(r.register({ ...ok, id: 'c', label: '' })[0].field, 'label')
  assert.equal(r.register({ ...ok, id: 'a', label: 'again' })[0].problem, 'already registered')
  assert.deepEqual(r.list().map((e) => e.id), ['a', 'b'])
  assert.deepEqual(r.list({ studio: 'video' }).map((e) => e.id), ['b'])
  assert.ok(Object.isFrozen(r.get('a')))
  assert.deepEqual(r.validateAll(), [])
})

test('availability: studio, flags, needs and permissions (unlocked follows locked; others must be granted)', () => {
  const e: Registration = { ...ok, availability: { studios: ['music', 'combined'], flags: ['musicStudio'], needs: ['unlocked', 'audio-engine'] }, permissions: ['audio-device'] }
  const on = ctx({ flags: { musicStudio: true }, granted: ['audio-device'] })
  assert.equal(isAvailable(e, undefined, on), true)
  assert.equal(isAvailable(e, 'video', on), false)
  assert.equal(isAvailable(e, undefined, { ...on, flags: {} }), false)
  assert.equal(isAvailable(e, undefined, { ...on, locked: true }), false)
  assert.equal(isAvailable(e, undefined, { ...on, granted: [] }), false)
  assert.equal(isAvailable(e, undefined, { ...on, needMet: (n) => n !== 'audio-engine' }), false)
  assert.equal(isAvailable({ ...ok, permissions: ['unlocked'] }, undefined, ctx({ locked: true })), false)
  assert.equal(isAvailable(e), true, 'no studio and no context: not filtered')
})

const fixtures = readdirSync(FIX).filter((f) => /^settings-1\.6\.\d+\.json$/.test(f))

test('adapter: settings fixtures 1.6.6/1.6.7/1.6.8 load, and load -> save is identical for every studio and mode', async () => {
  assert.ok(fixtures.length >= 3, fixtures.join())
  for (const f of fixtures) {
    const { ui } = await loadFixture(f)
    for (const studio of ['video', 'music', 'combined']) {
      for (const mode of ['quick', 'advanced'] as const) {
        const l = legacyLayout(ui, studio, mode)
        assert.equal(l.template, 'advanced-grid')
        assert.equal(l.regions.left?.size, (ui.workspaceMode ?? 'video') === studio || !ui.studios?.[studio as 'video'] ? ui[mode].left : ui.studios![studio as 'video']![mode].left)
        const back = withLegacyLayout(ui, studio, mode, l)
        if ((ui.workspaceMode ?? 'video') === studio) assert.deepEqual(back, ui, `${f} ${studio} ${mode}`)
        else assert.deepEqual(legacyLayout(back, studio, mode), l, `${f} ${studio} ${mode}`)
      }
    }
  }
})

test('adapter: a saved inactive studio layout is written back where switching reads it', async () => {
  const { ui } = await loadFixture('settings-1.6.8.json')
  const active = ui.workspaceMode ?? 'video'
  const other = active === 'music' ? 'video' : 'music'
  const l = legacyLayout(ui, other, 'advanced')
  const edited = { ...l, regions: { ...l.regions, left: { size: 333, hidden: true } }, detached: ['properties:sound', 'bogus'] }
  const next = withLegacyLayout(ui, other, 'advanced', edited)
  assert.deepEqual(next.advanced, ui.advanced, 'the active studio is untouched')
  const switched = switchStudioLayouts(next, active, other)
  assert.equal(switched.advanced.left, 333)
  assert.equal(switched.advanced.hidden.left, true)
  assert.deepEqual(next.studios?.[other]?.detached, ['properties:sound'], 'unknown keys dropped')
})

test('persistence: decoy and locked sessions write nothing; a normal session writes the legacy shape', async () => {
  const { ui } = await loadFixture('settings-1.6.7.json')
  let stored = ui
  let writes = 0
  const set = (u: UiPrefs): void => {
    stored = u
    writes++
  }
  for (const s of [{ decoy: true, locked: false }, { decoy: false, locked: true }]) {
    const p = legacyPersistence(() => stored, set, () => s)
    const l = p.load(ui.workspaceMode ?? 'video', 'advanced')
    assert.equal(p.save(ui.workspaceMode ?? 'video', 'advanced', { ...l, regions: { ...l.regions, bottom: { size: 222, hidden: false } } }), null)
  }
  assert.equal(writes, 0)
  const p = legacyPersistence(() => stored, set, () => ({ decoy: false, locked: false }))
  const studio = ui.workspaceMode ?? 'video'
  const l = p.load(studio, 'advanced')
  const out = p.save(studio, 'advanced', { ...l, regions: { ...l.regions, bottom: { size: 222, hidden: false } } })
  assert.equal(writes, 1)
  assert.equal(out?.advanced.bottom, 222)
  assert.deepEqual(Object.keys(out!.advanced).sort(), Object.keys(ui.advanced).sort(), 'same legacy fields, no new format')
})
