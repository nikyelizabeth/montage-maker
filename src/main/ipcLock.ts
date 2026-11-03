// P0 prototype: liveness and mutual exclusion through a named pipe bound as the first instance.
// The OS removes the pipe when the owning process dies, so there is no stale-lock takeover to race on.
// Windows pipe names live in \\.\pipe\; elsewhere (tests on other systems) a path under the temp folder is used.
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

export function pipePath(name: string): string {
  const safe = name.replace(/[^A-Za-z0-9_.-]/g, '_')
  return process.platform === 'win32' ? `\\\\.\\pipe\\${safe}` : path.join(os.tmpdir(), `${safe}.sock`)
}

export interface HeldLock {
  readonly name: string
  release(): Promise<void>
}

/** Try to become the owner of `name`. Resolves null when another live process owns it. */
export function tryAcquire(name: string, onMessage?: (msg: string, reply: (s: string) => void) => void): Promise<HeldLock | null> {
  return new Promise((resolve) => {
    const server = net.createServer((sock) => {
      let buf = ''
      sock.setEncoding('utf8')
      sock.on('data', (d) => {
        buf += d
        const i = buf.indexOf('\n')
        if (i < 0) return
        const line = buf.slice(0, i)
        buf = ''
        if (onMessage) onMessage(line, (s) => sock.end(s + '\n'))
        else sock.end('ok\n')
      })
      sock.on('error', () => {})
    })
    server.once('error', () => resolve(null))
    server.listen({ path: pipePath(name), exclusive: true }, () => {
      server.removeAllListeners('error')
      server.on('error', () => {})
      resolve({
        name,
        release: () => new Promise<void>((r) => server.close(() => r()))
      })
    })
  })
}

/** Send one line to the owner of `name` and read its one-line answer; null when nobody owns it. */
export function ask(name: string, line: string, timeoutMs = 2000): Promise<string | null> {
  return new Promise((resolve) => {
    const sock = net.connect(pipePath(name))
    let out = ''
    let done = false
    const finish = (v: string | null): void => {
      if (done) return
      done = true
      sock.destroy()
      resolve(v)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    sock.setEncoding('utf8')
    sock.on('connect', () => sock.write(line + '\n'))
    sock.on('data', (d) => (out += d))
    sock.on('end', () => {
      clearTimeout(timer)
      finish(out.replace(/\n$/, ''))
    })
    sock.on('error', () => {
      clearTimeout(timer)
      finish(null)
    })
  })
}

/** A live owner exists when a connection to its pipe succeeds. */
export async function isAlive(name: string): Promise<boolean> {
  return (await ask(name, 'ping')) !== null
}

/** Random, unguessable name for one-shot channels. */
export function randomPipeName(prefix = 'mm'): string {
  return `${prefix}-${crypto.randomBytes(12).toString('hex')}`
}
