import { knownFailure } from './hardware'
import type { EncoderRef } from '../shared/perf'

export * from './encoderArgs'

// ---------- session state ----------

/** Encoders that failed during this session; later work goes straight to the CPU. */
const blocked = new Map<string, string>()
const blockListeners = new Set<() => void>()

export function blockEncoder(testId: string, reason: string): void {
  if (blocked.has(testId)) return
  blocked.set(testId, reason)
  for (const cb of blockListeners) cb()
}

export const isBlocked = (e: EncoderRef): boolean => !!e.testId && blocked.has(e.testId)
export const blockedEncoders = (): { id: string; reason: string }[] => [...blocked].map(([id, reason]) => ({ id, reason }))
export const onBlockedChange = (cb: () => void): void => void blockListeners.add(cb)

/** Plain-language reason when FFmpeg's error is recognised, otherwise its first useful line; for job notes. */
export function shortReason(err: unknown): string {
  const text = String((err as Error)?.message ?? err)
  const known = knownFailure(text)
  if (known) return known
  const lines = text.split('\n').map((l) => l.replace(/^\[[^\]]+\]\s*/, '').trim()).filter(Boolean)
  const line = lines.find((l) => /error|fail|cannot|not|invalid|no /i.test(l) && !/^ffmpeg exited/i.test(l)) ?? lines[lines.length - 1] ?? 'unknown error'
  return line.slice(0, 200)
}

