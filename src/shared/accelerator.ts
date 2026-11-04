/**
 * Keyboard accelerators as data: parse "Ctrl+Shift+P" / "CmdOrCtrl+S" / "F2", compare with a key event, format for display
 * and for Electron. Pure; the command registry (H2) and `useShortcuts` build on it.
 */
export type AccPlatform = 'win32' | 'darwin' | 'linux'

export interface Accelerator {
  /** Primary modifier: Ctrl on Windows/Linux, Cmd on macOS (written "CmdOrCtrl" or "Mod"). */
  mod: boolean
  /** A literal Ctrl even on macOS. */
  ctrl: boolean
  alt: boolean
  shift: boolean
  /** A literal Cmd/Meta key. */
  meta: boolean
  /** Canonical key: one upper-case character, or a name from KEY_NAMES ("Escape", "F2", "ArrowLeft", "Space", ...). */
  key: string
}

const KEY_ALIASES: Record<string, string> = {
  esc: 'Escape',
  escape: 'Escape',
  del: 'Delete',
  delete: 'Delete',
  backspace: 'Backspace',
  enter: 'Enter',
  return: 'Enter',
  tab: 'Tab',
  space: 'Space',
  spacebar: 'Space',
  ' ': 'Space',
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  insert: 'Insert',
  plus: '+'
}

const FUNCTION_KEY = /^F([1-9]|1\d|2[0-4])$/i

/** Normalise a key name (from text or from `KeyboardEvent.key`) to the canonical form, or null if unusable. */
export function canonicalKey(raw: string): string | null {
  if (raw === ' ') return 'Space'
  if (raw.length === 0) return null
  const alias = KEY_ALIASES[raw.toLowerCase()]
  if (alias) return alias
  if (FUNCTION_KEY.test(raw)) return raw.toUpperCase()
  if ([...raw].length === 1) return raw.toUpperCase()
  return null
}

/** Parse "Ctrl+Shift+P". Returns null for empty text, a missing/unknown key, a repeated modifier or an unknown part. */
export function parseAccelerator(text: string): Accelerator | null {
  if (typeof text !== 'string' || text.length === 0 || text.length > 40) return null
  const parts = text === '+' ? ['+'] : text.endsWith('++') ? [...text.slice(0, -2).split('+'), '+'] : text.split('+')
  const acc: Accelerator = { mod: false, ctrl: false, alt: false, shift: false, meta: false, key: '' }
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim()
    const last = i === parts.length - 1
    const lower = part.toLowerCase()
    const flag =
      lower === 'cmdorctrl' || lower === 'commandorcontrol' || lower === 'mod'
        ? 'mod'
        : lower === 'ctrl' || lower === 'control'
          ? 'ctrl'
          : lower === 'alt' || lower === 'option'
            ? 'alt'
            : lower === 'shift'
              ? 'shift'
              : lower === 'cmd' || lower === 'command' || lower === 'meta' || lower === 'super'
                ? 'meta'
                : null
    if (flag && !last) {
      if (acc[flag]) return null
      acc[flag] = true
    } else if (last) {
      const k = canonicalKey(part)
      if (!k) return null
      acc.key = k
    } else return null
  }
  return acc.key ? acc : null
}

/** Resolve which physical modifiers are required on a platform. */
function required(acc: Accelerator, platform: AccPlatform): { ctrl: boolean; meta: boolean } {
  const mac = platform === 'darwin'
  return { ctrl: acc.ctrl || (acc.mod && !mac), meta: acc.meta || (acc.mod && mac) }
}

export interface KeyEventLike {
  key: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

/**
 * True when the event is exactly this accelerator: every required modifier down and no other modifier.
 * Shift is compared strictly except for keys whose character itself needs Shift (e.g. "+" or "?" typed as Shift+= / Shift+/),
 * where an accelerator without Shift still matches when the event's key is that character.
 */
export function matchesEvent(acc: Accelerator, ev: KeyEventLike, platform: AccPlatform): boolean {
  const key = canonicalKey(ev.key)
  if (!key || key !== acc.key) return false
  const need = required(acc, platform)
  if (ev.ctrlKey !== need.ctrl || ev.metaKey !== need.meta || ev.altKey !== acc.alt) return false
  if (ev.shiftKey === acc.shift) return true
  // Printable symbol characters already imply Shift on some layouts.
  return !acc.shift && ev.shiftKey && /^[^A-Z0-9]$/.test(acc.key) && acc.key !== 'Space'
}

const MAC_SYMBOL: Record<string, string> = {
  Escape: 'Esc',
  Delete: 'Del',
  Backspace: '⌫',
  Enter: '↩',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→'
}
const WIN_NAME: Record<string, string> = {
  Escape: 'Esc',
  Delete: 'Del',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}

/** Text shown next to a menu item. Windows/Linux: "Ctrl+Shift+P"; macOS: "⇧⌘P". */
export function formatAccelerator(acc: Accelerator, platform: AccPlatform): string {
  if (platform === 'darwin') {
    const need = required(acc, platform)
    return `${need.ctrl ? '⌃' : ''}${acc.alt ? '⌥' : ''}${acc.shift ? '⇧' : ''}${need.meta ? '⌘' : ''}${MAC_SYMBOL[acc.key] ?? acc.key}`
  }
  const out: string[] = []
  if (acc.mod || acc.ctrl) out.push('Ctrl')
  if (acc.alt) out.push('Alt')
  if (acc.shift) out.push('Shift')
  if (acc.meta) out.push(platform === 'win32' ? 'Win' : 'Super')
  out.push(WIN_NAME[acc.key] ?? acc.key)
  return out.join('+')
}

/** Electron accelerator string (used by the macOS native menu, H4b). */
export function toElectronAccelerator(acc: Accelerator): string {
  const out: string[] = []
  if (acc.mod) out.push('CmdOrCtrl')
  if (acc.ctrl) out.push('Ctrl')
  if (acc.alt) out.push('Alt')
  if (acc.shift) out.push('Shift')
  if (acc.meta) out.push('Meta')
  out.push(acc.key === '+' ? 'Plus' : acc.key)
  return out.join('+')
}

/** Canonical identity for duplicate detection: "mod+shift+P". Two accelerators with the same id collide on every platform. */
export function acceleratorId(acc: Accelerator): string {
  return `${acc.mod ? 'mod+' : ''}${acc.ctrl ? 'ctrl+' : ''}${acc.alt ? 'alt+' : ''}${acc.shift ? 'shift+' : ''}${acc.meta ? 'meta+' : ''}${acc.key}`
}
