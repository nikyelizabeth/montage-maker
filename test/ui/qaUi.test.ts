import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
// @ts-expect-error plain .mjs helper
import { startFresh } from '../../planning/app/checks/lib/fresh.mjs'
// @ts-expect-error plain .mjs helper
import { decodePng, diffImages } from '../../scripts/qa-ui/png.mjs'
// @ts-expect-error plain .mjs helper
import { blocks, renderReport, summarize } from '../../scripts/qa-ui/report.mjs'
// @ts-expect-error plain .mjs helper
import { scanControls, clickCountStage, splitCombos, mergeResults, reservePortRanges, resolveShardGroups, parseShard, plannedShardCheckCount, plannedAllShardsCheckCount, PR_CHECK_TOTAL, prComboCheckCount } from '../../scripts/qa-ui/run.mjs'

function crc(buf: Buffer): number {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return ~c >>> 0
}
const chunk = (type: string, body: Buffer): Buffer => {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(body.length, 0)
  head.write(type, 4, 'latin1')
  const tail = Buffer.alloc(4)
  tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body])), 0)
  return Buffer.concat([head, body, tail])
}
/** An RGBA PNG with the given per-row filter (0 none, 1 sub, 2 up) applied to `rgba` (w*h*4 bytes). */
function makePng(w: number, h: number, rgba: number[], filter = 0): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const rows: number[] = []
  for (let y = 0; y < h; y++) {
    rows.push(filter)
    for (let x = 0; x < w * 4; x++) {
      const v = rgba[y * w * 4 + x]
      const left = x >= 4 ? rgba[y * w * 4 + x - 4] : 0
      const up = y > 0 ? rgba[(y - 1) * w * 4 + x] : 0
      rows.push((filter === 1 ? v - left : filter === 2 ? v - up : v) & 255)
    }
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))])
}

test('png: decodes none/sub/up filtered rows to the same pixels', () => {
  const px = [10, 20, 30, 255, 200, 100, 50, 255, 1, 2, 3, 255, 250, 251, 252, 255]
  for (const f of [0, 1, 2]) {
    const img = decodePng(makePng(2, 2, px, f))
    assert.equal(img.width, 2)
    assert.deepEqual([...img.data], px)
  }
})

test('png: rejects non-PNG data', () => {
  assert.throws(() => decodePng(Buffer.from('nope')), /not a PNG/)
})

test('diff: identical = 0, within tolerance = 0, over tolerance counts, size mismatch = 1', () => {
  const a = decodePng(makePng(2, 1, [0, 0, 0, 255, 100, 100, 100, 255]))
  const same = decodePng(makePng(2, 1, [0, 0, 0, 255, 100, 100, 100, 255]))
  const near = decodePng(makePng(2, 1, [5, 0, 0, 255, 100, 100, 100, 255]))
  const far = decodePng(makePng(2, 1, [0, 0, 0, 255, 140, 100, 100, 255]))
  const wide = decodePng(makePng(1, 1, [0, 0, 0, 255]))
  assert.equal(diffImages(a, same).ratio, 0)
  assert.equal(diffImages(a, near, 8).differing, 0)
  assert.equal(diffImages(a, far, 8).differing, 1)
  assert.equal(diffImages(a, far, 8).ratio, 0.5)
  assert.equal(diffImages(a, wide).sizeMismatch, true)
  assert.equal(diffImages(a, wide).ratio, 1)
})

test('report: critical/high fail or untested block; medium/low do not; untested is never a pass', () => {
  const r = (severity: string, status: string) => ({ stage: 's', id: `${severity}-${status}`, severity, status, detail: '' })
  assert.equal(blocks(r('critical', 'fail')), true)
  assert.equal(blocks(r('high', 'untested')), true)
  assert.equal(blocks(r('high', 'pass')), false)
  assert.equal(blocks(r('medium', 'fail')), false)
  const s = summarize([r('high', 'pass'), r('medium', 'fail'), r('high', 'untested')])
  assert.equal(s.ok, false)
  assert.equal(s.passed, 1)
  assert.equal(summarize([r('high', 'pass'), r('low', 'fail')]).ok, true)
  const md = renderReport({ version: '9.9.9', date: '2026-11-07', results: [r('high', 'fail'), r('low', 'pass')] })
  assert.match(md, /Result: FAIL/)
  assert.match(md, /\| high \| fail \| s \| high-fail/)
})

test('controls: the scan counts raw controls outside ui/ and the committed allowlist is not exceeded', async () => {
  const { readFileSync } = await import('node:fs')
  const allow = JSON.parse(readFileSync('scripts/qa-ui/control-allowlist.json', 'utf8')) as Record<string, number>
  const cur = scanControls() as Record<string, number>
  assert.ok(Object.keys(cur).length > 50)
  assert.ok(!Object.keys(cur).some((f) => f.startsWith('src/renderer/src/ui/')))
  for (const [f, n] of Object.entries(cur)) assert.ok(n <= (allow[f] ?? 0), `${f}: ${n} raw controls, allowed ${allow[f] ?? 0}`)
})

