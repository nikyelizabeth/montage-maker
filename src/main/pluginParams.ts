/**
 * A hosted plugin's parameter list as the plugin host sends it (native/audio-service/src/PluginHost.cpp writeParamList):
 * u32 count, then per entry u32 id, u16 name bytes, UTF-8 name; little-endian. The names are plugin-controlled text from an
 * untrusted process: this is the one place that bounds them before the renderer sees them. Pure (no Node or Electron).
 */
import type { PluginParamInfo } from '../shared/music/automationControl'
import { PLUGIN_PARAMS_CAP } from '../shared/plugins/pluginStateProtocol'

/** Parameters kept per slot. */
export const MAX_PLUGIN_PARAMS = 4096
/** Characters (code points) of a kept name. */
export const MAX_PARAM_NAME = 64

// Control and format characters (C0, C1, DEL, bidi controls and marks, zero-width, soft hyphen, tag characters), line and
// paragraph separators, and U+FFFD (what the decoder makes of broken UTF-8 and lone surrogates).
const STRIP = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}�]/gu
const LEADING_MARKS = /^\p{M}+/u

/** One name: stripped, whitespace collapsed, NFC, trimmed, cut to MAX_PARAM_NAME code points. "" when nothing is left. */
export function cleanParamName(raw: string): string {
  const s = raw.normalize('NFC').replace(STRIP, '').replace(/\s+/gu, ' ').trim()
  return [...s].slice(0, MAX_PARAM_NAME).join('').trim().replace(LEADING_MARKS, '').trim()
}

/**
 * The list, or null when the bytes are not a well-formed list (count over the limit, an entry past the end, bytes left over):
 * a malformed list is refused whole. Duplicate ids keep the first entry.
 */
export function parsePluginParamList(bytes: Uint8Array): PluginParamInfo[] | null {
  if (bytes.length < 4 || bytes.length > PLUGIN_PARAMS_CAP) return null
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const count = dv.getUint32(0, true)
  if (count > MAX_PLUGIN_PARAMS) return null
  const dec = new TextDecoder('utf-8', { fatal: false })
  const out: PluginParamInfo[] = []
  const seen = new Set<number>()
  let at = 4
  for (let k = 0; k < count; k++) {
    if (at + 6 > bytes.length) return null
    const id = dv.getUint32(at, true)
    const len = dv.getUint16(at + 4, true)
    at += 6
    if (at + len > bytes.length) return null
    const name = cleanParamName(dec.decode(bytes.subarray(at, at + len)))
    at += len
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ id, name })
  }
  return at === bytes.length ? out : null
}
