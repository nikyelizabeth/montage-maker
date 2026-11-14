import { MAX_ROUND_TRIP_INPUT } from './audioProtocol'

/** Inputs offered by the "Measure round trip" picker (1-based). The service refuses a number the open device lacks. */
export const ROUND_TRIP_INPUT_CHOICES: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8]

/** A stored or typed input number as a whole 1-based channel in 1..MAX_ROUND_TRIP_INPUT; anything else is input 1. */
export function normalizeRoundTripInput(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_ROUND_TRIP_INPUT ? n : 1
}

/** The remembered input per device id (one JSON object under one key); unreadable storage means input 1 for every device. */
const KEY = 'mm.roundTripInput'

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }

function readAll(store: KeyValueStore): Record<string, number> {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? '{}') as unknown
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, number>) : {}
  } catch { return {} }
}

export function loadRoundTripInput(store: KeyValueStore, deviceId: string): number {
  return normalizeRoundTripInput(readAll(store)[deviceId])
}

export function saveRoundTripInput(store: KeyValueStore, deviceId: string, input: number): void {
  const all = readAll(store)
  const n = normalizeRoundTripInput(input)
  if (n === 1) delete all[deviceId]
  else all[deviceId] = n
  try { store.setItem(KEY, JSON.stringify(all)) } catch { /* storage full or blocked: the choice just is not remembered */ }
}
