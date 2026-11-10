/**
 * REVIEW-1.6.9: checks a window-supplied path before `shell.openPath` / `shell.showItemInFolder` (Electron-free, testable).
 * Callers only open output folders and rendered media, so a path is accepted only when it is an absolute local path
 * (no UNC/device namespace, no URL) and never a file type Windows would run (exe, script, shortcut, installer ...).
 * A refused path is never handed to the shell.
 */
import path from 'node:path'

export const SHELL_PATH_MAX = 4096

/** Extensions the Windows shell executes or that run code when opened. Lower case, without the dot. */
const RUNNABLE = new Set([
  'exe', 'com', 'bat', 'cmd', 'scr', 'pif', 'cpl', 'msi', 'msp', 'mst', 'msc', 'lnk', 'url', 'website', 'appref-ms',
  'hta', 'ps1', 'psm1', 'psd1', 'ps1xml', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'wsc', 'sct', 'reg', 'inf', 'jar',
  'application', 'gadget', 'scf', 'settingcontent-ms', 'library-ms', 'search-ms', 'appx', 'msix', 'appxbundle', 'msixbundle',
  'dll', 'sys', 'ocx', 'chm', 'hlp', 'xbap', 'diagcab', 'py', 'pyw', 'vb', 'ws', 'mcl', 'shb', 'shs', 'xll'
])

export type ShellPathCheck = { ok: true; path: string } | { ok: false; error: string }

/** `forOpen` = the path is opened (not only revealed): runnable types are refused too. */
export function checkShellPath(p: unknown, forOpen: boolean, isAbsolute: (s: string) => boolean = path.win32.isAbsolute): ShellPathCheck {
  if (typeof p !== 'string' || p.length === 0 || p.length > SHELL_PATH_MAX) return { ok: false, error: 'That path is not valid.' }
  if (/[\u0000-\u001f]/.test(p)) return { ok: false, error: 'That path is not valid.' }
  if (/^[\\/]{2}/.test(p)) return { ok: false, error: 'Network and device paths cannot be opened from here.' }
  // Only "X:\..." (drive-absolute): rejects URLs (http:, file:, ms-settings:), drive-relative "C:x" and rooted "\x".
  if (!/^[a-z]:[\\/]/i.test(p) || !isAbsolute(p)) return { ok: false, error: 'That path is not valid.' }
  if (forOpen) {
    // Trailing dots/spaces are stripped by Windows, so "x.exe." would still run: compare on the trimmed name.
    const base = p.replace(/[\\/]+$/, '').split(/[\\/]/).pop()!.replace(/[. ]+$/, '')
    const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1).toLowerCase() : ''
    if (ext && RUNNABLE.has(ext)) return { ok: false, error: 'That kind of file is not opened from Montage Mirage.' }
    // Alternate data streams ("file.mp4:evil.exe") are never a media output.
    if (base.includes(':')) return { ok: false, error: 'That path is not valid.' }
  }
  return { ok: true, path: p }
}
