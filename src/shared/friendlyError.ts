/** Maps raw error text/codes to a plain-words explanation and an optional one-click fix id. Pure; no I/O. */
export type FixId = 'switch-audio-device' | 'choose-export-folder' | 'relink-media' | 'retry' | 'free-disk-space' | 'open-settings-codecs' | 'unlock-project' | 'restore-backup' | 'check-permissions' | 'reopen-project'

export interface FriendlyError {
  id: string
  title: string
  why: string
  fix?: { id: FixId; label: string }
}

const RULES: Array<{ id: string; test: RegExp; title: string; why: string; fix?: { id: FixId; label: string } }> = [
  { id: 'audio-device-lost', test: /audio (device|endpoint).*(disconnect|removed|lost|unavailable)|AUDCLNT_E_DEVICE_INVALIDATED/i, title: 'Audio device disconnected', why: 'The speakers or headphones you were using are no longer available.', fix: { id: 'switch-audio-device', label: 'Switch to speakers' } },
  { id: 'disk-full', test: /ENOSPC|no space left|disk (is )?full/i, title: 'Disk full', why: 'There is not enough free space where Montage Maker is writing.', fix: { id: 'choose-export-folder', label: 'Choose another export folder' } },
  { id: 'media-missing', test: /ENOENT.*(media|\.(mp4|mov|mkv|wav|mp3|png|jpe?g))|missing media|source (file )?not found/i, title: 'Media is missing', why: 'A file used by this project was moved, renamed or deleted.', fix: { id: 'relink-media', label: 'Relink media' } },
  { id: 'permission-denied', test: /EACCES|EPERM|permission denied|access is denied/i, title: 'Access was denied', why: 'Windows did not let Montage Maker use that file or folder.', fix: { id: 'check-permissions', label: 'Choose a different folder' } },
  { id: 'file-busy', test: /EBUSY|being used by another process/i, title: 'File is in use', why: 'Another program is using the file. Nothing was lost.', fix: { id: 'retry', label: 'Try again' } },
  { id: 'codec-unsupported', test: /unsupported (codec|format)|decoder not found|Invalid data found when processing input/i, title: 'This file format is not supported', why: 'The file uses a codec Montage Maker cannot read.', fix: { id: 'open-settings-codecs', label: 'See supported formats' } },
  { id: 'project-locked', test: /project (is )?locked|locked by another/i, title: 'Project is open elsewhere', why: 'Another window or instance already has this project open.', fix: { id: 'unlock-project', label: 'Open a copy' } },
  { id: 'project-corrupt', test: /corrupt|checksum mismatch|unexpected end of JSON|invalid project/i, title: 'Project file is damaged', why: 'The project could not be read. Your automatic backups are untouched.', fix: { id: 'restore-backup', label: 'Restore from backup' } },
  { id: 'network', test: /ENOTFOUND|ETIMEDOUT|ECONNREFUSED|network (error|unreachable)/i, title: 'Could not reach the network', why: 'Check your internet connection and try again.', fix: { id: 'retry', label: 'Try again' } },
  { id: 'export-failed', test: /ffmpeg.*(exit|exited|failed)|export failed/i, title: 'Export did not finish', why: 'The video encoder stopped early. The project is unchanged.', fix: { id: 'retry', label: 'Export again' } }
]

export function friendlyError(raw: unknown): FriendlyError {
  const text = raw instanceof Error ? `${(raw as NodeJS.ErrnoException).code ?? ''} ${raw.message}` : String(raw ?? '')
  for (const r of RULES) if (r.test.test(text)) return { id: r.id, title: r.title, why: r.why, fix: r.fix }
  return { id: 'unknown', title: 'Something went wrong', why: 'Nothing was lost. You can try again.', fix: { id: 'retry', label: 'Try again' } }
}
