/**
 * FC4 — Foundations Stage 1 asset/security integrity.
 * Protected derivatives must not land in the shared render cache; staging cleanup contracts hold;
 * Asset identity stays a single registry (fail, not WARN, on duplicates).
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { renderDirs, readsProtectedContent } from '../../src/main/privateRender'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('protected export dirs never resolve to the shared render cache', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mm-fc4-priv-'))
  try {
    const sharedCache = path.join(root, 'render-cache')
    const sharedWork = path.join(root, 'shared-work')
    const priv = path.join(root, 'job-xyz')
    await mkdir(priv, { recursive: true })
    const shared = { cache: sharedCache, work: async () => sharedWork }
    const d = renderDirs(shared, priv)
    assert.notEqual(d.cache, sharedCache)
    assert.equal(d.cache, path.join(priv, 'cache'))
    const work = await d.work()
    assert.equal(path.dirname(work), priv)
    assert.ok(!work.startsWith(sharedWork))
    assert.equal(existsSync(sharedCache), false)
    await mkdir(d.cache, { recursive: true })
    await writeFile(path.join(d.cache, 'clip-derived.mp4'), 'plaintext-derivative')
    assert.equal(existsSync(path.join(sharedCache, 'clip-derived.mp4')), false)
    assert.equal(existsSync(path.join(d.cache, 'clip-derived.mp4')), true)
    await rm(priv, { recursive: true, force: true })
    assert.equal(existsSync(path.join(d.cache, 'clip-derived.mp4')), false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('readsProtectedContent detects mmlib and project password (broker gate for privateDir)', () => {
  assert.equal(readsProtectedContent({ media: [{ path: 'C:\\a.mp4' }] }), false)
  assert.equal(readsProtectedContent({ media: [{ path: `mmlib:${'12345678-1234-1234-1234-123456789abc'}.mp4` }] }), true)
  assert.equal(readsProtectedContent({}, 'cd'.repeat(16)), true)
})

test('access.ts: protected derivatives use encrypted Library cache + staging cleanup (not shared render-cache)', async () => {
  const src = await readFile(path.join(ROOT, 'src/main/library/access.ts'), 'utf8')
  // Encrypted per-area derivatives (thumbs/proxies/waves) under Library/cache/<domain>/…
  assert.match(src, /export const cacheDir[\s\S]*?path\.join\(s\.root,\s*'cache',\s*domainName\(domain\),\s*kind\)/)
  assert.match(src, /export async function writeEncrypted[\s\S]*?encryptChunked/)
  // Staging plaintext copies live under workRoot()/staging, never render-cache
  assert.match(src, /const stagingRoot = \(\): string => path\.join\(workRoot\(\),\s*'staging'\)/)
  assert.equal(src.includes('render-cache'), false, 'access.ts must not reference the shared render-cache')
  assert.match(src, /export async function privateJobDir[\s\S]*?path\.join\(stagingRoot\(\),\s*'jobs'\)/)
  // Staging cleanup on lock / crash
  assert.match(src, /export async function clearStaging[\s\S]*?await rm\(dir,\s*\{\s*recursive:\s*true,\s*force:\s*true\s*\}\)/)
  assert.match(src, /export async function cleanStaleStaging[\s\S]*?await rm\(stagingRoot\(\),\s*\{\s*recursive:\s*true,\s*force:\s*true\s*\}\)/)
  // Media broker registration
  assert.match(src, /registerProtectedAccess\(\{/)
})

test('privateRender.ts routes protected exports through privateDir cache only', async () => {
  const src = await readFile(path.join(ROOT, 'src/main/privateRender.ts'), 'utf8')
  assert.match(src, /nothing made from protected content lands in the shared cache/)
  assert.match(src, /export function renderDirs\(shared: RenderDirs, privateDir\?: string\)/)
  assert.match(src, /cache: path\.join\(privateDir,\s*'cache'\)/)
})

test('FAIL (not WARN): only one export interface Asset under src/; no *asset-registry* packages', async () => {
  const assetIface = /export\s+interface\s+Asset\b/
  const hits: string[] = []
  async function walk(dir: string): Promise<void> {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === 'dist' || e.name === 'out' || e.name === '.git' || e.name === 'build') continue
      const full = path.join(dir, e.name)
      if (e.isDirectory()) {
        if (/asset-registry/i.test(e.name)) {
          assert.fail(`duplicate asset-registry package directory: ${path.relative(ROOT, full)}`)
        }
        await walk(full)
        continue
      }
      if (!/\.[cm]?[jt]sx?$/.test(e.name)) continue
      const text = await readFile(full, 'utf8')
      if (assetIface.test(text)) hits.push(path.relative(ROOT, full).replace(/\\/g, '/'))
    }
  }
  await walk(path.join(ROOT, 'src'))
  assert.deepEqual(hits, ['src/shared/library.ts'], `Asset interface must stay single-registry; found: ${hits.join(', ')}`)

  const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8')) as { name?: string }
  assert.ok(!/asset-registry/i.test(pkg.name ?? ''), `package name must not be an asset-registry: ${pkg.name}`)
})
