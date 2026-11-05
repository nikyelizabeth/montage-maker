import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { commandById } from '../src/shared/commands'
import { hubTiles } from '../src/shared/startup'
import { addPlayerRecents, dropProtectedRecents, MAX_PLAYER_RECENTS } from '../src/shared/playerRecents'
import type { PlayerItem } from '../src/shared/player'

const it = (p: string): PlayerItem => ({ path: p, title: p, kind: 'video' })
const prot = (p: string): boolean => p.startsWith('C:/secret/')

test('HM-1: Home has a Media Player tile that runs the registered Open Media Player command', () => {
  const t = hubTiles({ musicStudio: false }).find((x) => x.id === 'player')
  assert.ok(t && t.group === 'tools' && t.command === 'player.open')
  const c = commandById('player.open')
  assert.ok(c && c.label === 'Open Media Player' && !c.local)
  assert.deepEqual((c.needs ?? []).filter((n) => n.startsWith('project')), [])
  assert.ok(readFileSync('src/renderer/src/store/menuItems.ts', 'utf8').includes("'player.open'"))
  assert.ok(readFileSync('src/renderer/src/App.tsx', 'utf8').includes("'player.open'"))
})

test('HM-1: recents are newest first, de-duplicated, capped, and never hold protected items', () => {
  let list: PlayerItem[] = []
  list = addPlayerRecents(list, [it('C:/a.mp4'), it('C:/b.mp4')], prot)
  assert.deepEqual(list.map((x) => x.path), ['C:/b.mp4', 'C:/a.mp4'])
  list = addPlayerRecents(list, [it('C:/a.mp4'), it('C:/secret/x.mp4'), it('mmlib:abc')], prot)
  assert.deepEqual(list.map((x) => x.path), ['C:/a.mp4', 'C:/b.mp4'])
  const many = addPlayerRecents([], Array.from({ length: 30 }, (_, i) => it(`C:/f${i}.mp4`)), prot)
  assert.equal(many.length, MAX_PLAYER_RECENTS)
  assert.deepEqual(dropProtectedRecents([it('C:/a.mp4'), it('C:/secret/y.mp4'), it('mmlib:z')], prot).map((x) => x.path), ['C:/a.mp4'])
})

test('HM-1: lock forgets the recents and the start panel; nothing is stored on disk', () => {
  const dock = readFileSync('src/renderer/src/components/PlayerDock.tsx', 'utf8')
  assert.ok(/forgetPlayerRecents\(\)/.test(dock))
  const store = readFileSync('src/renderer/src/store/player.ts', 'utf8')
  assert.ok(!/localStorage|writeFile|settings/i.test(store.replace(/\/\*[\s\S]*?\*\//g, '')))
})
