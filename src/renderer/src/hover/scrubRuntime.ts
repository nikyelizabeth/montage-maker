import { snippetAllowed, snippetWindow } from '../../../shared/hoverScrub'
import { isProtectedPath } from '../../../shared/library'
import { mediaUrl } from '../util'
import { thumbQueue } from '../thumbQueue'

/** Filmstrip pictures for scrubbing: one URL per video, built by main once and cached on disk (same strip the timeline uses). */
const strips = new Map<string, string | null | 'loading'>()
const MAX_STRIPS = 400

/** Strip picture URL when ready; otherwise asks for it (bounded queue) and calls `ready` when it arrives. */
export function scrubStrip(file: string, duration: number, ready: () => void): string | null {
  const have = strips.get(file)
  if (have === 'loading' || have === null) return null
  if (have) return have
  strips.set(file, 'loading')
  if (strips.size > MAX_STRIPS) strips.delete(strips.keys().next().value!)
  thumbQueue.enqueue(
    () => window.api.frameStrip(file, duration),
    (p) => {
      strips.set(file, p ? mediaUrl(p) : null)
      ready()
    },
    () => strips.set(file, null)
  )
  return null
}

/** Protected folders locked: decrypted strip pictures are forgotten. */
export function forgetScrubStrips(): void {
  for (const k of [...strips.keys()]) if (isProtectedPath(k)) strips.delete(k)
}

let snippetSetting: 'on' | 'off' | undefined
let transportPlaying = false
let transportWired = false
let audio: HTMLAudioElement | null = null
let stopTimer = 0

export function setHoverSnippetSetting(v: 'on' | 'off' | undefined): void {
  snippetSetting = v
  if (v !== 'on') stopSnippet()
}

function wireTransport(): void {
  if (transportWired) return
  transportWired = true
  try {
    window.api.audio?.playback?.onTransportState?.((raw) => {
      transportPlaying = !!(raw as { playing?: boolean } | null)?.playing
      if (transportPlaying) stopSnippet()
    })
  } catch {
    // No audio service in this window: nothing else can be playing.
  }
}

export function stopSnippet(): void {
  window.clearTimeout(stopTimer)
  if (!audio) return
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  audio = null
}

/** Plays a few seconds from the middle of an audio file, quietly, if the setting is on and nothing else is playing. */
export function playSnippet(file: string, duration: number | undefined, fromButton = false): boolean {
  wireTransport()
  if (!file || /^[a-z][a-z0-9+.-]+:\/\//i.test(file) || !snippetAllowed(fromButton ? 'on' : snippetSetting, transportPlaying)) return false
  stopSnippet()
  const w = snippetWindow(duration)
  const a = new Audio(mediaUrl(file))
  a.volume = 0.6
  a.preload = 'auto'
  a.addEventListener('loadedmetadata', () => {
    try {
      a.currentTime = w.start
    } catch {
      // Not seekable yet: plays from the start.
    }
  })
  a.addEventListener('error', () => stopSnippet())
  audio = a
  void a.play().catch(() => stopSnippet())
  stopTimer = window.setTimeout(stopSnippet, w.length * 1000 + 400)
  return true
}
