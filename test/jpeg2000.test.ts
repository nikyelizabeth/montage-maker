import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  dciCodeValues, dciMaxFrameBytes, filterPath, isJ2kExt, j2kEncodeArgs, j2kMuxArgs, j2kOutputPath, j2kPixFmt, j2kProblem,
  J2K_DEFAULTS, xyzCubes, xyzFilter, type J2kOptions
} from '../src/shared/jpeg2000'
import { backendById, isAllowed } from '../src/shared/codecBackends'
import { IMAGE_EXTS, PROXY_IMAGE_EXTS, VIDEO_EXTS } from '../src/shared/types'
import { needsImagePipeFor } from '../src/shared/stillGif'
import { decodeJ2k } from '../src/main/j2kDecode'
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

test('import lists: J2K stills are photos with a preview proxy and an app-side decode; MXF is video', () => {
  for (const e of ['.jp2', '.j2k', '.j2c']) {
    assert.ok(IMAGE_EXTS.includes(e) && PROXY_IMAGE_EXTS.includes(e) && needsImagePipeFor(e), e)
  }
  assert.ok(VIDEO_EXTS.includes('.mxf'))
  assert.ok(PROXY_IMAGE_EXTS.includes('.heic') && PROXY_IMAGE_EXTS.includes('.tiff'), 'existing proxy formats kept')
})

const opts = (o: Partial<J2kOptions>): J2kOptions => ({ ...J2K_DEFAULTS, ...o })

test('encode args: 5/3 lossless, 9/7 visually lossless, codestream vs jp2, pixel formats per depth', () => {
  assert.deepEqual(j2kEncodeArgs(J2K_DEFAULTS), ['-c:v', 'jpeg2000', '-pred', 'dwt53', '-format', 'jp2', '-pix_fmt', 'gbrp12le'])
  assert.deepEqual(j2kEncodeArgs(opts({ mode: 'visually-lossless', depth: 8, fileType: 'j2c' })), ['-c:v', 'jpeg2000', '-pred', 'dwt97int', '-q:v', '3', '-format', 'j2k', '-pix_fmt', 'rgb24'])
  assert.equal(j2kEncodeArgs(opts({ wrapper: 'mxf' }))[5], 'j2k', 'MXF wraps a bare codestream')
  assert.deepEqual([8, 10, 12, 16].map((depth) => j2kPixFmt({ depth: depth as 8, colour: 'rgb' })), ['rgb24', 'gbrp10le', 'gbrp12le', 'rgb48le'])
  assert.equal(j2kPixFmt({ depth: 12, colour: 'xyz' }), 'gbrp12le')
})

test('problems: XYZ is 12-bit only and never in a .jp2 (its header would say RGB)', () => {
  assert.equal(j2kProblem(J2K_DEFAULTS), null)
  assert.match(j2kProblem(opts({ colour: 'xyz', depth: 16, fileType: 'j2c' }))!, /12-bit/)
  assert.match(j2kProblem(opts({ colour: 'xyz', fileType: 'jp2' }))!, /\.j2c/)
  assert.equal(j2kProblem(opts({ colour: 'xyz', wrapper: 'mxf' })), null)
  // 3514mb1a: one sentence, the same for either locked select of a sequence (the Advanced view shows it once).
  const seq = j2kProblem(opts({ colour: 'xyz', depth: 16, fileType: 'jp2' }))!
  assert.equal(seq, j2kProblem(opts({ colour: 'xyz', fileType: 'jp2' })))
  assert.match(seq, /12-bit .*\.j2c/)
  assert.equal(seq.split('. ').length, 1, 'one sentence')
  assert.equal(j2kProblem(opts({ colour: 'xyz', wrapper: 'mxf', depth: 8 })), 'Cinema colour (X′Y′Z′) is always 12-bit.')
  assert.throws(() => j2kEncodeArgs(opts({ colour: 'xyz', depth: 8, fileType: 'j2c' })))
})

