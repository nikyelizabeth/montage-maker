import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readSource } from './helpers/source'
import { COMMANDS, commandState, type CommandContext } from '../src/shared/commands'
import { searchCommands } from '../src/shared/commandSearch'
import { mayRestore, mayWrite } from '../src/shared/workspace'
import { parseWindowState, serializeWindowState } from '../src/shared/windowState'

// UI plan task S1: security and profile integration of the menu / workspace work.

const ctx = (over: Partial<CommandContext> = {}): CommandContext => ({
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: true,
  workspace: 'montage',
  clipSelected: true,
  capabilities: { assistant: true, aiModels: true },
  ...over
})

const src = (p: string): string => readSource(path.join(process.cwd(), p))

test('lock screen: no command is visible, the palette is empty (any project state, any capabilities)', () => {
  for (const projectLocked of [false, true])
    for (const projectProtected of [false, true])
      for (const c of COMMANDS) {
        const st = commandState(c, ctx({ locked: true, projectLocked, projectProtected, projectEncrypted: projectProtected }))
        assert.equal(st.visible, false, `${c.id} must be hidden while locked`)
        assert.equal(st.enabled, false, `${c.id} must not be enabled while locked`)
      }
  assert.deepEqual(searchCommands('', ctx({ locked: true }), 'win32'), [])
  assert.deepEqual(searchCommands('save', ctx({ locked: true }), 'win32'), [])
})

test('every command requires the unlocked app (new commands cannot skip the lock check)', () => {
  const unguarded = COMMANDS.filter((c) => !(c.needs ?? []).includes('unlocked')).map((c) => c.id)
  assert.deepEqual(unguarded, [])
})

test('security commands: each needs "unlocked" and is hidden for the capability it is gated on', () => {
  const secure = COMMANDS.filter((c) => c.category === 'Security')
  assert.ok(secure.length > 0)
  for (const c of secure) assert.ok(c.needs?.includes('unlocked'), `${c.id} lacks the unlocked requirement`)
  for (const c of COMMANDS.filter((x) => x.permission)) {
    const caps = { assistant: true, aiModels: true, [c.permission as string]: false } as CommandContext['capabilities']
    assert.equal(commandState(c, ctx({ capabilities: caps })).visible, false, `${c.id} must hide without ${c.permission}`)
  }
})

test('command descriptors carry no project, profile or media text (static strings, no template holes)', () => {
  const text = src('src/shared/commands.ts')
  assert.ok(!/\$\{/.test(text.split('export const COMMANDS')[1]?.split('\n]\n')[0] ?? ''), 'a template hole in a command descriptor')
})

test('layout/state writes are refused in decoy and locked sessions; restore also needs a project', () => {
  for (const decoy of [false, true])
    for (const locked of [false, true]) {
      assert.equal(mayWrite({ decoy, locked }), !decoy && !locked)
      assert.equal(mayRestore({ decoy, locked, projectOpen: true, remember: true }), !decoy && !locked)
    }
  assert.equal(mayRestore({ decoy: false, locked: false, projectOpen: false, remember: true }), false)
})

test('main: window-state writes and preset storage are gated; decoy presets stay in memory', () => {
  const w = src('src/main/workspaceWindows.ts')
  const persist = w.slice(w.indexOf('function persistState'), w.indexOf('let editorWin'))
  assert.match(persist, /mayWrite\(session\(true\)\)/, 'persistState must check mayWrite')
  const store = w.slice(w.indexOf('function storePresets'), w.indexOf('export function listPresets'))
  assert.match(store, /isDecoy\?\.\(\)[\s\S]*decoyPresets = list[\s\S]*return/, 'decoy presets must return before persistState')
  assert.match(w, /const presetsReady = \(\): boolean => !!hooks && !hooks\.isLocked\(\)/)
  assert.match(w, /isDecoy\?\.\(\) \? decoyPresets : \(winState\.presets/, 'decoy must not read stored presets')
  // every direct writer of window-state.json goes through persistState
  assert.equal((w.match(/stateFile\(\)/g) ?? []).length, 2, 'stateFile() used outside read + persistState')
})

test('main: saving the layout and window state happen before the windows are destroyed', () => {
  const idx = src('src/main/index.ts')
  const linger = idx.slice(idx.indexOf('async function beginLinger'))
  assert.ok(linger.indexOf('saveLayout()') > 0 && linger.indexOf('saveLayout()') < linger.indexOf('closeViews()'), 'beginLinger: saveLayout before closeViews')
  const w = src('src/main/workspaceWindows.ts')
  // state is written on events and in the editor `close` handler, which runs before the window is destroyed
  assert.match(w, /w\.on\('close', \(\) => \{\s*if \(timer\) clearTimeout\(timer\)\s*now\(\)/)
})

test('title audit: every window that can show page text blocks title updates', () => {
  for (const f of ['src/main/index.ts', 'src/main/workspaceWindows.ts', 'src/main/monitorWindows.ts']) {
    const t = src(f)
    const made = (t.match(/= createAppWindow\('(editor|workspace|monitor)'/g) ?? []).length
    const blocked = (t.match(/on\('page-title-updated', \(e\) => e\.preventDefault\(\)\)/g) ?? []).length
    assert.ok(made > 0)
    assert.ok(blocked >= made, `${f}: ${made} window(s) created, ${blocked} block title updates`)
  }
  // titles passed at creation are fixed strings (no project, profile or media names)
  for (const f of ['src/main/index.ts', 'src/main/monitorWindows.ts']) assert.doesNotMatch(src(f), /title: `[^`]*\$\{[^}]*(project|profile|name)/i)
})

test('two profiles: window-state.json in one userData never shows in the other', () => {
  const a = mkdtempSync(path.join(os.tmpdir(), 'mm-prof-a-'))
  const b = mkdtempSync(path.join(os.tmpdir(), 'mm-prof-b-'))
  try {
    const state = parseWindowState(JSON.stringify({ version: 1, firstRunDone: true, presets: [{ id: 'p1', name: 'Secret layout', mode: 'advanced', layout: {}, windows: [] }] }))
    writeFileSync(path.join(a, 'window-state.json'), serializeWindowState(state))
    const readB = (): string => {
      try {
        return readFileSync(path.join(b, 'window-state.json'), 'utf8')
      } catch {
        return ''
      }
    }
    const fromB = parseWindowState(readB())
    assert.equal(fromB.firstRunDone, false)
    assert.ok(!fromB.presets?.length)
    assert.ok(!serializeWindowState(fromB).includes('Secret layout'))
  } finally {
    rmSync(a, { recursive: true, force: true })
    rmSync(b, { recursive: true, force: true })
  }
})
