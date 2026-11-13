// Shared guard for the headless-browser tests: opt-in (MM_WEB_E2E=1), hard timeouts, always cleaned up.
import { existsSync } from 'node:fs'
import type { Browser } from 'playwright-core'

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'

export const TEST_TIMEOUT_MS = 90_000
export const LAUNCH_TIMEOUT_MS = 30_000
const CLOSE_TIMEOUT_MS = 10_000

/** Skip reason for browser tests, or false when they should run. */
export function e2eSkip(): string | false {
  if (process.env.MM_WEB_E2E !== '1') return 'browser e2e is opt-in: run npm run test:web (MM_WEB_E2E=1)'
  if (!existsSync(EDGE) && !process.env.MM_WEB_BROWSER_PATH) return 'no installed Edge/Chrome'
  return false
}

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout
  const t = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error(`${what} timed out after ${ms} ms`)), ms) })
  return Promise.race([p, t]).finally(() => clearTimeout(timer))
}

/** Launch Edge (or Chrome) headless with a hard launch timeout. */
export async function launchBrowser(): Promise<Browser> {
  const { chromium } = await import('playwright-core')
  const executablePath = process.env.MM_WEB_BROWSER_PATH
  const opts = { headless: true, timeout: LAUNCH_TIMEOUT_MS, ...(executablePath ? { executablePath } : {}) }
  if (executablePath) return chromium.launch(opts)
  return chromium.launch({ ...opts, channel: 'msedge' }).catch(() => chromium.launch({ ...opts, channel: 'chrome' }))
}

/** Close the browser (bounded; on timeout kill its process tree) and the dev server; never throws. */
export async function cleanup(browser: Browser | undefined, server: { close(): Promise<void> } | undefined): Promise<void> {
  if (browser) {
    try {
      await withTimeout(browser.close(), CLOSE_TIMEOUT_MS, 'browser.close')
    } catch {
      // Playwright owns the child; taskkill /T takes the whole tree if close hangs.
      try {
        const proc = (browser as unknown as { _connection?: { _transport?: { _child?: { pid?: number } } } })._connection?._transport?._child
        if (proc?.pid) (await import('node:child_process')).spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' })
      } catch { /* best effort */ }
    }
  }
  if (server) await withTimeout(server.close(), CLOSE_TIMEOUT_MS, 'server.close').catch(() => undefined)
}
