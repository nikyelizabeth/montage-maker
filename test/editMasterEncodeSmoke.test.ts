/**
 * LEGAL-rename-prores-and-vendor-tag: one real prores_ks encode with the app's Edit master args.
 * Skips when vendor/ffmpeg is missing.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { formatEncodeArgs } from '../src/main/encoderArgs'
import { exportFormat } from '../src/shared/exportFormats'
import { CPU_ENCODER } from '../src/shared/perf'

const root = process.cwd()
const ffmpeg = path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe')
const ffprobe = path.join(root, 'vendor', 'ffmpeg', 'ffprobe.exe')
const have = existsSync(ffmpeg) && existsSync(ffprobe)

test('Edit master encode smoke: prores_ks HQ writes apch / yuv422p10le / no apl0', { skip: !have }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-edit-master-'))
  const out = path.join(dir, 'edit-master.mov')
  try {
    const codec = formatEncodeArgs(exportFormat('mov-prores'), CPU_ENCODER, { quality: 'high', preset: 'medium', threads: 2 }, false).codec
    assert.ok(!codec.includes('-vendor') && !codec.includes('apl0'))
    const r = spawnSync(
      ffmpeg,
      ['-y', '-f', 'lavfi', '-i', 'color=c=blue:s=320x240:d=0.2:r=24', ...codec, '-frames:v', '5', out],
      { encoding: 'utf8' }
    )
    assert.equal(r.status, 0, r.stderr?.slice(-500))
    assert.ok(existsSync(out))
    const probe = spawnSync(
      ffprobe,
      ['-v', 'quiet', '-print_format', 'json', '-show_streams', out],
      { encoding: 'utf8' }
    )
    assert.equal(probe.status, 0, probe.stderr)
    const st = JSON.parse(probe.stdout).streams[0]
    assert.equal(st.codec_name, 'prores')
    assert.equal(st.codec_tag_string, 'apch')
    assert.equal(st.pix_fmt, 'yuv422p10le')
    assert.equal(String(st.bits_per_raw_sample), '10')
    const bytes = readFileSync(out)
    assert.equal(bytes.includes(Buffer.from('apl0')), false, 'frame vendor must not be apl0')
    assert.ok(bytes.includes(Buffer.from('FFMP')) || st.tags?.vendor_id === 'FFMP')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
