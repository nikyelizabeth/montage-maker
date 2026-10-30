import { spawn } from 'node:child_process'
import ffmpegStatic from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'

// Binaries can't execute from inside an asar archive.
const unpacked = (p: string): string => p.replace('app.asar', 'app.asar.unpacked')

export const FFMPEG = unpacked(ffmpegStatic as unknown as string)
export const FFPROBE = unpacked(ffprobeStatic.path)

export interface RunOptions {
  signal?: AbortSignal
  /** Called with seconds of output written, parsed from `-progress pipe:1`. */
  onTime?: (seconds: number) => void
}

export function runFfmpeg(args: string[], opts: RunOptions = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new Error('cancelled'))
    const proc = spawn(FFMPEG, ['-hide_banner', '-y', '-progress', 'pipe:1', '-nostats', ...args], {
      windowsHide: true
    })
    let stderr = ''
    let buffered = ''
    proc.stdout.on('data', (chunk: Buffer) => {
      buffered += chunk.toString()
      const lines = buffered.split(/\r?\n/)
      buffered = lines.pop() ?? ''
      for (const line of lines) {
        const m = /^out_time_us=(\d+)/.exec(line)
        if (m && opts.onTime) opts.onTime(Number(m[1]) / 1e6)
      }
    })
    proc.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-8000)
    })
    const onAbort = (): void => {
      proc.kill('SIGKILL')
    }
    opts.signal?.addEventListener('abort', onAbort, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      opts.signal?.removeEventListener('abort', onAbort)
      if (opts.signal?.aborted) return reject(new Error('cancelled'))
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg exited with code ${code}\n${stderr.trim().split('\n').slice(-6).join('\n')}`))
    })
  })
}

export function runCapture(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { windowsHide: true })
    let out = ''
    proc.stdout.on('data', (c: Buffer) => (out += c.toString()))
    proc.on('error', reject)
    proc.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${bin} exited with ${code}`))))
  })
}
