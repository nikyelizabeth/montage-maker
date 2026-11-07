import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { buildBundleEntries, bundlePreview, crc32, zipEntries } from '../src/main/diagnosticsBundle'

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
