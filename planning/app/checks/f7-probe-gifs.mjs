// check: oneoff owner=f7-probe-gifs retire-after=never
// F7: what ffprobe reports for the GIF test media.
import { spawnSync } from 'node:child_process'

const fp = 'node_modules/ffprobe-static/bin/win32/x64/ffprobe.exe'
for (const n of ['still', 'animated', 'zero-delay']) {
  const r = spawnSync(fp, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', `planning/spikes/tm/gif/${n}.gif`], { encoding: 'utf8' })
  const d = JSON.parse(r.stdout)
  const v = d.streams[0]
  console.log(n, JSON.stringify({ fmt_dur: d.format.duration, s_dur: v.duration, nb_frames: v.nb_frames, r_frame_rate: v.r_frame_rate, avg: v.avg_frame_rate }))
}