test('click count stage: pass at >= 25% fewer clicks, fail high below it, untested when results are missing', async () => {
  const { mkdtempSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'qa-click-'))
  const rows = (c: number[]): unknown[] => [{ job: 0, status: 'info', clicks: 9 }, ...c.map((clicks, i) => ({ job: i + 4, status: 'measured', clicks }))]
  assert.equal(clickCountStage(dir).status, 'untested')
  writeFileSync(join(dir, 'ux-click-count-results-old.json'), JSON.stringify(rows([4, 4, 4, 4])))
  writeFileSync(join(dir, 'ux-click-count-results.json'), JSON.stringify(rows([3, 3, 3, 3])))
  const ok = clickCountStage(dir)
  assert.equal(ok.status, 'pass')
  assert.match(ok.detail, /16 -> 12 clicks \(25\.0% fewer\)/)
  writeFileSync(join(dir, 'ux-click-count-results.json'), JSON.stringify(rows([4, 4, 3, 4])))
  const bad = clickCountStage(dir)
  assert.equal(bad.status, 'fail')
  assert.equal(bad.severity, 'high')
})


test('shards partition size/scale groups once, retaining the theme sequence', () => {
  const serial = splitCombos('pr', '', 1).flat()
  assert.equal(serial.length, 4)
  assert.deepEqual(splitCombos('pr', '', 4).flat().sort(), [...serial].sort())
  assert.deepEqual(splitCombos('pr', '1920x1080@150', 4), [['1920x1080@150']])
  assert.deepEqual(splitCombos('pr', '', 3).flat(), serial)
  assert.equal(splitCombos('nightly', '', 4).flat().length, 6)
  assert.equal(splitCombos('smoke', '', 4).length, 1)
  for (const n of [0, -1, 1.5, NaN]) assert.throws(() => splitCombos('pr', '', n))
  assert.throws(() => splitCombos('pr', 'bad', 4))
})

test('parseShard accepts K/N and rejects bad specs', () => {
  assert.deepEqual(parseShard('1/4'), { index: 1, count: 4 })
  assert.deepEqual(parseShard('4/4'), { index: 4, count: 4 })
  for (const bad of ['', '1', '0/4', '5/4', '1/0', 'a/b', '1/4/5', '1.5/4']) assert.throws(() => parseShard(bad))
})

test('resolveShardGroups selects one CI shard and rejects --shard with --shards', () => {
  const one = resolveShardGroups(['--shard=1/4'], 'pr')
  assert.deepEqual(one.groups, [['1366x768@100']])
  assert.equal(one.shardIndex, 1)
  assert.equal(one.skipCommon, false)
  const two = resolveShardGroups(['--shard=2/4'], 'pr')
  assert.deepEqual(two.groups, [['1366x768@150']])
  assert.equal(two.skipCommon, true)
  const four = resolveShardGroups(['--shard=4/4'], 'pr')
  assert.deepEqual(four.groups, [['1920x1080@150']])
  assert.throws(() => resolveShardGroups(['--shard=1/4', '--shards=4'], 'pr'))
  assert.throws(() => resolveShardGroups(['--shard=5/4'], 'pr'))
})

test('four pr shards planned check counts sum to exactly 730', () => {
  assert.equal(prComboCheckCount(100), 198)
  assert.equal(prComboCheckCount(150), 159)
  const groups = splitCombos('pr', '', 4)
  assert.equal(groups.length, 4)
  const counts = [1, 2, 3, 4].map((i) => plannedShardCheckCount(i, 4, groups))
  assert.deepEqual(counts, [214, 159, 198, 159])
  assert.equal(counts.reduce((a, b) => a + b, 0), PR_CHECK_TOTAL)
  assert.equal(plannedAllShardsCheckCount(groups), 730)
  assert.equal(PR_CHECK_TOTAL, 730)
})

test('merge keeps all findings deterministically and rejects duplicate rows', () => {
  const a = { stage: 'visual', id: 'a', status: 'fail', severity: 'high', detail: 'real difference' }
  const b = { stage: 'a11y', id: 'b', status: 'untested', severity: 'high', detail: 'unreachable' }
  assert.deepEqual(mergeResults([[a], [b]]), [a, b])
  assert.deepEqual(mergeResults([[a], [b]]), mergeResults([[a, b]]))
  assert.equal(summarize(mergeResults([[a], [b]])).blockers.length, 2)
  assert.throws(() => mergeResults([[a], [a]]), /Duplicate shard result/)
})


test('debugging port reservations hold disjoint ranges and release them', async () => {
  const { createServer } = await import('node:net')
  const reservation = await reservePortRanges(4)
  try {
    assert.equal(new Set(reservation.ports).size, 4)
    for (const a of reservation.ports) for (const b of reservation.ports) if (a !== b) assert.ok(Math.abs(a - b) >= 16)
    const server = createServer()
    await assert.rejects(new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(reservation.ports[0] + 1, '127.0.0.1', () => resolve())
    }), /EADDRINUSE/)
  } finally { await reservation.release() }
})


test('fresh synthetic settings refuse existing plain and encrypted profiles before launching', async () => {
  for (const name of ['settings.json', 'settings.enc']) {
    const data = mkdtempSync(path.join(tmpdir(), 'mm-qa-seed-test-'))
    const original = 'existing profile must survive'
    try {
      writeFileSync(path.join(data, name), original)
      await assert.rejects(startFresh({ data, initialSettings: { libraryDir: 'unused' } }), name.endsWith('.enc') ? /Refusing to seed encrypted settings/ : /EEXIST/)
      assert.equal(readFileSync(path.join(data, name), 'utf8'), original)
    } finally { rmSync(data, { recursive: true, force: true }) }
  }
})
