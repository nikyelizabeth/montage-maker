import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import type { CodecTest } from '../src/shared/perf'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(path.join(root, 'src', 'main', 'proxies.ts'), 'utf8')

/** Mirrors src/main/proxies.ts videoProxyHwAccelArgs (proxies pulls Electron workers; keep this pure). */
function videoProxyHwAccelArgs(hw: { tests: CodecTest[] } | null | undefined): string[] {
  if (!hw?.tests?.length) return []
  const cuda = hw.tests.find((t) => t.ok && t.role === 'decode' && t.kind === 'cuda')
  if (cuda) return ['-hwaccel', 'cuda', '-hwaccel_device', String(cuda.device)]
  const d3d = hw.tests.find((t) => t.ok && t.role === 'decode' && t.kind === 'd3d11va')
  if (d3d) return ['-hwaccel', 'd3d11va', '-hwaccel_device', String(d3d.device)]
  return []
}

const dec = (partial: Partial<CodecTest> & Pick<CodecTest, 'id' | 'kind'>): CodecTest => ({
  role: 'decode',
  label: partial.kind,
  gpu: 0,
  device: 0,
  ok: true,
  ...partial
})

test('videoProxyHwAccelArgs: CUDA preferred, then D3D11VA, skip failed', () => {
  assert.deepEqual(videoProxyHwAccelArgs(null), [])
  assert.deepEqual(videoProxyHwAccelArgs({ tests: [] }), [])
  assert.deepEqual(videoProxyHwAccelArgs({ tests: [dec({ id: 'dec-cuda:0', kind: 'cuda', ok: false })] }), [])
  assert.deepEqual(
    videoProxyHwAccelArgs({ tests: [dec({ id: 'dec-cuda:1', kind: 'cuda', device: 1 })] }),
    ['-hwaccel', 'cuda', '-hwaccel_device', '1']
  )
  assert.deepEqual(
    videoProxyHwAccelArgs({
      tests: [
        dec({ id: 'dec-d3d11va:0', kind: 'd3d11va', device: 0 }),
        dec({ id: 'dec-cuda:0', kind: 'cuda', device: 0 })
      ]
    }),
    ['-hwaccel', 'cuda', '-hwaccel_device', '0']
  )
  assert.deepEqual(
    videoProxyHwAccelArgs({ tests: [dec({ id: 'dec-d3d11va:0', kind: 'd3d11va', device: 0 })] }),
    ['-hwaccel', 'd3d11va', '-hwaccel_device', '0']
  )
})

test('proxies.ts: video proxy uses verified hwaccel; picture args (scale/CRF/GOP) unchanged', () => {
  assert.match(src, /export function videoProxyHwAccelArgs/)
  assert.match(src, /export function videoProxyEncodeArgs/)
  assert.match(src, /runVideoProxyFfmpeg/)
  assert.match(src, /getHardware/)
  assert.ok(src.includes("'-hwaccel', 'cuda'"))
  assert.ok(src.includes("'-hwaccel', 'd3d11va'"))
  assert.ok(!src.includes("'-hwaccel_output_format'"), 'system-memory decode only so scale filter stays software')
  assert.ok(src.includes("'-crf', opts.gif ? '18' : '26'"))
  assert.ok(src.includes("'-g', '12'"))
  assert.ok(src.includes("'-keyint_min', '12'"))
  assert.ok(src.includes("'-threads', '2'"))
  assert.match(src, /proxyScale\(/)
})
