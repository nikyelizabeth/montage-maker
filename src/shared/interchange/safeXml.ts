/**
 * Untrusted XML for timeline interchange. Reuses the DASH reader (no entity expansion) after
 * stripping a name-only DOCTYPE (xmeml / fcpxml writers emit one). SYSTEM/PUBLIC/internal subsets refuse.
 */
import { parseXml, type XNode } from '../extractDash'

/** Soft cap for an interchange XML body (larger than a typical sequence dump; below playlist bomb sizes). */
export const INTERCHANGE_XML_MAX_BYTES = 8 * 1024 * 1024

const NAME_ONLY_DOCTYPE = /^\uFEFF?\s*(<\?xml\b[^?]*\?>)?\s*<!DOCTYPE\s+[A-Za-z_][\w.-]*\s*>/i

/** True when the text declares an external or internal DTD (entity risk). */
export function hasUnsafeDoctype(src: string): boolean {
  return /<!DOCTYPE\b[^>]*\b(SYSTEM|PUBLIC)\b/i.test(src) || /<!DOCTYPE\b[^>]*\[/i.test(src)
}

/**
 * Parse interchange XML. Null when malformed, oversized, or using unsafe DTD features.
 * Name-only `<!DOCTYPE xmeml>` / `<!DOCTYPE fcpxml>` is stripped so the safe reader can run.
 */
export function parseInterchangeXml(src: string): XNode | null {
  if (typeof src !== 'string' || src.length === 0 || src.length > INTERCHANGE_XML_MAX_BYTES) return null
  if (hasUnsafeDoctype(src)) return null
  const stripped = src.replace(NAME_ONLY_DOCTYPE, (_, xmlDecl: string | undefined) => (xmlDecl ? `${xmlDecl}\n` : ''))
  return parseXml(stripped)
}

export type { XNode }

export const xmlKids = (n: XNode | undefined, name: string): XNode[] => n?.children.filter((c) => c.name === name) ?? []
export const xmlKid = (n: XNode | undefined, name: string): XNode | undefined => n?.children.find((c) => c.name === name)
export const xmlText = (n: XNode | undefined): string => (n?.text ?? '').trim()
