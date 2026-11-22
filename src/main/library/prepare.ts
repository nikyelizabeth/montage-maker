import { stat } from 'node:fs/promises'
import { PREP_VERSION, isProtectedPath, requeue, sourceKey, stepsNeeded, type Asset, type DomainIndex, type PrepPolicy, type PrepStatus, type PrepStep } from '../../shared/library'
import { COLOR_VERSION } from '../../shared/color'
import { probeMedia } from '../ffmpeg'
import { imageCaptureDate, imageMeta } from '../images'
import { keyring } from '../keyring'
import { PlaybackOwners } from '../owners'
import { prepareProxy, recordProxyBinding, waveform } from '../proxies'
import { bindingMetaFor } from '../../shared/ingest/proxyBinding'
import { scheduler } from '../scheduler'
import { thumbnail } from '../thumbs'
import { StrictModeError } from './access'
import { indexGuard } from './commit'
import type { Embedder } from './embedder'
import { counts, indexAsset, pickIndex } from './indexer'
import { assetPath, assetSrc, currentLibrary, notify, saveChanged, setIndexWake, setPrepStatusSource } from './service'
import type { LibraryStore } from './store'

/**
 * Background preparation of Library items, one at a time at background priority: file details and
 * capture dates, thumbnails, sound outlines and (for "Prepare for editing") preview copies. It reuses
 * the app's existing thumbnail, waveform and proxy caches, waits while a job runs or the preview
 * plays, and starts again where it stopped after a quit or crash (items left "processing" are
 * queued again when the index loads). Items can be used in projects at any point.
 */

let policy: PrepPolicy = 'balanced'
let indexing = true
let indexProtected = true
let pauseReason: () => 'locked' | 'job' | 'bench' | null = () => null
const playbackBy = new PlaybackOwners()
let paused: PrepStatus['paused'] = null
let running = false
let abort: AbortController | null = null
let wake: (() => void) | null = null
const first: string[] = []

let smart = false
setPrepStatusSource(() => ({ policy, paused, indexing, indexProtected, smart }))
// Code that cannot import this file (cycles) wakes the loop through the service.
setIndexWake(() => kickPreparation())

let embedder: Embedder | null = null
/** The model-based phase (AI plan E2b-1). It only runs while `embedder.active`-style switches inside it allow. */
export function setEmbedder(e: Embedder | null): void {
  embedder = e
}

/** "Sort new items automatically" (AI plan S2): told about each item the model phase finishes, and asked once the loop is caught up. */
let sorter: { note: (id: string) => void; flush: (s: LibraryStore) => Promise<unknown> } | null = null
export function setSorter(x: typeof sorter): void {
  sorter = x
}

export function configurePreparation(o: { policy: PrepPolicy; pauseReason: () => 'locked' | 'job' | 'bench' | null; indexing?: boolean; indexProtected?: boolean; smart?: boolean }): void {
  policy = o.policy
  indexing = o.indexing !== false
  smart = o.smart === true
  indexProtected = o.indexProtected !== false
  pauseReason = o.pauseReason
}

/** "Index protected items" changed: turning it on makes the waiting protected items eligible now. */
export function setIndexProtected(on: boolean): void {
  indexProtected = on
  if (!on) abort?.abort()
  notify()
  kickPreparation()
}

/** Smart indexing switched on or off (the setting itself is saved by the caller): on makes embedding start now. */
export function setSmart(on: boolean): void {
  smart = on
  if (!on) abort?.abort()
  notify()
  kickPreparation()
}

export const prepPolicy = (): PrepPolicy => policy

/** Turns local media analysis on or off. Off stops the item being analysed; what exists stays. */
export function setIndexing(on: boolean): void {
  indexing = on
  if (!on) smart = false // analysis off writes 'off' to the settings, which ends Smart too
  if (!on) abort?.abort()
  notify()
  kickPreparation()
}

/**
 * Analysis counts for the status text. Nothing about a protected area is counted while it is locked, and everything
 * is hidden while the Library section is locked (`hidden`).
 */
export async function indexStatus(hidden = false): Promise<{ enabled: boolean; indexProtected: boolean; done: number; waiting: number }> {
  const s = hidden ? null : await currentLibrary()
  const c = s ? counts(s.openIndexes(), { indexProtected, unlocked: (d) => keyring.isUnlocked(d, 'area') }) : { done: 0, waiting: 0 }
  return { enabled: indexing, indexProtected, ...c }
}

