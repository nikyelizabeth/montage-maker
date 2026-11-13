import { execFile } from 'node:child_process'

/**
 * Read-only BitLocker / device-encryption status of the system drive, for Settings > Security.
 * It protects pagefile.sys and hiberfil.sys, which the app's own encryption cannot (docs/SECURITY.md).
 * The app never changes system settings: this only queries. Anything unreadable (not admin, other OS) is "unknown".
 */
export type DiskEncryptionState = 'encrypted' | 'not-encrypted' | 'unknown'
export interface DiskEncryptionStatus {
  state: DiskEncryptionState
  /** Windows page the user can open to change it (the app never does). */
  settingsUri: string
}

export const DISK_ENCRYPTION_SETTINGS_URI = 'ms-settings:deviceencryption'

/** Win32_EncryptableVolume.ProtectionStatus: 0 off, 1 on, 2 unknown. Text is the trimmed number printed by the query. */
export function parseProtectionStatus(out: string): DiskEncryptionState {
  const t = out.trim()
  if (t === '1') return 'encrypted'
  if (t === '0') return 'not-encrypted'
  return 'unknown'
}

export type RunQuery = (cmd: string, args: string[]) => Promise<string>

const defaultRun: RunQuery = (cmd, args) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 8000, windowsHide: true }, (err, stdout) => (err ? reject(err) : resolve(String(stdout))))
  })

const QUERY =
  "$d=$env:SystemDrive; (Get-CimInstance -Namespace 'root/CIMV2/Security/MicrosoftVolumeEncryption' -ClassName Win32_EncryptableVolume -Filter \"DriveLetter='$d'\" -ErrorAction Stop).ProtectionStatus"

export async function diskEncryptionStatus(platform: NodeJS.Platform = process.platform, run: RunQuery = defaultRun): Promise<DiskEncryptionStatus> {
  const base = { settingsUri: DISK_ENCRYPTION_SETTINGS_URI }
  if (platform !== 'win32') return { state: 'unknown', ...base }
  try {
    return { state: parseProtectionStatus(await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', QUERY])), ...base }
  } catch {
    return { state: 'unknown', ...base }
  }
}
