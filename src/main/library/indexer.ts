import { ANALYSIS_VERSION, currentTranscriber, mergeAnalysis, needsAnalysis, MAX_TRANSCRIPT_SEGMENTS } from '../../shared/mediaIndex'
import { isProtectedPath, sourceKey, type Asset, type DomainIndex } from '../../shared/library'
import { keyring } from '../keyring'
import { StrictModeError } from '../protectedPaths'
import { analyse } from './analyse'
import { assetSrc } from './service'
import type { LibraryStore } from './store'

/**
 * Local media analysis of one Library item (a phase of the preparation loop, see prepare.ts). FFmpeg reads the
 * file once at background priority; its log and a few raw grey samples are parsed in memory. Nothing is written
 * to disk by this code: the result goes onto the asset, inside the item's own (possibly encrypted) index.
 */

/** The next item that needs analysing, or null. */
export function pickIndex(s: LibraryStore): { ix: DomainIndex; a: Asset } | null {
  for (const ix of s.openIndexes()) for (const a of ix.assets) if (a.prep === 'ready' && needsAnalysis(a)) return { ix, a }
  return null
}

export function counts(indexes: DomainIndex[]): { done: number; waiting: number } {
  let done = 0
  let waiting = 0
  for (const ix of indexes) for (const a of ix.assets) (needsAnalysis(a) ? waiting++ : a.analysis && !a.analysis.error && done++)
  return { done, waiting }
}

const friendly = (err: unknown): string => {
  const m = (err as Error)?.message ?? ''
  if (/Output file is empty|Invalid data|moov atom|Error opening/i.test(m)) return 'The file could not be analysed.'
  return 'Analysis did not finish.'
}

/**
 * Analyses one item and stores the result on it. A cancelled run or a locked area leaves the item untouched
 * (it is picked again later). Failures are recorded once, so a bad file is not retried in a loop.
 */
export async function indexAsset(s: LibraryStore, ix: DomainIndex, a: Asset, signal: AbortSignal): Promise<'done' | 'stopped'> {
  const file = assetSrc(s, a)
  const base = { source: sourceKey(a), version: a.version }
  const unlocked = (): boolean => !ix.domain || keyring.isUnlocked(ix.domain, 'area')
  if (!file || !unlocked()) return 'stopped'
  try {
    const result = await analyse(file, a, base, signal)
    if (signal.aborted || !unlocked() || !ix.assets.includes(a)) return 'stopped'
    // Optional speech-to-text plug-in (none ships). Protected files are not given to it.
    const t = currentTranscriber()
    if (t && !isProtectedPath(file)) {
      const tr = await t.transcribe(file, signal).catch(() => null)
      if (tr) result.transcript = { lang: tr.lang, by: t.id, segments: tr.segments.slice(0, MAX_TRANSCRIPT_SEGMENTS).map((x) => ({ start: x.start, end: x.end, text: x.text.slice(0, 200) })) }
    }
    if (signal.aborted || !unlocked() || !ix.assets.includes(a)) return 'stopped'
    a.analysis = mergeAnalysis(a.analysis, result)
    return 'done'
  } catch (err) {
    if (signal.aborted || !unlocked()) return 'stopped'
    if (err instanceof StrictModeError) a.analysis = { v: ANALYSIS_VERSION, at: new Date().toISOString(), ...base, skipped: 'strict' }
    else a.analysis = { v: ANALYSIS_VERSION, at: new Date().toISOString(), ...base, error: friendly(err) }
    return 'done'
  }
}
