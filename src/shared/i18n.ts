// i18n layer (PQ-3). Pure: no Electron, no Node I/O, no React. See docs/adr/2026-11-09-i18n-layer.md.
import { EN_CATALOGUE } from './i18nCatalogue'

export type MessageParams = Readonly<Record<string, string | number | boolean | null | undefined>>
export type Catalogue = Readonly<Record<string, string>>

/** Source language: the English catalogue is the source of every key. */
export const SOURCE_LOCALE = 'en'
/** Layout test locale: accented, longer text in brackets. Never shipped to users. */
export const PSEUDO_LOCALE = 'en-XA'

/**
 * Locale switch (PQ-3b). The pseudo-locale is developer-only: `MM_LOCALE=en-XA` counts only in an isolated run
 * (MONTAGE_USER_DATA or MM_DATA set) and never in a packaged build. Anything else resolves to the source language.
 */
export function resolveLocale(env: Readonly<Record<string, string | undefined>>, packaged = false): string {
  const isolated = Boolean(env['MONTAGE_USER_DATA'] || env['MM_DATA'])
  return !packaged && isolated && env['MM_LOCALE'] === PSEUDO_LOCALE ? PSEUDO_LOCALE : SOURCE_LOCALE
}

/** Accepts only the locales the renderer may be told about (a value from the URL query). */
export function sanitizeLocale(value: string | null | undefined): string {
  return value === PSEUDO_LOCALE ? PSEUDO_LOCALE : SOURCE_LOCALE
}

type MessageNode =
  | string
  | { kind: 'arg'; name: string }
  | { kind: 'plural'; name: string; cases: Record<string, MessageNode[]> }

