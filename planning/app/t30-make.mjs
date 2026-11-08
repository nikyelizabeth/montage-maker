// T30: short-GOP "proxy" of the numbered spike clip, encoded with the same flags as src/main/proxies.ts.
// Output: planning/spikes/numbered-h264-gop12.mp4
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
const r = spawnSync(ffmpeg, [
  '-v', 'error', '-y', '-i', 'planning/spikes/numbered-h264-gop250.mp4', '-an',
  '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26',
  '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-movflags', '+faststart', '-threads', '2',
  'planning/spikes/numbered-h264-gop12.mp4'
])
console.log('exit', r.status, String(r.stderr || ''))
