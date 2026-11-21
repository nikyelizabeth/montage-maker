/**
 * Live notification quiet-mode adapter (LIVE-privacy). Uses only supported OS surfaces.
 * There is no stable, documented public API on current Windows / macOS / Linux for an
 * app to toggle system-wide notification quiet mode without undocumented hooks — so this
 * adapter warns and no-ops, while still journaling suppress/restore for crash recovery
 * of *our* intent (so a later platform path can restore cleanly).
 *
 * Never changes hardware/driver settings. Never sends network traffic.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  NOTIFICATION_SUPPRESS_UNAVAILABLE,
  type NotificationSuppressAdapter,
  type NotificationSuppressPlatform,
  type NotificationSuppressResult
} from '../shared/live/notificationsSuppress'

export interface LiveNotificationsDeps {
  /** Profile / userData folder for the crash journal. */
  journalDir: () => string
  platform?: NodeJS.Platform
}

const JOURNAL = 'live-notification-suppress.json'

function mapPlatform(p: NodeJS.Platform): NotificationSuppressPlatform {
  if (p === 'win32') return 'windows'
  if (p === 'darwin') return 'macos'
  if (p === 'linux') return 'linux'
  return 'null'
}

async function readJournal(dir: string): Promise<{ active: boolean } | null> {
  try {
    const raw = await readFile(path.join(dir, JOURNAL), 'utf8')
    const o = JSON.parse(raw) as { active?: unknown }
    return { active: o.active === true }
  } catch {
    return null
  }
}

async function writeJournal(dir: string, active: boolean): Promise<void> {
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, JOURNAL), JSON.stringify({ active, v: 1 }), 'utf8')
}

async function clearJournal(dir: string): Promise<void> {
  try {
    await rm(path.join(dir, JOURNAL), { force: true })
  } catch {
    /* ignore */
  }
}

/**
 * Product adapter: honest unavailable warning on every OS we ship today.
 * Journal records that we *intended* suppress so restore-on-crash clears the flag.
 */
export function createLiveNotificationSuppressAdapter(d: LiveNotificationsDeps): NotificationSuppressAdapter {
  const platform = mapPlatform(d.platform ?? process.platform)
  return {
    platform,
    async suppress(): Promise<NotificationSuppressResult> {
      const dir = d.journalDir()
      await writeJournal(dir, true)
      return {
        ok: false,
        warning: NOTIFICATION_SUPPRESS_UNAVAILABLE,
        platform,
        applied: false
      }
    },
    async restore(): Promise<NotificationSuppressResult> {
      const dir = d.journalDir()
      const prior = await readJournal(dir)
      await clearJournal(dir)
      return {
        ok: true,
        restoredPrior: prior?.active === true,
        platform,
        applied: false
      }
    }
  }
}

/** On main startup: if a previous session left the journal, restore (no-op OS) and clear. */
export async function restoreLiveNotificationsAfterCrash(
  adapter: NotificationSuppressAdapter,
  journalDir: string
): Promise<NotificationSuppressResult | null> {
  const prior = await readJournal(journalDir)
  if (!prior?.active) return null
  return adapter.restore()
}
