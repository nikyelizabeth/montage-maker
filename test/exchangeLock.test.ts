// FIX-REVIEW-1.6.16 L1 / L2 / L4: a lock during a protected save stops it with the unlock message; a lock while a
// protected package opens says "unlock"; plain package reads never follow a junction / symlink out of the package.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { OPEN_LOCKED, openExchange, saveExchange, type ExchangeServiceDeps } from '../src/main/exchangeService'
import { fixtureSong, wav } from './exchangeFixture'

const OPTS = { title: 'My Song', format: 'wav', bitDepth: 24, midi: false }

function deps(o: { dest?: string; open?: string; domain: string | null; key: () => Buffer | null; stems: ExchangeServiceDeps['planStems'] extends (...a: never[]) => Promise<infer R> ? R : never; store?: ExchangeServiceDeps['storeProtectedAudio'] }): ExchangeServiceDeps {
  return {
    chooseSaveTarget: async () => o.dest ?? null,
    chooseOpenFolder: async () => o.open ?? null,
    protectionDomain: () => o.domain,
    areaKey: (d) => (o.domain && d === o.domain ? o.key() : null),
    planStems: async () => o.stems,
    storeProtectedAudio: o.store ?? (async (d) => `mmaudio:${d}:${'b'.repeat(64)}`)
  }
}

test('L1: a lock between stems stops a protected save with the unlock message; nothing is left behind', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exlock-'))
  try {
    const domain = randomBytes(16).toString('hex')
    const key = randomBytes(32)
    let unlocked = true
    let rendered = 0
    const d = deps({
      dest: path.join(dir, 'pkg'),
      domain,
      key: () => (unlocked ? key : null),
      stems: { ok: true, lengthSamples: 10, stems: [
        { name: 'A', render: async () => { rendered++; unlocked = false; return wav(10) } },
        { name: 'B', render: async () => { rendered++; return wav(10) } }
      ] }
    })
    const r = await saveExchange(d, fixtureSong(), {}, OPTS, new AbortController().signal)
    assert.equal(r.ok, false)
    assert.match((r as { error: string }).error, /locked/)
    assert.equal(rendered, 1, 'the second stem is never rendered after the lock')
    assert.deepEqual(readdirSync(dir), [], 'no package and no part folder left')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('L2: a lock while a protected package opens says unlock', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exlock-'))
  try {
    const domain = randomBytes(16).toString('hex')
    const key = randomBytes(32)
    let unlocked = true
    const dest = path.join(dir, 'pkg')
    const stems = { ok: true as const, lengthSamples: 10, stems: [{ name: 'A', render: async () => wav(10) }, { name: 'B', render: async () => wav(12) }] }
    const saved = await saveExchange(deps({ dest, domain, key: () => key, stems }), fixtureSong(), {}, OPTS, new AbortController().signal)
    assert.ok(saved.ok, JSON.stringify(saved))
    const o = await openExchange(deps({
      open: dest,
      domain,
      key: () => (unlocked ? key : null),
      stems,
      store: async (d) => { unlocked = false; return `mmaudio:${d}:${'c'.repeat(64)}` }
    }))
    assert.deepEqual(o, { ok: false, error: OPEN_LOCKED })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('L5 / L1: cancel is flag-gated and sender-scoped; a lock aborts a protected save (exchangeIpc wiring)', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../src/main/exchangeIpc.ts', import.meta.url), 'utf8')
  const cancel = src.slice(src.indexOf("handle('music:exchange:cancel'"), src.indexOf("handle('music:exchange:open'"))
  assert.match(cancel, /if \(!on\(\)\) return OFF/)
  assert.match(cancel, /running\.sender === senderOf\(e\)\.id/)
  assert.match(src, /keyring\.onLock\(\(\) => \{\s*if \(running\?\.protectedSave\) running\.ac\.abort\(\)/)
})

test('L4: a plain package whose stems folder is a junction to another folder is refused', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-exlock-'))
  try {
    const dest = path.join(dir, 'pkg')
    const stems = { ok: true as const, lengthSamples: 10, stems: [{ name: 'A', render: async () => wav(10) }] }
    const saved = await saveExchange(deps({ dest, domain: null, key: () => null, stems }), fixtureSong(), {}, OPTS, new AbortController().signal)
    assert.ok(saved.ok, JSON.stringify(saved))
    // Move the real stems outside and put a junction in their place (same bytes, so only the path check can refuse).
    const outside = path.join(dir, 'outside')
    mkdirSync(outside)
    for (const f of readdirSync(path.join(dest, 'stems'))) {
      const { readFileSync } = await import('node:fs')
      writeFileSync(path.join(outside, f), readFileSync(path.join(dest, 'stems', f)))
    }
    rmSync(path.join(dest, 'stems'), { recursive: true })
    try {
      symlinkSync(outside, path.join(dest, 'stems'), 'junction')
    } catch {
      t.skip('junctions not available here')
      return
    }
    const o = await openExchange(deps({ open: dest, domain: null, key: () => null, stems }))
    assert.equal(o.ok, false)
    assert.match((o as { error: string }).error, /not allowed/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
