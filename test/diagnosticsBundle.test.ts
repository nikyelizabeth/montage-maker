import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { buildBundleEntries, bundlePreview, crc32, zipEntries } from '../src/main/diagnosticsBundle'

test('feedback bundle (PQ-6): note redacted, no screenshot unless supplied, entries match the preview', () => {
  const base = { versions: { app: '1' }, hardware: {}, logFiles: [], dumpFiles: [] }
  const without = buildBundleEntries({ ...base, feedback: { note: 'crash at C:\\Users\\alice\\Videos\\trip.mp4 please', workspace: 'video' } })
  const names = without.map((e) => e.name)
  assert.ok(names.includes('feedback.txt'))
  assert.ok(!names.includes('screenshot.png'))
  const fb = without.find((e) => e.name === 'feedback.txt')!.text!
  assert.ok(fb.startsWith('Workspace: video'))
  assert.ok(!fb.includes('alice'), fb)
  assert.ok(without.find((e) => e.name === 'README.txt')!.text!.includes('No screenshot'))
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47])
  const withShot = buildBundleEntries({ ...base, feedback: { note: 'x', workspace: 'music', screenshotPng: png } })
  assert.ok(withShot.some((e) => e.name === 'screenshot.png' && e.bytes === 4))
  assert.equal(bundlePreview(withShot).find((e) => e.name === 'screenshot.png')!.binary, true)
  assert.ok(!buildBundleEntries(base).some((e) => e.name === 'feedback.txt'))
})

test('bundle redacts logs again, previews every entry, and zips with valid crc', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-bundle-'))
  const log = join(dir, 'mirage.log')
  writeFileSync(log, '{"msg":"open C:\\\\Users\\\\nick\\\\Secret Video.mp4 key=sk-abcdefghijklmnopqrstuvwx"}\n')
  const dmp = join(dir, 'a.dmp')
  writeFileSync(dmp, Buffer.from([1, 2, 3, 4]))
  const entries = buildBundleEntries({ versions: { app: '1.0' }, hardware: { gpu: 'x' }, logFiles: [log], dumpFiles: [dmp], now: 0 })
  assert.deepEqual(entries.map((e) => e.name), ['README.txt', 'versions.json', 'hardware.json', 'logs/mirage.log', 'dumps/a.dmp'])
  const logText = entries[3].text ?? ''
  assert.ok(!logText.includes('Secret Video'), logText)
  assert.ok(!logText.includes('sk-abcdefghijklmnop'), logText)
  const prev = bundlePreview(entries)
  assert.equal(prev[4].binary, true)
  assert.equal(prev[4].text, undefined)
  const zip = zipEntries(entries, 0)
  assert.equal(zip.readUInt32LE(0), 0x04034b50)
  const comp = zip.subarray(30 + 'README.txt'.length, 30 + 'README.txt'.length + zip.readUInt32LE(18))
  const raw = inflateRawSync(comp)
  assert.equal(crc32(raw), zip.readUInt32LE(14))
  assert.equal(raw.toString(), entries[0].text)
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50)
})