/** Index of the '}' that closes the '{' at `open`, or -1. */
function matchClose(s: string, open: number): number {
  let depth = 0
  for (let i = open; i < s.length; i++) {
    if (s[i] === '{') depth++
    else if (s[i] === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function parseCases(rest: string): Record<string, MessageNode[]> {
  const cases: Record<string, MessageNode[]> = {}
  let i = 0
  while (i < rest.length) {
    const open = rest.indexOf('{', i)
    if (open < 0) break
    const selector = rest.slice(i, open).trim()
    const close = matchClose(rest, open)
    if (close < 0) break
    if (selector) cases[selector] = parseMessage(rest.slice(open + 1, close))
    i = close + 1
  }
  return cases
}

function parseArgument(body: string): MessageNode {
  const first = body.indexOf(',')
  if (first < 0) return { kind: 'arg', name: body.trim() }
  const name = body.slice(0, first).trim()
  const second = body.indexOf(',', first + 1)
  const type = (second < 0 ? body.slice(first + 1) : body.slice(first + 1, second)).trim()
  if (type !== 'plural' || second < 0) return { kind: 'arg', name }
  return { kind: 'plural', name, cases: parseCases(body.slice(second + 1)) }
}

function parseMessage(s: string): MessageNode[] {
  const out: MessageNode[] = []
  let buf = ''
  let i = 0
  while (i < s.length) {
    if (s[i] !== '{') {
      buf += s[i]
      i++
      continue
    }
    const close = matchClose(s, i)
    if (close < 0) {
      buf += s.slice(i)
      break
    }
    if (buf) out.push(buf)
    buf = ''
    out.push(parseArgument(s.slice(i + 1, close)))
    i = close + 1
  }
  if (buf) out.push(buf)
  return out
}

function renderNodes(nodes: MessageNode[], params: MessageParams, locale: string, hash?: string): string {
  let out = ''
  for (const node of nodes) {
    if (typeof node === 'string') {
      out += hash === undefined ? node : node.replace(/#/g, hash)
    } else if (node.kind === 'arg') {
      const value = params[node.name]
      out += value === undefined ? `{${node.name}}` : typeof value === 'number' ? formatNumber(value, locale) : String(value)
    } else {
      out += renderPlural(node, params, locale)
    }
  }
  return out
}

function renderPlural(node: { name: string; cases: Record<string, MessageNode[]> }, params: MessageParams, locale: string): string {
  const n = Number(params[node.name])
  if (!Number.isFinite(n)) return renderNodes(node.cases.other ?? [], params, locale, '')
  const exact = node.cases[`=${n}`]
  if (exact) return renderNodes(exact, params, locale, formatNumber(n, locale))
  const category = new Intl.PluralRules(intlLocale(locale)).select(n)
  const chosen = node.cases[category] ?? node.cases.other ?? []
  return renderNodes(chosen, params, locale, formatNumber(n, locale))
}

/** Own-property lookup: keys such as "constructor" must not reach Object.prototype. */
function ownString(catalogue: Catalogue, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(catalogue, key) ? catalogue[key] : undefined
}

/** Maps app locales to the locale Intl understands (the pseudo-locale formats as English). */
export function intlLocale(locale: string): string {
  return locale === PSEUDO_LOCALE || !locale ? SOURCE_LOCALE : locale
}

const PSEUDO_MAP: Record<string, string> = {
  a: 'à', e: 'é', i: 'ì', o: 'ö', u: 'ü', y: 'ý', c: 'ç', n: 'ñ', s: 'š', z: 'ž',
  A: 'Å', E: 'É', I: 'Ì', O: 'Ö', U: 'Ü', Y: 'Ý', C: 'Ç', N: 'Ñ', S: 'Š', Z: 'Ž',
}

/** Accents letters, pads by about 30 % with '~' and wraps in brackets (layout test only). */
export function pseudoLocalise(text: string): string {
  const accented = Array.from(text, (ch) => PSEUDO_MAP[ch] ?? ch).join('')
  const length = Array.from(text).length
  return `[${accented}${'~'.repeat(Math.ceil(length * 0.3))}]`
}

/** Formats a number for `locale`. Non-finite values render as '' so the UI never shows NaN. */
export function formatNumber(value: number, locale: string = SOURCE_LOCALE, options?: Intl.NumberFormatOptions): string {
  if (!Number.isFinite(value)) return ''
  return new Intl.NumberFormat(intlLocale(locale), options).format(value)
}

/** Formats a date (default: medium date style) for `locale`. */
export function formatDate(
  value: Date | number,
  locale: string = SOURCE_LOCALE,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(intlLocale(locale), options).format(date)
}

/** `m:ss` below one hour, `h:mm:ss` from one hour. Digits follow the locale's numbering. */
export function formatDuration(seconds: number, locale: string = SOURCE_LOCALE): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const two = { minimumIntegerDigits: 2, useGrouping: false } as const
  const ss = formatNumber(s, locale, two)
  if (h === 0) return `${formatNumber(m, locale, { useGrouping: false })}:${ss}`
  return `${formatNumber(h, locale, { useGrouping: false })}:${formatNumber(m, locale, two)}:${ss}`
}

/** Bytes as KB/MB/GB/TB in 1024 steps (matches formatBytes in src/shared/player.ts). */
export function formatFileSize(bytes: number, locale: string = SOURCE_LOCALE): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${formatNumber(bytes, locale)} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  const digits = value >= 10 ? { maximumFractionDigits: 0 } : { maximumFractionDigits: 1 }
  return `${formatNumber(value, locale, digits)} ${units[unit]}`
}

/**
 * Looks up `key` in `catalogue` (default: the English source), renders its ICU-subset placeholders
 * and plurals for `locale`, and returns the English text or the key itself when the key is unknown.
 */
export function translate(
  key: string,
  params: MessageParams = {},
  locale: string = SOURCE_LOCALE,
  catalogue: Catalogue = EN_CATALOGUE,
): string {
  const source = ownString(catalogue, key) ?? ownString(EN_CATALOGUE, key)
  if (source === undefined) return key
  const rendered = renderNodes(parseMessage(source), params, locale)
  return locale === PSEUDO_LOCALE ? pseudoLocalise(rendered) : rendered
}
