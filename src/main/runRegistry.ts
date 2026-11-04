// Cross-process coordination for several profile processes of one installation (plan 6, 10.3, 10.5, 10.7).
// Every live process owns a pipe (the OS removes it when the process dies), so liveness needs no pid files.
// Entries carry only a pipe name and the process's `{role, jobsRunning}`: never a profile id, name or location.
// No Electron imports; the directory and channel are injected so tests use throwaway folders and fake processes.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ask, randomPipeName, tryAcquire, type HeldLock } from './ipcLock'

import { createHash } from 'node:crypto'

export const DEFAULT_PROCESS_CAP = 4

/** Pipe scope for a channel; an isolated test folder gets its own scope so test runs never meet real instances or each other. */
export const runChannel = (channel: string, isolatedDir?: string): string =>
  isolatedDir ? `${channel}-${createHash('sha256').update(isolatedDir.toLowerCase()).digest('hex').slice(0, 8)}` : channel
export const CLOSE_WAIT_MS = 30_000

export interface RunState {
  role: 'legacy' | 'picker' | 'profile'
  jobsRunning: boolean
  /** The open project has unsaved changes (a flag only; never a name or path). Absent in older processes = false. */
  unsaved?: boolean
}

export interface RunEntry extends RunState {
  pipe: string
}

export interface RunRegistry {
  /** Registers this process (idempotent). */
  join(): Promise<void>
  /** Removes this process's entry and frees its pipe. */
  leave(): Promise<void>
  /** Live processes other than this one (dead entries are removed). */
  others(): Promise<RunEntry[]>
  /** Live profile processes including this one, for the process cap. */
  liveProfiles(): Promise<number>
  /** Asks every other process to close through its own pipe; resolves with those still alive after `timeoutMs`. */
  closeOthers(timeoutMs?: number): Promise<{ asked: number; remaining: number }>
}

const parseState = (s: string | null): RunState | null => {
  if (!s) return null
  try {
    const v = JSON.parse(s) as Partial<RunState>
    if ((v.role === 'legacy' || v.role === 'picker' || v.role === 'profile') && typeof v.jobsRunning === 'boolean')
      return { role: v.role, jobsRunning: v.jobsRunning, unsaved: v.unsaved === true }
  } catch {
    // not an entry of ours
  }
  return null
}

export function createRunRegistry(opts: { dir: string; channel: string; state: () => RunState; onClose: () => void }): RunRegistry {
  const pipePrefix = `mm-run-${opts.channel}-`
  let held: HeldLock | null = null
  let file: string | null = null

  const read = async (): Promise<RunEntry[]> => {
    const names = await readdir(opts.dir).catch(() => [] as string[])
    const out: RunEntry[] = []
    for (const n of names) {
      if (!n.endsWith('.run')) continue
      const pipe = n.slice(0, -4)
      if (!pipe.startsWith(pipePrefix)) continue
      const st = parseState(await ask(pipe, 'state'))
      if (st) out.push({ pipe, ...st })
      else await rm(path.join(opts.dir, n), { force: true }).catch(() => {})
    }
    return out
  }

  return {
    async join() {
      if (held) return
      await mkdir(opts.dir, { recursive: true })
      const pipe = randomPipeName(pipePrefix.slice(0, -1))
      held = await tryAcquire(pipe, (msg, reply) => {
        if (msg === 'state') reply(JSON.stringify(opts.state()))
        else if (msg === 'close') {
          reply('ok')
          opts.onClose()
        } else reply('ok')
      })
      if (!held) return
      file = path.join(opts.dir, `${pipe}.run`)
      await writeFile(file, '').catch(() => {})
    },
    async leave() {
      const h = held
      held = null
      if (file) await rm(file, { force: true }).catch(() => {})
      file = null
      if (h) await h.release()
    },
    async others() {
      return (await read()).filter((e) => e.pipe !== held?.name)
    },
    async liveProfiles() {
      return (await read()).filter((e) => e.role === 'profile').length
    },
    async closeOthers(timeoutMs = CLOSE_WAIT_MS) {
      const list = await this.others()
      for (const e of list) void ask(e.pipe, 'close')
      const deadline = Date.now() + timeoutMs
      let remaining = list.length
      while (remaining > 0 && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 100))
        remaining = (await this.others()).length
      }
      return { asked: list.length, remaining }
    }
  }
}

/** Starting one more profile process: allowed below the cap. */
export const canStartProfile = (live: number, cap: number = DEFAULT_PROCESS_CAP): boolean => live < Math.max(1, cap)

/** Install-on-quit is only allowed when this is the only process; otherwise quitting one profile must never run the installer. */
export const allowInstallOnQuit = (wanted: boolean, otherLive: number): boolean => wanted && otherLive === 0

/** The names that tell whether a work-running state of other processes blocks an update restart. */
export const othersRunningJobs = (others: readonly RunEntry[]): number => others.filter((o) => o.jobsRunning).length

/** How many other processes have a project with unsaved changes: each must save (or be told) before an update restarts. */
export const othersUnsaved = (others: readonly RunEntry[]): number => others.filter((o) => o.unsaved === true).length

/** One updater owner per installation: whoever holds this checks and downloads. Resolves null when another process has it. */
export const acquireUpdaterOwner = (channel: string): Promise<HeldLock | null> => tryAcquire(`mm-updater-${channel}`)

/**
 * Machine-wide token for a heavy job (export, conversion, split). `slots` is 1 by default, 2 when the admin allows it.
 * Slot pipes are tried in order; a token is released by closing its lock. Resolves null when all slots are taken.
 */
export async function acquireHeavyToken(channel: string, slots = 1): Promise<HeldLock | null> {
  for (let i = 0; i < Math.max(1, Math.min(2, slots)); i++) {
    const t = await tryAcquire(`mm-heavy-${channel}-${i}`)
    if (t) return t
  }
  return null
}

/** True while another process holds every heavy-job slot (the estimate note "another profile is exporting"). */
export async function heavyJobElsewhere(channel: string, slots = 1): Promise<boolean> {
  const t = await acquireHeavyToken(channel, slots)
  if (!t) return true
  await t.release()
  return false
}
