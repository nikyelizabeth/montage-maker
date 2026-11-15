// Guards the key-vault migration: raw key bytes (keyring.keyFor, security.getDataKey) must stay inside
// keyring/security/the JS crypto backend so a native vault can later replace them with opaque handles.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve('src')
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name)
    return e.isDirectory() ? walk(p) : /\.[cm]?tsx?$/.test(e.name) ? [p] : []
  })

// Files allowed to touch the raw key; index.ts only wires keyring.setAppKeySource(getDataKey).
const ALLOWED = new Set(['main/keyring.ts', 'main/security.ts', 'main/index.ts'].map((f) => path.join(ROOT, f)))

test('raw keyFor()/getDataKey() are only used by keyring, security and the app-key wiring', () => {
  const offenders: string[] = []
  for (const file of walk(ROOT)) {
    if (ALLOWED.has(file)) continue
    const text = readFileSync(file, 'utf8')
    if (/\.keyFor\(|\bgetDataKey\b(?!Handle)/.test(text)) offenders.push(path.relative(ROOT, file))
  }
  assert.deepEqual(offenders, [])
})

test('index.ts registers the app key source as a Buffer-or-handle (getDataKeyLive), never the raw getDataKey', () => {
  const text = readFileSync(path.join(ROOT, 'main/index.ts'), 'utf8')
  assert.equal(/\bgetDataKey\b(?!Handle)/.test(text), false)
  const uses = text.split('\n').filter((l) => /\bgetDataKeyLive\b/.test(l) && !/^\s*(getDataKeyLive,|\/\/)/.test(l))
  assert.deepEqual(uses.map((l) => l.trim()), ['keyring.setAppKeySource(getDataKeyLive)'])
})
