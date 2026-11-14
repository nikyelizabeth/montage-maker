/**
 * Main-process track-transfer copy hardening (traversal, foreign refs, symlinks).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  allowlistFromMusicSection,
  executeMediaCopy,
  isResolvedPathInsideDir,
  normalizeTransferRef
} from '../src/main/trackTransfer'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import type { MediaCopyPlanItem } from '../src/shared/music/trackTransfer'

async function withTemp<T>(fn: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-track-xfer-'))
  try {
    return await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

function planItem(over: Partial<MediaCopyPlanItem> & Pick<MediaCopyPlanItem, 'ref' | 'destSourceId'>): MediaCopyPlanItem {
  return {
    sourceId: over.sourceId ?? 'src1',
    ref: over.ref,
    copyMode: over.copyMode ?? 'plain',
    destSourceId: over.destSourceId,
    name: over.name ?? 'clip',
    duration: over.duration ?? 1,
    channels: over.channels ?? 2,
    sampleRate: over.sampleRate ?? 48000
  }
}

function sectionWithRef(ref: string): MusicSection {
  const s = emptyMusicSection(48000)
  return {
    ...s,
    sources: [
      {
        id: 'src1',
        ref,
        name: 'clip',
        duration: 1,
        channels: 2,
        sampleRate: 48000
      }
    ]
  }
}

test('isResolvedPathInsideDir rejects escape via .. segments', () => {
  const dir = path.resolve('/tmp/track-import/abc')
  const escape = path.resolve(dir, '..', '..', 'x')
  assert.equal(isResolvedPathInsideDir(escape, dir), false)
  assert.equal(isResolvedPathInsideDir(path.join(dir, 'ok-file.wav'), dir), true)
})

test('traversal destSourceId is rejected', async () => {
  await withTemp(async (root) => {
    const src = path.join(root, 'in.wav')
    await writeFile(src, 'audio')
    const dest = path.join(root, 'dest')
    const allow = allowlistFromMusicSection(sectionWithRef(src))
    const r = await executeMediaCopy(
      [planItem({ ref: src, destSourceId: '../../escape' })],
      dest,
      { allowlist: allow }
    )
    assert.equal(r.copied.length, 0)
    assert.equal(r.failed.length, 1)
    assert.match(r.failed[0]!.reason ?? '', /destination source id is invalid/i)
  })
})

test('foreign ref outside allowlist is rejected', async () => {
  await withTemp(async (root) => {
    const allowed = path.join(root, 'allowed.wav')
    const foreign = path.join(root, 'foreign.wav')
    await writeFile(allowed, 'a')
    await writeFile(foreign, 'secret')
    const dest = path.join(root, 'dest')
    const allow = allowlistFromMusicSection(sectionWithRef(allowed))
    const r = await executeMediaCopy(
      [planItem({ ref: foreign, destSourceId: 'dest1' })],
      dest,
      { allowlist: allow }
    )
    assert.equal(r.copied.length, 0)
    assert.equal(r.failed.length, 1)
    assert.match(r.failed[0]!.reason ?? '', /not in the allowed source set/i)
  })
})

test('symlink source is rejected', async () => {
  await withTemp(async (root) => {
    const real = path.join(root, 'real.wav')
    const link = path.join(root, 'link.wav')
    await writeFile(real, 'audio')
    try {
      await symlink(real, link)
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : ''
      if (code === 'EPERM' || code === 'ENOTSUP' || code === 'EACCES') {
        // Windows without Developer Mode cannot create file symlinks; skip.
        return
      }
      throw err
    }
    const dest = path.join(root, 'dest')
    const allow = allowlistFromMusicSection(sectionWithRef(link))
    const r = await executeMediaCopy(
      [planItem({ ref: link, destSourceId: 'dest1' })],
      dest,
      { allowlist: allow }
    )
    assert.equal(r.copied.length, 0)
    assert.equal(r.failed.length, 1)
    assert.match(r.failed[0]!.reason ?? '', /symbolic link/i)
  })
})

test('valid import copies under destDir', async () => {
  await withTemp(async (root) => {
    const src = path.join(root, 'guitar.wav')
    await writeFile(src, 'wav-bytes')
    const dest = path.join(root, 'dest')
    const allow = allowlistFromMusicSection(sectionWithRef(src))
    const r = await executeMediaCopy(
      [planItem({ ref: src, destSourceId: 'tt-abc-1' })],
      dest,
      { allowlist: allow }
    )
    assert.equal(r.failed.length, 0, r.failed[0]?.reason ?? '')
    assert.equal(r.copied.length, 1)
    const out = r.copied[0]?.ref
    assert.equal(typeof out, 'string')
    if (typeof out !== 'string') return
    assert.equal(isResolvedPathInsideDir(out, dest), true)
    assert.equal(await readFile(out, 'utf8'), 'wav-bytes')
    assert.equal(path.basename(out), 'tt-abc-1-guitar.wav')
  })
})

test('protected .mmenc source stays ciphertext mode', async () => {
  await withTemp(async (root) => {
    const sealedDir = path.join(root, 'protected-audio', 'dom')
    await mkdir(sealedDir, { recursive: true })
    const src = path.join(sealedDir, 'deadbeef.mmenc')
    await writeFile(src, 'CIPHERTEXT')
    const dest = path.join(root, 'dest')
    const allow = allowlistFromMusicSection(sectionWithRef(src))
    assert.ok(allow.protectedRefs.has(normalizeTransferRef(src)))
    const r = await executeMediaCopy(
      [planItem({ ref: src, destSourceId: 'sealed1', copyMode: 'plain' })],
      dest,
      { allowlist: allow }
    )
    assert.equal(r.failed.length, 0, r.failed[0]?.reason ?? '')
    const copied = r.copied[0]
    assert.equal(copied?.copyMode, 'ciphertext')
    if (!copied) return
    assert.equal(await readFile(copied.ref, 'utf8'), 'CIPHERTEXT')
  })
})

test('missing allowlist refuses all items', async () => {
  await withTemp(async (root) => {
    const src = path.join(root, 'a.wav')
    await writeFile(src, 'x')
    const r = await executeMediaCopy(
      [planItem({ ref: src, destSourceId: 'd1' })],
      path.join(root, 'dest'),
      { allowlist: null }
    )
    assert.equal(r.copied.length, 0)
    assert.match(r.failed[0]!.reason ?? '', /allowlist is missing/i)
  })
})

test('reference mode only for mmlib refs in allowlist', async () => {
  await withTemp(async (root) => {
    const lib = 'mmlib:11111111-1111-1111-1111-111111111111'
    const allow = allowlistFromMusicSection(sectionWithRef(lib))
    const ok = await executeMediaCopy(
      [planItem({ ref: lib, destSourceId: 'd1', copyMode: 'reference' })],
      path.join(root, 'dest'),
      { allowlist: allow }
    )
    assert.equal(ok.copied.length, 1)
    assert.equal(ok.copied[0]!.copyMode, 'reference')

    const file = path.join(root, 'plain.wav')
    await writeFile(file, 'x')
    const allowFile = allowlistFromMusicSection(sectionWithRef(file))
    const bad = await executeMediaCopy(
      [planItem({ ref: file, destSourceId: 'd2', copyMode: 'reference' })],
      path.join(root, 'dest2'),
      { allowlist: allowFile }
    )
    assert.equal(bad.copied.length, 0)
    assert.match(bad.failed[0]!.reason ?? '', /library refs/i)
  })
})
