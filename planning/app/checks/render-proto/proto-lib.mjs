// Render graph prototype helpers (ARCH-render-graph-and-planner). PROTOTYPE ONLY: never imported by the app.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
export const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)

const parseBench = (err) => {
  const t = /utime=([\d.]+)s stime=([\d.]+)s rtime=([\d.]+)s/.exec(err)
  const m = /maxrss=(\d+)/.exec(err)
  return { cpuS: t ? +(+t[1] + +t[2]).toFixed(2) : null, maxRssMB: m ? Math.round(+m[1] / 1024) : null }
}

/** One ffmpeg run with -benchmark: wall ms, CPU seconds, peak RSS. Throws with the last error lines on failure. */
export function ff(args) {
  const t0 = process.hrtime.bigint()
  const r = spawnSync(FF, ['-hide_banner', '-nostdin', '-y', '-benchmark', ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  const ms = Number(process.hrtime.bigint() - t0) / 1e6
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status}): ${(r.stderr || '').trim().split(/\r?\n/).slice(-4).join(' | ')}`)
  return { ms: Math.round(ms), ...parseBench(r.stderr || ''), out: r.stdout || '' }
}

/** Two ffmpeg processes joined by a raw-frame pipe (producer stdout -> consumer stdin). */
export function ffPipe(producerArgs, consumerArgs) {
  return new Promise((resolve, reject) => {
    const t0 = process.hrtime.bigint()
    const a = spawn(FF, ['-hide_banner', '-nostdin', '-y', '-benchmark', ...producerArgs], { stdio: ['ignore', 'pipe', 'pipe'] })
    const b = spawn(FF, ['-hide_banner', '-y', '-benchmark', ...consumerArgs], { stdio: ['pipe', 'ignore', 'pipe'] })
    let ea = '', eb = ''
    a.stderr.on('data', (d) => { ea += d; if (ea.length > 4e5) ea = ea.slice(-1e5) })
    b.stderr.on('data', (d) => { eb += d; if (eb.length > 4e5) eb = eb.slice(-1e5) })
    a.stdout.pipe(b.stdin)
    let left = 2, codes = []
    const done = (c) => {
      codes.push(c)
      if (--left) return
      const ms = Math.round(Number(process.hrtime.bigint() - t0) / 1e6)
      if (codes.some((x) => x !== 0)) return reject(new Error(`pipe failed ${codes}: ${ea.slice(-300)} || ${eb.slice(-300)}`))
      const pa = parseBench(ea), pb = parseBench(eb)
      resolve({ ms, cpuS: +((pa.cpuS ?? 0) + (pb.cpuS ?? 0)).toFixed(2), maxRssMB: (pa.maxRssMB ?? 0) + (pb.maxRssMB ?? 0) })
    }
    a.on('close', done)
    b.on('close', done)
  })
}

/** MD5 of the decoded video frames (bit-exact picture comparison independent of the container). */
export function videoMd5(file) {
  const r = spawnSync(FF, ['-hide_banner', '-nostdin', '-i', file, '-map', '0:v:0', '-f', 'md5', '-'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  return /MD5=([0-9a-f]+)/.exec(r.stdout || '')?.[1] ?? null
}

/** MD5 of the decoded audio samples. */
export function audioMd5(file) {
  const r = spawnSync(FF, ['-hide_banner', '-nostdin', '-i', file, '-map', '0:a:0', '-f', 'md5', '-'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
  return /MD5=([0-9a-f]+)/.exec(r.stdout || '')?.[1] ?? null
}

export const mb = (file) => +(statSync(file).size / 1048576).toFixed(1)

export const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length ? s[Math.floor(s.length / 2)] : null
}

/** Runs `fn` `rounds` times; returns the round with the median wall time plus all wall times. */
export async function rounds(n, fn) {
  const all = []
  for (let i = 0; i < n; i++) all.push(await fn(i))
  const m = median(all.map((r) => r.ms))
  return { ...all.find((r) => r.ms === m), runsMs: all.map((r) => r.ms) }
}
