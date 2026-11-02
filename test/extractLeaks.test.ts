import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FAILURE_CODES, describeFailure } from '../src/shared/extractCompat'
import { fileNameFor, parseHls, redact } from '../src/shared/extract'
import { applyOp, emptyIndex, persistableSource, sourceAfterTransfer, sourceFromPage, type Asset, type AssetSource, type DomainIndex } from '../src/shared/library'

const TOKEN = 'SECRET_TOKEN_9f3a'
const url = `https://user:pw${TOKEN}@cdn.example.com/v/clip.mp4?sig=${TOKEN}&exp=1#t=${TOKEN}`

const asset = (id: string, extra: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'video',
  storage: { type: 'object', object: `ab/${id}`, encrypted: false },
  originalName: `${id}.mp4`,
  size: 1,
  mtimeMs: 1,
  folderId: null,
  favorite: false,
  tags: [],
  importedAt: '2026-04-01T00:00:00.000Z',
  prep: 'ready',
  version: 1,
  origin: 'download',
  ...extra
})

test('no message, name, record or provenance built from an address carries its token', () => {
  const page = `https://www.example.com/watch/clip?token=${TOKEN}&sig=1#frag${TOKEN}`
  const src = sourceFromPage(`https://u:${TOKEN}@www.example.com/watch/clip?token=${TOKEN}#${TOKEN}`, `Title ${TOKEN.slice(0, 3)}`)
  assert.ok(src && !JSON.stringify(src).includes(TOKEN))
  assert.ok(!redact(url).includes(TOKEN) && !redact(page).includes(TOKEN))
  assert.ok(!fileNameFor({ url, title: 'Clip', mime: 'video/mp4', kind: 'video' }).includes(TOKEN))
  for (const code of FAILURE_CODES) for (const mode of ['standard', 'enhanced'] as const) assert.ok(!describeFailure(code, mode, 500).message.includes(TOKEN), code)
  // The job record that is saved for an unencrypted destination holds only the sanitised page.
  const job = JSON.stringify({ library: { folderId: null, domain: null, keepFile: false, source: src } })
  assert.ok(!job.includes(TOKEN) && !job.includes('token') && !job.includes('?'))
  // A playlist's segment addresses (which may be signed) are never part of a parse result's refusal text.
  const refused = parseHls(`#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="https://k.example.com/k?sig=${TOKEN}"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST`, 'https://x.com/i.m3u8')
  assert.equal(refused.type, 'refused')
  assert.ok(!JSON.stringify(refused).includes(TOKEN))
})

test('the extractor never writes an address into a message, log or note', () => {
  const text = readFileSync(new URL('../src/main/extract.ts', import.meta.url), 'utf8')
  assert.ok(!/console\.|logger|log\(/.test(text), 'no logging in the extractor')
  // Template strings may name an address only through redact().
  for (const m of text.matchAll(/`[^`]*\$\{([^}]*)\}[^`]*`/g)) {
    const expr = m[1]!
    assert.ok(!/\burl\b|\.url\b|\.href\b|\.search\b/i.test(expr) || /redact\(/.test(expr), `address interpolated: ${expr}`)
  }
  const jobs = readFileSync(new URL('../src/shared/jobs.ts', import.meta.url), 'utf8')
  assert.ok(!/ExtractProgress[\s\S]{0,900}\burl\b/.test(jobs.slice(jobs.indexOf('interface ExtractProgress'), jobs.indexOf('interface JobSummary'))), 'progress shown in the UI holds no address')
})

test('provenance is persisted with a job only for unencrypted destinations, and never crosses into an unencrypted index', () => {
  assert.equal(persistableSource(null), true)
  assert.equal(persistableSource('S'), false)
  const s: AssetSource = { page: 'https://a.com/x', at: '2026-11-02T00:00:00Z' }
  assert.equal(sourceAfterTransfer(s, null), undefined)
  assert.equal(sourceAfterTransfer(s, 'S'), s)
  assert.equal(sourceAfterTransfer(undefined, 'S'), undefined)
})

test('editing and removing a download source is cleaned like the original and needs the item open', () => {
  const ix: DomainIndex = { ...emptyIndex(null), assets: [asset('a', { source: { page: 'https://a.com/x', title: 'Old', at: '2026-01-01T00:00:00Z' } }), asset('b')] }
  let n = 0
  const run = (ids: string[], page: string, title = ''): ReturnType<typeof applyOp> => applyOp([ix], { op: 'setSource', ids, page, title }, () => `id${++n}`, '2026-11-02T00:00:00Z')
  let r = run(['a'], `https://edit.example.com/p?token=${TOKEN}#f`, 'New')
  assert.ok(!r.error && r.changed.length === 1)
  assert.deepEqual(ix.assets[0]!.source, { page: 'https://edit.example.com/p', title: 'New', at: '2026-01-01T00:00:00Z' })
  r = run(['b'], 'https://b.com/p')
  assert.equal(ix.assets[1]!.source?.at, '2026-11-02T00:00:00Z')
  r = run(['a'], 'ftp://nope')
  assert.ok(r.error && ix.assets[0]!.source?.page === 'https://edit.example.com/p')
  r = run(['a'], 'file:///c:/x.mp4')
  assert.ok(r.error)
  r = run(['a'], '  ')
  assert.ok(!r.error && ix.assets[0]!.source === undefined)
  // A locked or missing item is reported, not silently ignored.
  assert.ok(run(['zzz'], 'https://a.com').error)
  assert.ok(!JSON.stringify(ix).includes(TOKEN))
})
