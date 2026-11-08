// B2 in-app check helper: reads the three exports, samples the gutter between the two panels (where
// the background shows) at several times, counts frames, and writes a contact sheet per export.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const ffprobe = require('ffprobe-static').path
const OUT = path.join(process.env.TEMP, 'mm-c', 't16-2', 'out')
const shots = path.resolve('planning/app/shots')

/** Mean RGB of a 8x8 block at (x, y) at time t. */
function pixel(file, t, x, y) {
  const buf = execFileSync(ffmpeg, ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `crop=8:8:${x}:${y},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
  return [buf[0], buf[1], buf[2]]
}
const frames = (file) =>
  Number(JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'json', file])).streams[0].nb_read_packets)

const result = {}
for (const name of ['photo', 'video', 'set']) {
  const file = path.join(OUT, `t16-2-${name}.mp4`)
  // 1280x720, gutter 72: the column between the two panels is around x = 636..644.
  const times = [0.2, 1.0, 1.6, 2.6, 3.2, 3.8, 4.6]
  result[name] = { frames: frames(file), gutter: Object.fromEntries(times.map((t) => [t, pixel(file, t, 636, 356)])), corner: pixel(file, 1.0, 4, 4) }
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', file, '-vf', 'fps=2,scale=320:-2,tile=5x2', '-frames:v', '1', path.join(shots, `t16-2-${name}-sheet.png`)])
}
console.log(JSON.stringify(result, null, 1))
