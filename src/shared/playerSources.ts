/**
 * Player sources (MP-3): finished exports, Jobs output and finished downloads all open the player through this one rule.
 * Pure: no Electron or DOM. It keeps only plain, playable files; protected Library items, network URLs and unsupported
 * types are dropped, so a job list can never put anything unexpected in the queue.
 */
import { playerKind, queueFrom, type PlayerItem } from './player'

const isProtected = (p: string): boolean => /^mmlib:/i.test(p)
const isRemote = (p: string): boolean => /^[a-z][a-z0-9+.-]+:\/\//i.test(p)

/** True when `p` is a plain local file the player can play. */
export function isPlayableOutput(p: unknown): p is string {
  return typeof p === 'string' && !!p && p.length <= 4096 && !isProtected(p) && !isRemote(p) && playerKind(p) !== null
}

/**
 * The queue for "Play" on a job's output: every playable output of that job, starting at `clicked`
 * (default: the first playable one). Null when nothing can be played.
 */
export function queueForOutputs(outputs: readonly string[], clicked?: string): { items: PlayerItem[]; index: number } | null {
  const ok = outputs.filter(isPlayableOutput)
  if (!ok.length) return null
  return queueFrom(ok.map((p) => ({ path: p })), clicked && ok.includes(clicked) ? clicked : ok[0])
}