/** Forgets the analysis of these items (all when no ids) so they are analysed again; or just removes it when off. */
export async function resetAnalysis(ids?: string[]): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  const want = ids ? new Set(ids) : null
  const changed: (string | null)[] = []
  // Analysis running on these items must not write its (now unwanted) result back.
  if (want) indexGuard.invalidate(want)
  else indexGuard.invalidate()
  for (const ix of s.openIndexes())
    for (const a of ix.assets)
      if (a.analysis && (!want || want.has(a.id))) {
        delete a.analysis
        changed.push(ix.domain)
      }
  await saveChanged(s, changed)
  kickPreparation()
}

/** A new policy: items needing more work are queued, finished ones marked ready. */
export async function setPrepPolicy(p: PrepPolicy): Promise<void> {
  policy = p
  if (p === 'pause') abort?.abort()
  const s = await currentLibrary()
  if (s) await saveChanged(s, requeue(s.openIndexes(), policy))
  notify()
  kickPreparation()
}

/** Queues these items again (including ones that needed attention) and does them first. */
export async function prepareNow(ids: string[]): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  const want = new Set(ids)
  const changed: (string | null)[] = []
  // Everything is done again: the file is read afresh, so changes since are noticed.
  for (const ix of s.openIndexes())
    for (const a of ix.assets)
      if (want.has(a.id) && a.prepared) {
        delete a.prepared
        changed.push(ix.domain)
      }
  await saveChanged(s, [...changed, ...requeue(s.openIndexes(), policy, want)])
  prioritize(ids)
}

/** Items someone is looking at or just added to a project go first. */
export function prioritize(ids: string[]): void {
  for (const id of ids.slice(0, 200).reverse()) {
    const at = first.indexOf(id)
    if (at >= 0) first.splice(at, 1)
    first.unshift(id)
  }
  first.length = Math.min(first.length, 500)
  kickPreparation()
}

/**
 * A window's preview (or Split / Trim) is playing: preparation waits so playback stays smooth. Playback is on while any
 * window reports it; `owner` is the window's id, so a window that closes can't leave it on.
 */
export function setPlaybackActive(on: boolean, owner = 0): void {
  playbackBy.set(owner, on)
  settlePlayback()
}

/** A window is gone (or the app locked): its playback no longer counts. */
export function releasePlayback(owner?: number): void {
  if (owner === undefined) playbackBy.clear()
  else playbackBy.drop(owner)
  settlePlayback()
}

function settlePlayback(): void {
  if (playbackBy.active) abort?.abort()
  else wake?.()
}

/** Stops the current item (it is queued again) without changing anything else; on lock or folder change. */
export function stopPreparation(): void {
  indexGuard.invalidate()
  abort?.abort()
  first.length = 0
}

/** After clearing thumbnails or preview copies: those steps count as not done any more. */
export async function forgetSteps(steps: PrepStep[]): Promise<void> {
  const s = await currentLibrary()
  if (!s) return
  const changed: (string | null)[] = []
  for (const ix of s.openIndexes()) {
    for (const a of ix.assets) {
      if (!a.prepared?.steps.some((x) => steps.includes(x))) continue
      a.prepared = { ...a.prepared, steps: a.prepared.steps.filter((x) => !steps.includes(x)) }
      changed.push(ix.domain)
    }
  }
  await saveChanged(s, [...changed, ...requeue(s.openIndexes(), policy)])
  kickPreparation()
}

export function kickPreparation(): void {
  if (running) {
    wake?.()
    return
  }
  void loop()
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    const t = setTimeout(done, ms)
    function done(): void {
      clearTimeout(t)
      wake = null
      resolve()
    }
    wake = done
  })

function setPaused(p: PrepStatus['paused']): void {
  if (paused === p) return
  paused = p
  notify()
}