test('paths, muxers, extensions, DCI numbers', () => {
  assert.equal(j2kOutputPath('C:/out/film', J2K_DEFAULTS), 'C:/out/film_%06d.jp2')
  assert.equal(j2kOutputPath('C:/out/film', opts({ wrapper: 'mxf' })), 'C:/out/film.mxf')
  assert.deepEqual(j2kMuxArgs(J2K_DEFAULTS), ['-f', 'image2', '-start_number', '1'])
  assert.deepEqual(j2kMuxArgs(opts({ wrapper: 'mxf' })), ['-f', 'mxf'])
  assert.ok(['.JP2', '.j2k', '.j2c'].every(isJ2kExt) && !isJ2kExt('.jpg') && !isJ2kExt('.jpx'))
  // D65 Rec.709 white at 48 cd/m² → the X'Y'Z' code values DCP tools write for it.
  assert.deepEqual(dciCodeValues([1, 1, 1]), [3883, 3960, 4092])
  assert.deepEqual(dciCodeValues([0, 0, 0]), [0, 0, 0])
  assert.equal(dciMaxFrameBytes(24), 1302083)
  assert.equal(filterPath('C:\\Temp\\a b,c\\x.cube'), 'C\\\\:/Temp/a b\\,c/x.cube')
})

test('registry: native jpeg2000 backend is private-only (patent review pending) and implemented (JPEG 2000 master export, 3514mb)', () => {
  const b = backendById('jpeg2000')!
  assert.equal(b.codec, 'jpeg2000')
  assert.equal(b.status, 'implemented')
  assert.equal(b.licence, 'lgpl')
  assert.equal(b.patent, 'pending-review')
  assert.equal(isAllowed(b, 'private', 'win'), true)
  assert.equal(isAllowed(b, 'public-safe', 'win'), false)
})

// ---------- real FFmpeg (the self-built binary; skipped where it is missing) ----------

const root = process.cwd()
const FF = join(root, 'vendor/ffmpeg/ffmpeg.exe')
const FP = join(root, 'vendor/ffmpeg/ffprobe.exe')
const real = { skip: !(existsSync(FF) && existsSync(FP)) && 'no vendor ffmpeg/ffprobe' }
const ff = (args: string[], input?: Buffer): Buffer => execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { windowsHide: true, input, maxBuffer: 1 << 28 })
const md5s = (args: string[]): string[] =>
  ff([...args, '-f', 'framemd5', '-']).toString('utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim())
const probe = (file: string): string => execFileSync(FP, ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_name,width,height,nb_read_packets', '-of', 'csv=p=0', file], { encoding: 'utf8', windowsHide: true }).trim()
const withDir = (fn: (dir: string) => void): void => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-j2k test,dir-'))
  try { fn(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}
const SRC = ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=24', '-frames:v', '3']

test('real: lossless 5/3 sequences decode bit-exact at 8/10/12/16-bit, .jp2 and .j2c', real, () => withDir((dir) => {
  for (const depth of [8, 10, 12, 16] as const) for (const fileType of ['jp2', 'j2c'] as const) {
    const o = opts({ depth, fileType })
    const out = j2kOutputPath(join(dir, `d${depth}`), o)
    ff([...SRC, ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out])
    assert.equal(readdirSync(dir).filter((f) => f.startsWith(`d${depth}_`) && f.endsWith(fileType)).length, 3)
    assert.equal(probe(out.replace('%06d', '000001')), 'jpeg2000,320,240,1')
    assert.deepEqual(md5s(['-framerate', '24', '-i', out, '-pix_fmt', j2kPixFmt(o)]), md5s([...SRC, '-pix_fmt', j2kPixFmt(o)]), `${depth}-bit ${fileType}`)
  }
}))

test('real: 12-bit precision kept — all 4096 code values survive a lossless round trip', real, () => withDir((dir) => {
  const W = 64, H = 64 // 4096 pixels, one per 12-bit code; G/B/R planes get different orders
  const raw = Buffer.alloc(W * H * 3 * 2)
  for (let p = 0; p < 3; p++) for (let i = 0; i < W * H; i++) raw.writeUInt16LE(p === 0 ? i : p === 1 ? 4095 - i : (i * 7) % 4096, (p * W * H + i) * 2)
  const o = opts({ fileType: 'j2c' })
  const out = j2kOutputPath(join(dir, 'p12'), o)
  ff(['-f', 'rawvideo', '-pix_fmt', 'gbrp12le', '-s', `${W}x${H}`, '-i', 'pipe:0', ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out], raw)
  const back = ff(['-i', out.replace('%06d', '000001'), '-f', 'rawvideo', '-pix_fmt', 'gbrp12le', 'pipe:1'])
  assert.equal(Buffer.compare(back, raw), 0)
}))

test('real: X′Y′Z′ filter (LUTs in a folder with spaces/commas) gives the DCI code values within 1', real, () => withDir((dir) => {
  for (const [name, text] of Object.entries(xyzCubes())) writeFileSync(join(dir, name), text)
  const o = opts({ colour: 'xyz', fileType: 'j2c' })
  const colours: Array<[string, [number, number, number]]> = [['white', [1, 1, 1]], ['black', [0, 0, 0]], ['0x808080', [128, 128, 128]], ['red', [255, 0, 0]], ['0x204060', [32, 64, 96]]]
  for (const [c, rgb8] of colours) {
    const out = j2kOutputPath(join(dir, `x-${c}`), o)
    ff(['-f', 'lavfi', '-i', `color=c=${c}:s=16x16,format=rgb48le`, '-frames:v', '1', '-vf', xyzFilter(dir), ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out])
    const back = ff(['-i', out.replace('%06d', '000001'), '-f', 'rawvideo', '-pix_fmt', 'gbrp12le', 'pipe:1'])
    const px = 16 * 16 * 2
    const got = [back.readUInt16LE(2 * px), back.readUInt16LE(0), back.readUInt16LE(px)] // planes G,B,R → X in R, Y in G, Z in B
    const lin = rgb8.map((v) => (c === 'white' ? 1 : Math.pow(v / 255, 2.4))) as [number, number, number]
    const want = dciCodeValues(lin)
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i] - want[i]) <= 1, `${c}: got ${got} want ${want}`)
  }
}))

