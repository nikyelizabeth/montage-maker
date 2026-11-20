import {
  ANALYSIS_VERSION,
  LIBRARY_TIER1_ANALYSER,
  currentTranscriber,
  ensureBuiltinAnalysers,
  getAnalyser,
  mergeAnalysis,
  needsAnalysis,
  MAX_TRANSCRIPT_SEGMENTS
} from '../../shared/mediaIndex'
import { isProtectedPath, sourceKey, type Asset, type DomainIndex } from '../../shared/library'
import { keyring } from '../keyring'
import { StrictModeError } from '../protectedPaths'
import { analyse, analysePassAnalyser } from './analyse'
import { indexGuard } from './commit'
import { assetSrc } from './service'
import type { LibraryStore } from './store'

/**
 * Local media analysis of one Library item (a phase of the preparation loop, see prepare.ts). FFmpeg reads the
 * file once at background priority; its log and a few raw grey samples are parsed in memory. Nothing is written
 * to disk by this code: the result goes onto the asset, inside the item's own (possibly encrypted) index
 * (shared analysis-cache sink `library-asset`; ADR-005 forbids a second cache store).
 */

/** True when the stored Library analysis generation matches the registered `library-tier1` analyser. */
export function libraryAnalysisGenerationCurrent(a: { analysis?: { v?: number } | undefined }): boolean {
  ensureBuiltinAnalysers()
  const reg = getAnalyser(LIBRARY_TIER1_ANALYSER.id)
  const want = reg?.version ?? LIBRARY_TIER1_ANALYSER.version
  return (a.analysis?.v ?? 0) === want && analysePassAnalyser().version === want
}

/**
 * The next item that needs analysing, or null. Items in protected areas are only picked while their area is unlocked,
 * and not at all when "index protected items" is off.
 */
export function pickIndex(s: LibraryStore, o: { indexProtected?: boolean } = {}): { ix: DomainIndex; a: Asset } | null {
  for (const ix of s.openIndexes()) {
    if (ix.domain && (o.indexProtected === false || !keyring.isUnlocked(ix.domain, 'area'))) continue
    for (const a of ix.assets) if (a.prep === 'ready' && needsAnalysis(a)) return { ix, a }
  }
  return null
}

export { counts } from './indexCounts'

const friendly = (err: unknown): string => {
  const m = (err as Error)?.message ?? ''
  if (/Output file is empty|Invalid data|moov atom|Error opening/i.test(m)) return 'The file could not be analysed.'
  return 'Analysis did not finish.'
}

/**
 * Analyses one item and stores the result on it. A cancelled run or a locked area leaves the item untouched
 * (it is picked again later). Failures are recorded once, so a bad file is not retried in a loop.
 */
export async function indexAsset(s: LibraryStore, ix: DomainIndex, a: Asset, signal: AbortSignal): Promise<'done' | 'stopped' | 'changed'> {
  ensureBuiltinAnalysers()
  const file = assetSrc(s, a)
  const base = { source: sourceKey(a), version: a.version }
  const unlocked = (): boolean => !ix.domain || keyring.isUnlocked(ix.domain, 'area')
  if (!file || !unlocked()) return 'stopped'
  // Everything the work finds is written in one commit that checks the area is still open and the item unchanged.
  const ticket = indexGuard.begin(a.id)
  const commit = (apply: () => void): boolean => !signal.aborted && indexGuard.commit(ticket, () => unlocked() && ix.assets.includes(a), apply)
  try {
    const result = await analyse(file, a, base, signal)
    if (signal.aborted || !unlocked()) return 'stopped'
    if (!indexGuard.valid(ticket)) return 'changed'
    // Optional speech-to-text plug-in (none ships). Protected files are not given to it.
    const t = currentTranscriber()
    if (t && !isProtectedPath(file)) {
      const tr = await t.transcribe(file, signal).catch(() => null)
      if (tr) result.transcript = { lang: tr.lang, by: t.id, segments: tr.segments.slice(0, MAX_TRANSCRIPT_SEGMENTS).map((x) => ({ start: x.start, end: x.end, text: x.text.slice(0, 200) })) }
    }
    return commit(() => {
      a.analysis = mergeAnalysis(a.analysis, result)
    })
      ? 'done'
      : 'changed'
  } catch (err) {
    if (signal.aborted || !unlocked()) return 'stopped'
    const failed = err instanceof StrictModeError ? { skipped: 'strict' as const } : { error: friendly(err) }
    return commit(() => {
      a.analysis = { v: ANALYSIS_VERSION, at: new Date().toISOString(), ...base, ...failed }
    })
      ? 'done'
      : 'changed'
  }
}
