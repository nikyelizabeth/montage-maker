import { spawn } from 'node:child_process'

/**
 * JPEG 2000 still → PNG bytes through FFmpeg's native decoder (sharp's libvips has no OpenJPEG).
 * The file's bytes go in on stdin and the PNG comes back on stdout: nothing is written to disk, so a decrypted
 * protected photo never leaves memory. 12/16-bit and X′Y′Z′ codestreams come back as 16-bit RGB PNG.
 */
export function decodeJ2k(ffmpeg: string, data: Buffer, signal?: AbortSignal): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('cancelled'))
    const proc = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'j2k_pipe', '-i', 'pipe:0', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', 'pipe:1'], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    })
    const out: Buffer[] = []
    let err = ''
    proc.stdout.on('data', (c: Buffer) => out.push(c))
    proc.stderr.on('data', (c: Buffer) => (err = (err + c.toString()).slice(-2000)))
    proc.stdin.on('error', () => {})
    proc.stdin.end(data)
    const onAbort = (): void => void proc.kill('SIGKILL')
    signal?.addEventListener('abort', onAbort, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort)
      const png = Buffer.concat(out)
      if (signal?.aborted) reject(new Error('cancelled'))
      else if (code === 0 && png.length) resolve(png)
      else reject(new Error(`Could not decode JPEG 2000 (${code})${err ? `: ${err.trim().split('\n').pop()}` : ''}`))
    })
  })
}