test('real: MXF wrapper holds the frames as JPEG 2000 and decodes bit-exact (lossless)', real, () => withDir((dir) => {
  const o = opts({ wrapper: 'mxf', depth: 10 })
  const out = j2kOutputPath(join(dir, 'reel'), o)
  ff([...SRC, ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out])
  assert.equal(probe(out), 'jpeg2000,320,240,3')
  assert.deepEqual(md5s(['-i', out, '-pix_fmt', 'gbrp10le']), md5s([...SRC, '-pix_fmt', 'gbrp10le']))
}))

test('real: import decode — .jp2 (8-bit) and .j2c (12-bit) bytes → PNG on stdout → sharp, pixels match the source', real, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mm-j2k-dec-'))
  try {
    // format=rgb24 pins the picture (testsrc2 draws differently per output format); 12-bit holds the same 8-bit values.
    const src = ['-f', 'lavfi', '-i', 'testsrc2=size=96x64,format=rgb24', '-frames:v', '1']
    const want = ff([...src, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'])
    for (const o of [opts({ depth: 8 }), opts({ depth: 12, fileType: 'j2c' })]) {
      const out = j2kOutputPath(join(dir, `s${o.depth}`), o)
      ff([...src, ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out])
      const png = await decodeJ2k(FF, readFileSync(out.replace('%06d', '000001')))
      const meta = await sharp(png).metadata()
      assert.deepEqual([meta.format, meta.width, meta.height], ['png', 96, 64])
      assert.equal(meta.depth, o.depth === 8 ? 'uchar' : 'ushort')
      const px = await sharp(png).removeAlpha().toColourspace('srgb').raw({ depth: 'uchar' }).toBuffer()
      let maxDiff = 0
      for (let i = 0; i < want.length; i++) maxDiff = Math.max(maxDiff, Math.abs(px[i] - want[i]))
      assert.ok(maxDiff <= 1, `${o.depth}-bit max diff ${maxDiff}`)
    }
    await assert.rejects(decodeJ2k(FF, Buffer.from('not a jpeg 2000 file')), /Could not decode JPEG 2000/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('real: visually lossless 9/7 is smaller than 5/3 and stays above 50 dB PSNR (12-bit)', real, () => withDir((dir) => {
  const src = ['-f', 'lavfi', '-i', 'testsrc2=size=640x360,noise=alls=12', '-frames:v', '1']
  const files = (['lossless', 'visually-lossless'] as const).map((mode) => {
    const o = opts({ mode, fileType: 'j2c' })
    const out = j2kOutputPath(join(dir, mode), o)
    ff([...src, ...j2kEncodeArgs(o), ...j2kMuxArgs(o), out])
    return out.replace('%06d', '000001')
  })
  const size = files.map((f) => readdirSync(dir).includes(f.split(/[\\/]/).pop()!) && execFileSync(FP, ['-v', 'error', '-show_entries', 'format=size', '-of', 'csv=p=0', f], { encoding: 'utf8' }).trim())
  assert.ok(Number(size[1]) < Number(size[0]) * 0.9, `sizes ${size}`)
  const log = String(spawnSync(FF, ['-hide_banner', '-i', files[1], '-i', files[0], '-lavfi', 'psnr', '-f', 'null', '-'], { encoding: 'utf8', windowsHide: true }).stderr)
  const psnr = Number(log.match(/average:([\d.]+)/)?.[1])
  assert.ok(psnr > 50, `psnr ${psnr}`)
}))
