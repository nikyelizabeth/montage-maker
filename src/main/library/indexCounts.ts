import type { DomainIndex } from '../../shared/library'
import { needsAnalysis } from '../../shared/mediaIndex'

/**
 * Counts for the status text. An index of a locked area is left out entirely (not even a count), as is any protected
 * item that will not be analysed because "index protected items" is off. Pure.
 */
export function counts(indexes: DomainIndex[], o: { indexProtected?: boolean; unlocked?: (domain: string) => boolean } = {}): { done: number; waiting: number } {
  let done = 0
  let waiting = 0
  for (const ix of indexes) {
    if (ix.domain && o.unlocked && !o.unlocked(ix.domain)) continue
    const skipWaiting = !!ix.domain && o.indexProtected === false
    for (const a of ix.assets) {
      if (needsAnalysis(a)) {
        if (!skipWaiting) waiting++
      } else if (a.analysis && !a.analysis.error) done++
    }
  }
  return { done, waiting }
}
