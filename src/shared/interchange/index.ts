/**
 * Timeline interchange (shared): types, safe XML, parsers and apply. Writers stay in main/interchange.
 */
export type { IxClip, IxTrack, IxMarker, IxTimeline, IxParseResult, IxOffline, IxFormat } from './types'
export { parseInterchangeXml, hasUnsafeDoctype, INTERCHANGE_XML_MAX_BYTES, xmlKid, xmlKids, xmlText } from './safeXml'
export type { XNode } from './safeXml'
export { mediaPathFromRef, isNetworkPath, NETWORK_NOTE, resolveMediaRef, pathUnderRoot, fileNameOf } from './paths'
export { parseOtio, type ParseOpts } from './parseOtio'
export { parseEdl } from './parseEdl'
export { parseFcp7 } from './parseFcp7'
export { parseFcpx, fcpxTime } from './parseFcpx'
export { applyInterchange, type ApplyResult } from './apply'

import { parseEdl } from './parseEdl'
import { parseFcp7 } from './parseFcp7'
import { parseFcpx } from './parseFcpx'
import { parseOtio, type ParseOpts } from './parseOtio'
import type { IxFormat, IxParseResult } from './types'

/** Pick a parser from the file extension (.otio / .edl / .xml / .fcpxml). */
export function formatFromImportName(file: string): IxFormat {
  const ext = /\.([^.\\/]+)$/.exec(file)?.[1]?.toLowerCase() ?? ''
  if (ext === 'edl') return 'edl'
  if (ext === 'otio') return 'otio'
  if (ext === 'fcpxml') return 'fcpx'
  return 'fcpxml' // .xml → FCP 7 xmeml
}

/** Parse interchange text; format forced or inferred from `fileName`. */
export function parseInterchange(text: string, format: IxFormat | 'auto', fileName = '', opts?: ParseOpts): IxParseResult {
  const f = format === 'auto' ? formatFromImportName(fileName) : format
  if (f === 'otio') return parseOtio(text, opts)
  if (f === 'edl') return parseEdl(text, opts)
  if (f === 'fcpx') return parseFcpx(text, opts)
  return parseFcp7(text, opts)
}