async function loop(): Promise<void> {
  running = true
  const dirty = new Set<string | null>()
  let store: LibraryStore | null = null
  let lastSave = Date.now()
  let pending: { ix: DomainIndex; a: Asset }[] = []
  const again = new Set<string>()
  let checked = false
  let indexed = 0
  const vecDirty = new Set<string | null>()
  const flush = async (): Promise<void> => {
    // Vectors first: tags in the index never point at vectors that were not written (a gap only costs a re-embed).
    if (store && vecDirty.size && embedder) await embedder.save(store, vecDirty)
    vecDirty.clear()
    if (store && dirty.size) await saveChanged(store, [...dirty]).catch(() => {})
    dirty.clear()
    lastSave = Date.now()
  }
  try {
    for (;;) {
      if (policy === 'pause') break
      const reason = pauseReason()
      if (reason === 'locked') break
      if (reason || playbackBy.active) {
        setPaused(reason ?? 'playing')
        await flush()
        await sleep(1500)
        continue
      }
      setPaused(null)
      const s = await currentLibrary()
      if (!s) break
      if (s !== store) {
        await flush()
        store = s
        pending = []
      }
      const next = pick(s, pending)
      if (!next) {
        // Items from before this version (or ready under another setting) are checked against the policy, once a run.
        if (!checked) for (const d of requeue(s.openIndexes(), policy)) dirty.add(d)
        checked = true
        pending = s.openIndexes().flatMap((ix) => ix.assets.filter((a) => a.prep === 'queued').map((a) => ({ ix, a })))
        if (!pending.length) {
          // Preparation is caught up: analyse one item (same pauses, lock and abort rules as above).
          const cand = indexing ? pickIndex(s, { indexProtected }) : null
          // Analysis first; when every item is analysed, the model-based phase (Smart level) takes the next item.
          const emb = !cand && indexing && embedder ? await embedder.pick(s, { indexProtected }).catch(() => null) : null
          if (!cand && !emb) {
            await sorter?.flush(s).catch(() => {})
            break
          }
          const ac = (abort = new AbortController())
          const watch = setInterval(() => pauseReason() && ac.abort(), 1000)
          try {
            const r = cand ? await indexAsset(s, cand.ix, cand.a, ac.signal) : await embedder!.embedAsset(s, emb!.ix, emb!.a, ac.signal)
            const at = (cand ?? emb)!.ix.domain
            if (r === 'done') {
              dirty.add(at)
              if (emb) {
                vecDirty.add(at)
                sorter?.note(emb.a.id)
              }
              indexed++
            } else if (r === 'changed' || ac.signal.aborted) await sleep(500)
            else break
          } finally {
            clearInterval(watch)
            abort = null
          }
          // Saving rewrites a whole index (re-encrypted for protected areas): every 10 items or 30 s.
          if (indexed >= 10 || Date.now() - lastSave > 30_000) {
            await flush()
            indexed = 0
          }
          notify()
        }
        continue
      }
      const { ix, a } = next
      const steps = stepsNeeded(policy, a)
      if (!steps.length) {
        a.prep = 'ready'
        dirty.add(ix.domain)
        continue
      }
      a.prep = 'processing'
      notify()
      const ac = (abort = new AbortController())
      // A job starting mid-item (an export, conversion or split) stops it; it's queued again.
      const watch = setInterval(() => pauseReason() && ac.abort(), 1000)
      try {
        await prepareAsset(s, a, steps, ac.signal)
        // Reading the details can reveal more to do (a video turns out to have sound): once more, straight away.
        const more = !again.has(a.id) && stepsNeeded(policy, a).length > 0
        if (more) {
          again.add(a.id)
          first.unshift(a.id)
        }
        a.prep = more ? 'queued' : 'ready'
        delete a.prepError
      } catch (err) {
        // Its protected folder was locked mid-step: it waits for the next unlock.
        if (ac.signal.aborted || (ix.domain && !keyring.isUnlocked(ix.domain, 'area'))) a.prep = 'queued'
        else {
          a.prep = 'attention'
          a.prepError = friendly(err, assetPath(s, a))
        }
      } finally {
        clearInterval(watch)
      }
      abort = null
      dirty.add(ix.domain)
      if (Date.now() - lastSave > 2000) await flush()
      else notify()
    }
  } finally {
    await flush()
    setPaused(null)
    running = false
    abort = null
  }
}

/** The next item: a prioritised one if any is queued, otherwise the next in the queue. */
function pick(s: LibraryStore, pending: { ix: DomainIndex; a: Asset }[]): { ix: DomainIndex; a: Asset } | null {
  while (first.length) {
    const id = first.shift()!
    for (const ix of s.openIndexes()) {
      const a = ix.assets.find((x) => x.id === id)
      if (a?.prep === 'queued') return { ix, a }
    }
  }
  while (pending.length) {
    const n = pending.shift()!
    if (n.a.prep === 'queued' && n.ix.assets.includes(n.a)) return n
  }
  return null
}

function friendly(err: unknown, file: string | null): string {
  const msg = (err as Error)?.message ?? String(err)
  if (/ENOENT|no such file|missing/i.test(msg)) return 'The file is missing.'
  if (/EACCES|EPERM|EBUSY/i.test(msg)) return 'The file could not be read (no permission, or in use).'
  if (/unsupported image format|invalid data|moov atom|corrupt|truncated|premature end/i.test(msg)) return 'The file could not be read; it may be damaged or not what its name says.'
  const line = msg.split('\n').filter(Boolean).slice(-1)[0] ?? ''
  // Tool messages can quote the path; it's never kept with the error.
  const clean = (file ? line.split(file).join('the file') : line).slice(0, 200)
  return clean || 'Could not be prepared.'
}

