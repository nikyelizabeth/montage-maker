import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { withLocalWhitelist, withStreamOptions, LOCAL_PROTOCOLS } from '../src/main/protectedPaths'

const WL = ['-protocol_whitelist', LOCAL_PROTOCOLS]

test('local inputs each get the whitelist right before their -i', () => {
  assert.deepEqual(withLocalWhitelist(['-i', 'a.mp4', '-ss', '1', '-i', 'C:\\x\\b.wav', 'out.mp4']), [...WL, '-i', 'a.mp4', '-ss', '1', ...WL, '-i', 'C:\\x\\b.wav', 'out.mp4'])
  assert.deepEqual(withLocalWhitelist(['-f', 'lavfi', '-i', 'color=c=black', '-i', 'pipe:0', 'o.mp4']), ['-f', 'lavfi', ...WL, '-i', 'color=c=black', ...WL, '-i', 'pipe:0', 'o.mp4'])
})

test('network URLs are left alone; no -i means no change; a trailing -i is untouched', () => {
  const net = ['-i', 'http://example.com/a.mp4', 'o.mp4']
  assert.deepEqual(withLocalWhitelist(net), net)
  assert.deepEqual(withLocalWhitelist(['-version']), ['-version'])
  assert.deepEqual(withLocalWhitelist(['-i']), ['-i'])
})

test('protected stream launches keep the stream whitelist (no local one added)', () => {
  const url = 'http://127.0.0.1:5000/' + 'a'.repeat(48) + '.mp4'
  const out = withStreamOptions(['-i', url, 'o.mp4'])
  assert.deepEqual(out, ['-protocol_whitelist', 'http,tcp,file,pipe,crypto', '-i', url, 'o.mp4'])
})

/** Every direct FFmpeg spawn site in src/main and its whitelist decision (new sites must be added here). */
const SITES: Record<string, string> = {
  'src/main/ffmpeg.ts': 'whitelisted: runFfmpeg/runFfmpegBuffer args pass localArgs -> withStreamOptions; the ffprobe capture() helper is deferred (probe-only, read-only args)',
  'src/main/benchmark.ts': 'deferred: internal benchmark, two local files (-i file -i ref), no network; add when benchmark routes through localArgs',
  'src/main/hardware.ts': 'skipped: encoder/hardware probes, lavfi/nullsrc sources only, no file input',
  'src/main/ingest/syncWorker.ts': 'whitelisted: clip-sync audio decode passes withLocalWhitelist (local protocols only); protected paths are refused before any decode, so no mmenc/stream input exists',
  'src/main/j2kDecode.ts': 'skipped: input is pipe:0 only, no protocol opened',
  'src/main/library/embedder.ts': 'whitelisted: library frame extraction passes localArgs (mmenc: or stream whitelist, plain inputs local-only)',
  'src/main/library/analyse.ts': 'whitelisted: library analysis passes localArgs (mmenc: or stream whitelist, plain inputs local-only)',
  'src/main/library/sceneDetect.ts': 'whitelisted: NF-3 scene-detect tiers pass localArgs (mmenc: or stream whitelist, plain inputs local-only)',
  'src/main/sealedOutput.ts': 'whitelisted: sealed runs pass localArgs (mmenc: or stream whitelist, plain inputs local-only)',
  'src/main/mmencInput.ts': 'whitelisted: capability probe only, its own throwaway file, explicit -protocol_whitelist mmenc,file',
  'src/main/mmencShared.ts': 'whitelisted: shared-key capability probe only, its own throwaway file, explicit -protocol_whitelist mmenc,file; runWithSharedKey callers must build args via localArgs (none exist yet)',
  'src/main/mmencOutput.ts': 'whitelisted: sequential sealed output passes explicit -protocol_whitelist mmenc,file (writes only mmenc:<dst>.part, key on fd 3); no network protocol; caller input args are built by the caller (localArgs) and no caller of this helper exists yet'
}

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.ts')) out.push(p)
  }
  return out
}

test('every direct FFmpeg spawn site has a recorded whitelist decision', () => {
  const found = new Set<string>()
  for (const f of walk('src/main')) {
    if (/spawn\((FFMPEG|ffmpeg|bin)\b/.test(readFileSync(f, 'utf8'))) found.add(f.replace(/\\/g, '/'))
  }
  assert.deepEqual([...found].sort(), Object.keys(SITES).sort())
})

test('ffmpeg.ts runs go through localArgs (so the whitelist applies)', () => {
  const src = readFileSync('src/main/ffmpeg.ts', 'utf8')
  assert.equal((src.match(/await localArgs\(/g) ?? []).length >= 2, true)
})
