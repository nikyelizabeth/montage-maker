// §23 in-app check helper: frame counts of the two parts, and a strip of frames around the boundary
// (part 1: its last frame; part 2: frames 0, 3, 6, 15 = 2.5, 2.6, 2.7, 3.0 s of the montage), plus the
// mean luma of the script's plate area at those frames. A restarted script would show ONE (not THREE)
// at part 2's first frame, and a restarted fade would start from nothing.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const ffprobe = require('ffprobe-static').path
const OUT = path.join(process.env.TEMP, 'mm-c', 't13', 'out')
const shots = path.resolve('planning/app/shots')
const p1 = path.join(OUT, 't13-parts_part_001_of_002.mp4')
const p2 = path.join(OUT, 't13-parts_part_002_of_002.mp4')
const frames = (file) => Number(JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'json', file])).streams[0].nb_read_packets)
/** Mean luma of the box (x, y, w, h) at frame n of a file. */
function luma(file, n, [x, y, w, h]) {
  const buf = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-vf', `select=eq(n\\,${n}),crop=${w}:${h}:${x}:${y},scale=1:1:flags=area,format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'])
  return buf[0]
}
const n1 = frames(p1)
const n2 = frames(p2)
// The script's box: x 5–65 %, y 5–35 % of 1280x720; the plate sits behind the word in its middle.
const plate = [100, 60, 560, 160]
const res = {
  frames: [n1, n2],
  plate: {
    p1Last: luma(p1, n1 - 1, plate),
    p2f0: luma(p2, 0, plate),
    p2f3: luma(p2, 3, plate),
    p2f6: luma(p2, 6, plate),
    p2f15: luma(p2, 15, plate)
  }
}
execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', p1, '-vf', `select=eq(n\\,${n1 - 1}),scale=320:-2`, '-frames:v', '1', path.join(shots, 't13-02-p1-last.png')])
execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', p2, '-vf', "select='eq(n,0)+eq(n,3)+eq(n,6)+eq(n,15)',scale=320:-2,tile=4x1", '-frames:v', '1', path.join(shots, 't13-02-p2-first.png')])
console.log(JSON.stringify(res, null, 1))