function done(a: Asset, step: PrepStep): void {
  const key = sourceKey(a)
  const p = a.prepared
  const prev = p && p.v === PREP_VERSION && p.source === key && p.version === a.version ? p.steps : []
  a.prepared = { v: PREP_VERSION, source: key, version: a.version, steps: [...new Set([...prev, step])] }
}

/**
 * Encrypted items are read through the access layer (their thumbnails, sound outlines and preview
 * copies are stored encrypted). In strict mode, steps that would need a temporary decrypted copy are
 * skipped and left undone, so they happen if strict mode is turned off.
 */
async function prepareAsset(s: LibraryStore, a: Asset, steps: PrepStep[], signal: AbortSignal): Promise<void> {
  const file = assetSrc(s, a)
  if (!file) throw new Error('The file is missing.')
  for (const step of steps) {
    if (signal.aborted) throw new Error('Cancelled.')
    try {
      if (step === 'meta') await readDetails(file, a, signal)
      else if (step === 'thumb') {
        if (!(await thumbnail(file, 'background'))) {
          if (await strictBlocks(a)) continue
          throw new Error('No picture could be read from this file.')
        }
      } else if (step === 'wave') {
        if (!(await waveform(file)) && (await strictBlocks(a))) continue
      } else if (step === 'proxy') {
        const req = { path: file, kind: a.kind === 'audio' ? ('audio' as const) : a.kind }
        await prepareProxy(req, signal)
        await bindProxy(req, a)
      }
    } catch (err) {
      if (err instanceof StrictModeError) continue
      throw err
    }
    done(a, step)
  }
}

/**
 * IN-proxies-b: remembers which original (content hash, reel, start TC) a ready proxy stands for.
 * Best effort and additive: no hash (or a stale one), a protected item, or any failure records nothing
 * and never fails preparation. recordProxyBinding itself refuses protected paths (no plaintext record).
 */
async function bindProxy(req: Parameters<typeof prepareProxy>[0], a: Asset): Promise<void> {
  if (isProtectedPath(req.path)) return
  const meta = bindingMetaFor(a, sourceKey(a))
  if (!meta) return
  try {
    await recordProxyBinding(req, meta)
  } catch {
    /* a binding is a convenience record; never block preparation */
  }
}

/** True when strict mode is why a protected video or sound file couldn't be read. */
async function strictBlocks(a: Asset): Promise<boolean> {
  return a.storage.type === 'object' && a.storage.encrypted && a.kind !== 'image' && !!(await currentLibrary())?.manifest.strict
}

/** Format, streams, length, size, rotation, sound and the capture date; notices changed files. */
async function readDetails(file: string, a: Asset, signal: AbortSignal): Promise<void> {
  // An encrypted copy inside the Library never changes; a referenced file may have.
  const st = isProtectedPath(file) ? { size: a.size, mtimeMs: a.mtimeMs } : await stat(file)
  if (sourceKey({ size: st.size, mtimeMs: st.mtimeMs }) !== sourceKey(a)) {
    a.size = st.size
    a.mtimeMs = Math.round(st.mtimeMs)
    a.version += 1
    if (a.storage.type === 'reference') {
      delete a.sha256
      delete a.hashSource
    }
  }
  await scheduler.run(
    { lane: 'probe', priority: 'background', memMB: 30 },
    async () => {
      if (a.kind === 'image') {
        const m = await imageMeta(file)
        a.width = m.width
        a.height = m.height
        a.orientation = m.orientation
        const date = await imageCaptureDate(file)
        setCapture(a, date)
        return
      }
      const p = await probeMedia(file, signal)
      if (a.kind === 'audio' ? !p.hasAudio : !p.hasVideo) throw new Error(a.kind === 'audio' ? 'No sound could be read from this file.' : 'No picture could be read from this file.')
      a.duration = p.duration
      if (a.kind !== 'audio') {
        a.width = p.width
        a.height = p.height
      }
      a.hasAudio = p.hasAudio
      const codec = p.videoCodec ?? p.audioCodec
      if (codec) a.codec = codec
      if (p.reel) a.reel = p.reel
      else delete a.reel
      if (p.tcStart) a.tcStart = p.tcStart
      else delete a.tcStart
      if (a.kind !== 'audio') {
        if (p.color) a.color = p.color
        else delete a.color
        a.colorV = COLOR_VERSION
      }
      setCapture(a, p.created ?? null)
    },
    signal
  )
}

function setCapture(a: Asset, date: string | null): void {
  const t = date ? Date.parse(date) : NaN
  // Cameras without a clock write 1970 or 1904; those aren't real dates.
  if (isNaN(t) || new Date(t).getFullYear() < 1990) return
  a.captureDate = new Date(t).toISOString()
  a.captureSource = 'metadata'
}
