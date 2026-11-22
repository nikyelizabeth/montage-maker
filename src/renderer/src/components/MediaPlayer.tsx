import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, ListRow, Toolbar } from '../ui'
import { matchesEvent, parseAccelerator, type Accelerator } from '../../../shared/accelerator'
import { COMMANDS } from '../../../shared/commands'
import { isProtectedPath } from '../../../shared/library'
import {
  PLAYER_COMMAND_IDS,
  SPEEDS,
  baseName,
  clamp,
  clampPan,
  describeMediaError,
  formatBytes,
  formatClock,
  SLIDE_SECONDS,
  DEFAULT_SLIDE_SECONDS,
  clearQueueExceptCurrent,
  moveQueueItem,
  nextInQueue,
  previousInQueue,
  removeQueueItem,
  seekTarget,
  abLoopTarget,
  abRange,
  frameIndex,
  frameStep,
  frameTimecode,
  stepInfo,
  AB_HELP,
  EMPTY_TRACKS,
  SUBTITLE_SIZES,
  audioLabel,
  cycleSubtitle,
  pickDefaultAudio,
  subtitleOptions,
  subtitleScale,
  trackMenuReason,
  stepSpeed,
  stepZoom,
  displayTitle,
  NORMALIZE_TARGET_LUFS,
  gainText,
  normalizeGain,
  type FitMode,
  type PlayerItem,
  type PlayerProbe,
  type PlayerTracks,
  parseVtt,
  type SubtitleCue,
  type SubtitleSize
} from '../../../shared/player'
import { actionRefusal, markRange, rangeText, type PlayerActionId, type PlayerActionRequest, type PlayerActionResult } from '../../../shared/playerActions'
import {
  compareCandidates,
  compareRefusal,
  getSessionWipe,
  nudgeWipe,
  setSessionWipe,
  sizeNote,
  wipeFromPointer,
  wipeGeometry,
  type CompareAudio,
  type CompareLayout
} from '../../../shared/playerCompare'
import { getBinding, registerCommands } from '../store/commands'
import { requestEditInImageStudio } from '../store/imageHandoff'
import { useImageStudioFlag } from '../store/imageStudioFlag'
import { mediaUrl } from '../util'
import { NormalizeGraph } from './playerNormalize'
import { Thumb } from './Thumb'
import { PlayerCompareSide } from './PlayerCompareSide'
import { usePlayerWindowKeys } from './usePlayerWindowKeys'
import { MediaPlayerInfo } from './MediaPlayerInfo'
import { Menu, type MenuItem } from './Menu'
import {
  abRepeatDecision,
  closePlayerDecision,
  playlistTotal,
  queueRowDurationLabel,
  queueRowMeta
} from './mediaPlayerComplexityHelpers'

export { playlistTotal }

interface Props {
  items: PlayerItem[]
  index: number
  onIndex: (i: number) => void
  /** Queue edits (reorder, remove, clear). Null closes the player. */
  onQueue: (q: { items: PlayerItem[]; index: number } | null) => void
  onClose: () => void
  /** Docked only: move into its own window. */
  onDetach?: () => void
  detached?: boolean
  /** Editing actions (MP-2): asks the editor to run one (it answers with a sentence). The player itself edits nothing. */
  onAction?: (req: PlayerActionRequest) => Promise<PlayerActionResult>
  /** An export is running (docked player only): a compared video uses its existing preview copy to keep the load low. */
  exportBusy?: boolean
  /**
   * Where it is drawn (UIREVIEW-UX-player-real-page). 'page': the Player page (PlayerV3): no title row (the studio bar
   * names the item), the playlist always beside the picture, one transport row, secondary controls in "⋯ More". 'float': the
   * small floating player: picture, one transport row, the queue list folded until asked for. Absent: the detached window,
   * with every control on screen as before.
   */
  variant?: 'page' | 'float'
  /** Float only: show the queue on the Player page. */
  onOpenPage?: () => void
}

type Info = PlayerProbe

/** The actions menu, in order: what each does is in its tooltip (and in the command's description). */
const MENU: { id: PlayerActionId | 'properties'; label: string; tip: string }[] = [
  { id: 'addToProject', label: 'Add to project', tip: 'Add this item to the open project (one undo step). The file is not changed.' },
  { id: 'assignToPanel', label: 'Assign to selected panel…', tip: 'Give this item to the panel of the selected timeline clip: this clip, this scene or the whole panel (one undo step).' },
  { id: 'openInSplit', label: 'Open in Split / Trim', tip: 'Open this video or sound in Split / Trim. With an In and Out marked, that range is set as the piece to cut.' },
  { id: 'sendRangeToTimeline', label: 'Send range to timeline', tip: 'Add the marked In/Out range to the timeline as one clip (one undo step). Mark an In and an Out first. The file is not changed.' },
  { id: 'captureFrame', label: 'Capture frame', tip: 'Keep the shown frame as the captured picture (C). Use it for a Library thumbnail.' },
  { id: 'setThumbnail', label: 'Set as thumbnail', tip: 'Use the shown frame as this Library item’s thumbnail. The file itself is not changed.' },
  { id: 'addToLibrary', label: 'Add to Library', tip: 'Add this file to the Library, linked: it stays where it is and is not changed.' },
  { id: 'showInLibrary', label: 'Show in Library', tip: 'Go to this item in the Library.' },
  { id: 'showInProjectMedia', label: 'Show in Project Media', tip: 'Go to this item in the open project’s media list.' },
  { id: 'properties', label: 'Media properties', tip: 'Name, size, format, resolution, codecs and duration.' }
]

const VOLUME_KEY = 'mm-player-volume'
const NORMALIZE_KEY = 'mm-player-normalize'

function storedVolume(): { volume: number; muted: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(VOLUME_KEY) ?? '{}') as { volume?: number; muted?: boolean }
    return { volume: typeof v.volume === 'number' ? clamp(v.volume, 0, 1) : 1, muted: v.muted === true }
  } catch {
    return { volume: 1, muted: false }
  }
}

/** Key → command id for the player, built once from the registry (the one place keys are declared). */
const KEYS: { acc: Accelerator; id: string }[] = COMMANDS.filter((c) => c.id.startsWith('player.') && (c.shortcut || c.also)).flatMap((c) =>
  [c.shortcut, ...(c.also ?? [])].flatMap((t) => {
    const acc = t ? parseAccelerator(t) : null
    return acc ? [{ acc, id: c.id }] : []
  })
)

/** The audio tracks some engines expose on a media element (absent in Chromium unless enabled). */
type TrackList = { length: number; [i: number]: { enabled: boolean } }
const engineAudioTracks = (el: HTMLMediaElement | null): TrackList | null => (el ? ((el as unknown as { audioTracks?: TrackList }).audioTracks ?? null) : null)

/**
 * A queued item's length for its playlist row: read from the file's metadata through the same media:// URL the player plays
 * (no probe IPC: main answers probes only for the detached window's queue). The element is freed at once.
 */
function mediaLength(file: string, kind: string): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement(kind === 'audio' ? 'audio' : 'video')
    el.preload = 'metadata'
    el.muted = true
    const done = (v: number | null): void => {
      clearTimeout(timer)
      el.onloadedmetadata = el.onerror = null
      release(el)
      resolve(v)
    }
    const timer = setTimeout(() => done(null), 8000)
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null)
    el.onerror = () => done(null)
    el.src = mediaUrl(file)
  })
}

function release(el: HTMLMediaElement | HTMLImageElement | null): void {
  if (!el) return
  if (el instanceof HTMLMediaElement) el.pause()
  el.removeAttribute('src')
  if (el instanceof HTMLMediaElement) el.load()
}

function EditInImageStudioItem({ flagOn, detached, kind, path, onClosed, onRefused }: { flagOn: boolean; detached?: boolean; kind: string; path: string; onClosed: () => void; onRefused: (text: string) => void }): React.JSX.Element | null {
  if (!flagOn || detached || kind !== 'image') return null
  const protectedPath = isProtectedPath(path)
  return (
    <button
      role="menuitem"
      data-action="editInImageStudio"
      disabled={protectedPath}
      title={protectedPath ? 'Protected pictures are not opened in Image Studio' : 'Open this picture on the Image page; the original is not changed'}
      onClick={() => {
        onClosed()
        const why = requestEditInImageStudio(path)
        if (why) onRefused(why)
        else getBinding('image.editIn')?.run()
      }}
    >
      Edit in Image Studio
    </button>
  )
}

/**
 * The source-media player (MP-1): video, audio, GIF, animated WebP and pictures, from any file the app can show. One
 * component serves the docked player and the detached window. It plays originals through the `media://` protocol (which
 * decrypts protected Library items only in an unlocked session) and never touches the montage Preview or project playhead.
 */
export function MediaPlayer({ items, index, onIndex, onQueue, onClose, onDetach, detached, onAction, exportBusy, variant, onOpenPage }: Props): React.JSX.Element {
  const item = items[index]
  const onPage = variant === 'page'
  const onFloat = variant === 'float'
  const stage = useRef<HTMLDivElement>(null)
  const media = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const img = useRef<HTMLImageElement | null>(null)
  const imageStudioOn = useImageStudioFlag()
  const [playing, setPlaying] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState(false)
  const [abOn, setAbOn] = useState(false) // A-B repeat (MP-3): replays the marked range; wins over Loop while on
  // Queue (MP-3): session-only, nothing is saved.
  const [repeatAll, setRepeatAll] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  // PlayerV3: the playlist is open when there is more than one item; on the Player page it is always shown; the float starts folded.
  const [showQueueState, setShowQueue] = useState(items.length > 1 && variant !== 'float')
  const showQueue = onPage || showQueueState
  // Each queued item's length for the playlist rows (probed once per path; protected items are never probed).
  const [lengths, setLengths] = useState<Record<string, number | null>>({})
  const lengthsRef = useRef(lengths)
  lengthsRef.current = lengths
  const asked = useRef(new Set<string>())
  const [slide, setSlide] = useState<number | null>(null) // seconds a picture stays; off until chosen
  const [cycle, setCycle] = useState(0) // bumped when the same picture starts again
  const [overRow, setOverRow] = useState<number | null>(null)
  const played = useRef<Set<number>>(new Set())
  const history = useRef<number[]>([])
  const dragFrom = useRef<number | null>(null)
  const jumpRef = useRef<(n: number) => void>(() => {})
  const [{ volume, muted }, setVol] = useState(storedVolume)
  const [normalize, setNormalize] = useState(() => {
    try {
      return localStorage.getItem(NORMALIZE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [norm, setNorm] = useState<{ phase: 'idle' | 'measuring' | 'ready' | 'na'; db: number; text: string }>({ phase: 'idle', db: 0, text: '' })
  const graph = useRef<NormalizeGraph | null>(null)
  const [fit, setFit] = useState<FitMode>('fit')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [showInfo, setShowInfo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [alt, setAlt] = useState<string | null>(null) // an existing preview copy, used only if the original won't play
  const [info, setInfo] = useState<Info | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [full, setFull] = useState(false)
  // Editing actions (MP-2): the marked range (player-only, never saved), the last answer, and the open actions menu.
  const [marks, setMarks] = useState<{ a: number | null; b: number | null }>({ a: null, b: null })
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBox = useRef<HTMLDivElement>(null)
  const [frameNo, setFrameNo] = useState(false) // the clock readout shows the frame index instead of the timecode
  // Audio / subtitle tracks (MP-3): the choices live for this session only and are never saved.
  const [tracks, setTracks] = useState<PlayerTracks>(EMPTY_TRACKS)
  const audioChoice = useRef(new Map<string, number>())
  const [audioSel, setAudioSel] = useState<number | null>(null) // chosen stream index; null: the file's own sound
  const [audioUrl, setAudioUrl] = useState<string | null>(null) // an extracted audio-only copy, played in sync with the (muted) video
  const [subSel, setSubSel] = useState('off')
  const [subCues, setSubCues] = useState<SubtitleCue[] | null>(null)
  const [subSize, setSubSize] = useState<SubtitleSize>('M')
  const [busy, setBusy] = useState<string | null>(null)
  // Compare (MP-3): a second item shown with this one. Player-only and never saved; the wipe position lasts for the session.
  const [cmp, setCmp] = useState<{ b: PlayerItem; layout: CompareLayout; audio: CompareAudio } | null>(null)
  const [wipe, setWipe] = useState(getSessionWipe)
  const [pickOpen, setPickOpen] = useState(false)
  const [bSize, setBSize] = useState<{ w: number; h: number } | null>(null)
  const cmpRef = useRef(cmp)
  cmpRef.current = cmp
  const getA = useCallback(() => media.current, [])
  const audioEl = useRef<HTMLAudioElement | null>(null)
  const pathNow = useRef('')
  const trackSeq = useRef(0)
  const wantPlay = useRef(true)
  const triedAlt = useRef(false)

  const kind = item?.kind ?? 'image'
  const timed = kind === 'video' || kind === 'audio'
  const src = item ? (alt ?? mediaUrl(item.path)) : ''
  const fps = info?.fps ?? 30
  const step = stepInfo(kind, info?.fps, info?.vfr === true)

  // The elements are keyed per item, so each is unmounted with its item; these stable ref callbacks free the decoder and file
  // handle then (React alone would keep them until garbage collection).
  const bindMedia = useCallback((e: HTMLVideoElement | HTMLAudioElement | null) => {
    if (e) media.current = e
    else {
      release(media.current)
      media.current = null
    }
  }, [])
  const bindImg = useCallback((e: HTMLImageElement | null) => {
    if (e) img.current = e
    else {
      release(img.current)
      img.current = null
    }
  }, [])

  // A new item: reset everything about the old one.
  useEffect(() => {
    wantPlay.current = true
    triedAlt.current = false
    setAlt(null)
    setError(null)
    setStopped(false)
    setPlaying(false)
    setTime(0)
    setDuration(0)
    setInfo(null)
    setSize(null)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setMarks({ a: null, b: null })
    setAbOn(false)
    setNote(null)
    setMenuOpen(false)
    pathNow.current = item?.path ?? ''
    trackSeq.current++
    subSeq.current++
    setTracks(EMPTY_TRACKS)
    setAudioSel(null)
    setAudioUrl(null)
    setSubSel('off')
    setSubCues(null)
    setBusy(null)
    if (!item || isProtectedPath(item.path)) return
    let live = true
    void window.api.player
      .probe(item.path)
      .then((p) => live && setInfo(p))
      .catch(() => {})
    // Tracks exist only for plain videos; protected items are never opened outside the protected viewer.
    if (item.kind === 'video') {
      const path = item.path
      void window.api.player
        .tracks(path)
        .then((t) => {
          if (!live) return
          setTracks(t)
          const want = audioChoice.current.get(path) ?? pickDefaultAudio(t.audio, navigator.languages)
          if (t.audio.length > 1 && want !== null && want !== t.audio[0].index) void chooseRef.current(want, t, false)
        })
        .catch(() => {})
    }
    return () => {
      live = false
    }
  }, [item?.path]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Switches the sound to another audio stream: the engine's own track list when it has one, else an extracted copy from main. */
  const chooseAudio = async (idx: number, t: PlayerTracks = tracks, remember = true): Promise<void> => {
    if (!item || item.kind !== 'video' || isProtectedPath(item.path)) return
    const path = item.path
    const seq = ++trackSeq.current
    const pos = t.audio.findIndex((a) => a.index === idx)
    if (pos < 0) return
    if (remember) audioChoice.current.set(path, idx)
    setAudioSel(idx)
    const own = engineAudioTracks(media.current)
    if (own && own.length === t.audio.length) {
      for (let i = 0; i < own.length; i++) own[i].enabled = i === pos
      setAudioUrl(null)
      return
    }
    if (pos === 0) return setAudioUrl(null) // the file's first track is what the video element plays by itself
    setBusy('Preparing the audio track…')
    const r = await window.api.player.audioTrack(path, idx).catch(() => ({ ok: false as const, message: 'That audio track could not be prepared.' }))
    if (seq !== trackSeq.current || pathNow.current !== path) return
    setBusy(null)
    if (r.ok) setAudioUrl(mediaUrl(r.file))
    else {
      audioChoice.current.delete(path)
      setAudioSel(null)
      setAudioUrl(null)
      setNote({ ok: false, text: r.message })
    }
  }
  const chooseRef = useRef(chooseAudio)
  chooseRef.current = chooseAudio

  /** Shows the subtitle option `id` (`off`, a text stream, or a sibling file); a missing or damaged one gives a message and playback goes on. */
  const chooseSub = async (id: string): Promise<void> => {
    if (!item || isProtectedPath(item.path)) return
    const path = item.path
    const seq = ++subSeq.current
    setSubSel(id)
    if (id === 'off') return setSubCues(null)
    setBusy('Loading subtitles…')
    const r = await window.api.player.subtitle(path, id).catch(() => ({ ok: false as const, message: 'Those subtitles could not be loaded. The video keeps playing.' }))
    if (seq !== subSeq.current || pathNow.current !== path) return
    setBusy(null)
    const cues = r.ok ? parseVtt(r.vtt) : []
    if (r.ok && cues.length) setSubCues(cues)
    else {
      setSubSel('off')
      setSubCues(null)
      setNote({ ok: false, text: r.ok ? 'Those subtitles hold no readable lines. The video keeps playing.' : r.message })
    }
  }
  const subSeq = useRef(0)
  const subRef = useRef(chooseSub)
  subRef.current = chooseSub

  // The cues go onto one text track of the video element (no file or URL is handed to the page, so the page's content policy is unchanged).
  useEffect(() => {
    const v = media.current
    if (!subCues || !(v instanceof HTMLVideoElement)) return
    const t = [...v.textTracks].find((x) => x.label === 'Subtitles') ?? v.addTextTrack('subtitles', 'Subtitles', 'en')
    t.mode = 'hidden' // a disabled track has no cue list to clear
    for (const c of [...(t.cues ?? [])]) t.removeCue(c)
    for (const c of subCues) t.addCue(new VTTCue(c.start, c.end, c.text))
    t.mode = 'showing'
    return () => {
      t.mode = 'hidden'
      for (const c of [...(t.cues ?? [])]) t.removeCue(c)
      t.mode = 'disabled'
    }
  }, [subCues, item?.path, alt]) // eslint-disable-line react-hooks/exhaustive-deps

  // With an extracted audio track the video is muted and a hidden audio element plays the sound, kept in step with the video.
  useEffect(() => {
    const v = media.current
    const a = audioEl.current
    if (!audioUrl || !a || !(v instanceof HTMLVideoElement)) return
    const follow = (): void => {
      a.playbackRate = v.playbackRate
      if (Math.abs(a.currentTime - v.currentTime) > 0.3) a.currentTime = v.currentTime
    }
    const start = (): void => {
      follow()
      if (!v.paused && !v.seeking) void a.play().catch(() => {})
    }
    const stop = (): void => a.pause()
    const seek = (): void => {
      a.currentTime = v.currentTime
    }
    const events: [string, () => void][] = [['play', start], ['playing', start], ['pause', stop], ['waiting', stop], ['seeking', stop], ['seeked', () => { seek(); start() }], ['ratechange', follow], ['timeupdate', follow], ['ended', stop]]
    for (const [n, f] of events) v.addEventListener(n, f)
    a.currentTime = v.currentTime
    a.addEventListener('canplay', start, { once: true })
    start()
    return () => {
      for (const [n, f] of events) v.removeEventListener(n, f)
      a.removeEventListener('canplay', start)
      a.pause()
    }
  }, [audioUrl, stopped, item?.path]) // eslint-disable-line react-hooks/exhaustive-deps

  const bindAudio = useCallback((e: HTMLAudioElement | null) => {
    if (e) audioEl.current = e
    else {
      release(audioEl.current)
      audioEl.current = null
    }
  }, [])

  useEffect(() => {
    const el = media.current
    if (!el) return
    el.volume = volume
    const hearB = cmp?.audio === 'b' // comparing with the sound switched to B
    el.muted = muted || !!audioUrl || hearB // the extracted track carries the sound instead
    if (audioEl.current) {
      audioEl.current.volume = volume
      audioEl.current.muted = muted || hearB
    }
    try {
      localStorage.setItem(VOLUME_KEY, JSON.stringify({ volume, muted }))
    } catch {
      /* a full or blocked store only means the volume is not remembered */
    }
  }, [volume, muted, src, audioUrl, cmp?.audio])

  useEffect(() => {
    if (media.current) media.current.playbackRate = rate
  }, [rate, src])

  // Volume normalization (MP-3). The Web Audio chain exists only for the playing item and while normalizing has been on; it is
  // closed (releasing the audio output) when the item changes and when the player closes.
  useEffect(
    () => () => {
      graph.current?.close()
      graph.current = null
    },
    [item?.path, alt]
  )
  useEffect(() => {
    try {
      localStorage.setItem(NORMALIZE_KEY, normalize ? '1' : '0')
    } catch {
      /* not remembered */
    }
    if (!item || !timed) return setNorm({ phase: 'idle', db: 0, text: '' })
    if (!normalize) {
      graph.current?.set(false, 0) // the original sound again, exactly
      return setNorm({ phase: 'idle', db: 0, text: '' })
    }
    if (isProtectedPath(item.path)) return setNorm({ phase: 'na', db: 0, text: 'Not for protected items' })
    let dead = false
    setNorm({ phase: 'measuring', db: 0, text: 'Measuring…' })
    void window.api.player.loudness(item.path).then((r) => {
      if (dead) return
      if (!r.ok) return setNorm({ phase: 'na', db: 0, text: r.message })
      const db = r.lufs === null ? 0 : normalizeGain(r.lufs, NORMALIZE_TARGET_LUFS, r.peak)
      const g = graph.current ?? (graph.current = new NormalizeGraph())
      for (const e of [media.current, audioEl.current]) if (e) g.attach(e)
      g.set(true, db)
      setNorm({ phase: 'ready', db, text: r.lufs === null ? 'Silent' : gainText(db) })
    })
    return () => {
      dead = true
      void window.api.player.loudnessCancel()
    }
  }, [normalize, item?.path, alt, timed]) // eslint-disable-line react-hooks/exhaustive-deps
  // An extracted audio track appears after the first measure: route it through the same chain.
  useEffect(() => {
    const g = graph.current
    if (!g || !audioUrl || !audioEl.current) return
    g.attach(audioEl.current)
  }, [audioUrl])

  useEffect(() => {
    const on = (): void => setFull(document.fullscreenElement === stage.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const failed = useCallback(
    (e?: React.SyntheticEvent<HTMLMediaElement | HTMLImageElement>) => {
      const el = e?.currentTarget
      // The original won't play (an HDR or alpha video, say): try an existing preview copy once. None is made here.
      if (item?.kind === 'video' && !triedAlt.current && !isProtectedPath(item.path)) {
        triedAlt.current = true
        void window.api.preview
          .peekProxy({ path: item.path, kind: 'video' })
          .catch(() => null)
          .then((p) => (p ? setAlt(mediaUrl(p)) : setError(describeMediaError((el as HTMLMediaElement | undefined)?.error?.code, 'video', false))))
        return
      }
      setError(describeMediaError(el instanceof HTMLMediaElement ? el.error?.code : undefined, item?.kind ?? 'image', !!item && isProtectedPath(item.path)))
      setPlaying(false)
    },
    [item]
  )

  const play = useCallback(() => {
    const el = media.current
    if (!el) return
    wantPlay.current = true
    if (stopped) {
      setStopped(false) // the source is attached again by the render, then autoPlay starts it
      return
    }
    if (el.ended) el.currentTime = 0
    void el.play().catch(() => {})
  }, [stopped])

  // The note fades after a while; a newer one replaces it.
  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(null), 9000)
    return () => window.clearTimeout(t)
  }, [note])

  useEffect(() => {
    if (!menuOpen) return
    const away = (e: PointerEvent): void => {
      if (!menuBox.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
  }, [menuOpen])

  const knownDuration = duration || info?.duration || 0
  const marked = marks.a !== null && marks.b !== null && marks.b > marks.a ? markRange(marks.a, marks.b, knownDuration) : null
  const ab = abRange(marks.a, marks.b, knownDuration)
  const abValid = ab !== null
  const abActive = abOn && abValid
  const abRef = useRef<{ on: boolean; a: number | null; b: number | null; fps: number }>({ on: false, a: null, b: null, fps: 30 })
  abRef.current = { on: abActive, a: ab ? ab.start : null, b: marks.b === null ? null : ab ? ab.end : null, fps }

  // While A-B repeat is on and playing, check every frame so the jump back to A happens within one frame of B.
  useEffect(() => {
    if (!abActive || !playing) return
    let id = 0
    const tick = (): void => {
      const m = media.current
      const r = abRef.current
      if (m && r.on) {
        const to = abLoopTarget(m.currentTime, r.a, r.b, r.fps)
        if (to !== null) m.currentTime = to
      }
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [abActive, playing])

  /** The shown picture as a PNG (the picture only; nothing of the player is on it). Null when there is none to take. */
  const grab = useCallback(async (): Promise<Uint8Array | null> => {
    const src = media.current instanceof HTMLVideoElement ? media.current : img.current
    if (!src) return null
    const w = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth
    const h = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight
    if (!w || !h) return null
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    cv.getContext('2d')!.drawImage(src, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  }, [])

  /** Asks the editor to run an action on the shown item and shows its answer. */
  const ask = useCallback(
    async (action: PlayerActionId, extra: Partial<PlayerActionRequest> = {}): Promise<void> => {
      if (!item || !onAction) return
      const why = actionRefusal(action, item.kind, isProtectedPath(item.path))
      if (why) return setNote({ ok: false, text: why })
      setMenuOpen(false)
      try {
        let png: Uint8Array | undefined
        let at: number | undefined
        if (action === 'captureFrame' || action === 'setThumbnail') {
          const got = await grab()
          if (!got) return setNote({ ok: false, text: 'There is no picture to take yet. Wait for it to load, or play to a frame first.' })
          png = got
          at = media.current ? media.current.currentTime : undefined
        }
        const r = await onAction({ action, path: item.path, title: item.title, kind: item.kind, ...(png ? { png, at } : {}), ...extra })
        setNote({ ok: r.ok, text: r.message })
      } catch (err) {
        setNote({ ok: false, text: (err as Error).message || 'That did not work.' })
      }
    },
    [item, onAction, grab]
  )

  const actions = useMemo(() => {
    const el = (): HTMLVideoElement | HTMLAudioElement | null => media.current
    const repeat = repeatAll ? 'all' : 'off'
    const count = items.length
    const jump = (n: number): void => {
      history.current = [...history.current.slice(-200), index]
      played.current.add(n)
      onIndex(n)
    }
    jumpRef.current = jump
    /** Next item (Next button, or an item ending). Returns false at the end of the queue. */
    const advance = (): boolean => {
      const r = nextInQueue(index, count, { repeat, shuffle, played: played.current })
      played.current = r.played
      if (r.index === null) return false
      if (r.index === index) {
        // The only item, repeating: start it again.
        const m = el()
        if (m) {
          m.currentTime = 0
          void m.play().catch(() => {})
        }
        setCycle((c) => c + 1)
      } else jump(r.index)
      return true
    }
    const goto = (dir: -1 | 1): void => {
      if (dir > 0) return void advance()
      if (shuffle) {
        const back = history.current[history.current.length - 1]
        if (back !== undefined && back < count) {
          history.current = history.current.slice(0, -1)
          played.current.add(back)
          onIndex(back)
        }
        return
      }
      const n = previousInQueue(index, count, repeat)
      if (n !== null) jump(n)
    }
    const seekBy = (d: number): void => {
      const m = el()
      if (m) m.currentTime = seekTarget(m.currentTime + d, m.duration)
    }
    // One frame at the probed rate, landing on a frame boundary; playback pauses first (MP-3).
    const stepBy = (dir: 1 | -1): void => {
      const m = el()
      if (!m || kind !== 'video') return
      m.pause()
      m.currentTime = frameStep(m.currentTime, dir, info?.fps, m.duration)
    }
    const vol = (d: number): void => setVol((v) => ({ volume: clamp(Math.round((v.volume + d) * 100) / 100, 0, 1), muted: false }))
    return {
      playPause: () => {
        const m = el()
        if (!m) return
        if (m.paused || stopped) play()
        else m.pause()
      },
      stop: () => {
        const m = el()
        if (!m) return
        wantPlay.current = false
        release(m) // stop frees the decoder; play attaches the source again
        setStopped(true)
        setPlaying(false)
        setTime(0)
      },
      next: () => goto(1),
      previous: () => goto(-1),
      seekBack: () => seekBy(-5),
      seekForward: () => seekBy(5),
      stepBack: () => stepBy(-1),
      stepForward: () => stepBy(1),
      slower: () => setRate((r) => stepSpeed(r, -1)),
      faster: () => setRate((r) => stepSpeed(r, 1)),
      mute: () => setVol((v) => ({ ...v, muted: !v.muted })),
      volumeUp: () => vol(0.1),
      volumeDown: () => vol(-0.1),
      loop: () => setLoop((l) => !l),
      abRepeat: () => {
        const d = abRepeatDecision({ timed, abOn, markA: marks.a, markB: marks.b, abValid })
        if (d.type === 'noop') return
        if (d.type === 'off') return setAbOn(false)
        if (d.type === 'note') return setNote({ ok: false, text: d.text })
        setAbOn(true)
        const m = el()
        // Playing outside the range: A-B takes over from where it is (before A it plays on to B); after B it goes back to A.
        if (m && abRef.current.a !== null && abRef.current.b !== null && m.currentTime >= abRef.current.b) m.currentTime = abRef.current.a
      },
      clearMarks: () => {
        setMarks({ a: null, b: null })
        setAbOn(false)
      },
      audioTrack: () => {
        const why = trackMenuReason('audio', tracks, !!item && isProtectedPath(item.path))
        if (why || kind !== 'video') return setNote({ ok: false, text: why ?? 'Audio tracks are for videos.' })
        const list = tracks.audio
        const at = list.findIndex((a) => a.index === (audioSel ?? list[0].index))
        void chooseRef.current(list[(at + 1) % list.length].index)
      },
      subtitles: () => {
        const why = trackMenuReason('subtitles', tracks, !!item && isProtectedPath(item.path))
        if (why || kind !== 'video') return setNote({ ok: false, text: why ?? 'Subtitles are for videos.' })
        const next = cycleSubtitle(subtitleOptions(tracks), subSel)
        if (next === null) return setNote({ ok: false, text: 'The subtitles in this file are picture-based and cannot be shown.' })
        void subRef.current(next)
      },
      normalize: () => {
        if (!timed) return setNote({ ok: false, text: 'Volume normalization is for videos and sounds.' })
        setNormalize((n) => !n)
      },
      // Compare (MP-3): leaves when on; otherwise asks which queued item to compare with. Nothing is saved or written.
      compare: () => {
        if (cmp) {
          setCmp(null)
          setBSize(null)
          return setPickOpen(false)
        }
        const why = compareRefusal(item)
        if (why) return setNote({ ok: false, text: why })
        if (!compareCandidates(items, index).length) return setNote({ ok: false, text: 'Add a second video, GIF or picture to the queue first (Add to queue in the Library or Project Media), then compare.' })
        setPickOpen((o) => !o)
      },
      compareLayout: () => {
        if (!cmp) return setNote({ ok: false, text: 'Start a comparison first (Compare, Shift+C).' })
        setCmp({ ...cmp, layout: cmp.layout === 'wipe' ? 'side' : 'wipe' })
      },
      compareAudio: () => {
        if (!cmp) return setNote({ ok: false, text: 'Start a comparison first (Compare, Shift+C).' })
        setCmp({ ...cmp, audio: cmp.audio === 'a' ? 'b' : 'a' })
      },
      repeatAll: () => setRepeatAll((r) => !r),
      shuffle: () => setShuffle((s) => !s),
      queue: () => setShowQueue((s) => !s),
      advance: () => void advance(),
      fullscreen: () => {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void stage.current?.requestFullscreen().catch(() => {})
      },
      fit: () => {
        setZoom(1)
        setPan({ x: 0, y: 0 })
        setFit((f) => (f === 'fit' ? 'fill' : 'fit'))
      },
      zoomIn: () => {
        setFit('zoom')
        setZoom((z) => stepZoom(z, 1))
      },
      zoomOut: () => {
        setZoom((z) => {
          const n = stepZoom(z, -1)
          if (n === 1) {
            setFit('fit')
            setPan({ x: 0, y: 0 })
          }
          return n
        })
      },
      info: () => setShowInfo((s) => !s),
      detach: () => onDetach?.(),
      close: () => {
        const d = closePlayerDecision({
          fullscreen: !!document.fullscreenElement,
          menuOpen,
          pickOpen,
          showQueue,
          onPage: !!onPage,
          comparing: !!cmp
        })
        if (d.type === 'exitFullscreen') return void document.exitFullscreen()
        if (d.type === 'closeMenu') return setMenuOpen(false)
        if (d.type === 'closePick') return setPickOpen(false)
        if (d.type === 'closeQueue') return setShowQueue(false) // Esc first closes the queue panel (the page's playlist stays)
        if (d.type === 'exitCompare') {
          setCmp(null) // Esc first leaves the comparison, back to the single view of A
          return setBSize(null)
        }
        onClose()
      },
      // Editing actions (MP-2). Marks only set the range shown here; the editor does the editing.
      // (The position is read now, not inside the state updater, which React runs later.)
      markIn: () => {
        const m = el()
        const at = m ? m.currentTime : 0
        if (m && timed) setMarks((x) => ({ ...x, a: at }))
      },
      markOut: () => {
        const m = el()
        const at = m ? m.currentTime : 0
        if (m && timed) setMarks((x) => ({ ...x, b: at }))
      },
      addToProject: () => void ask('addToProject'),
      assignToPanel: () => void ask('assignToPanel'),
      openInSplit: () => void ask('openInSplit', { range: marked }),
      sendRangeToTimeline: () => sendRange(),
      sendRange: () => sendRange(),
      captureFrame: () => void ask('captureFrame'),
      setThumbnail: () => void ask('setThumbnail'),
      addToLibrary: () => void ask('addToLibrary'),
      showInLibrary: () => void ask('showInLibrary'),
      showInProjectMedia: () => void ask('showInProjectMedia'),
      properties: () => {
        setMenuOpen(false)
        setShowInfo(true)
      }
    }
  }, [index, items.length, onIndex, onClose, onDetach, play, stopped, kind, info?.fps, timed, ask, marked, menuOpen, repeatAll, shuffle, abOn, abValid, marks.a, marks.b, tracks, audioSel, subSel, cmp, item, items, index, pickOpen, showQueue])

  function sendRange(): void {
    if ((kind === 'video' || kind === 'audio') && !marked) return setNote({ ok: false, text: 'Mark an In and an Out first (Shift+I and Shift+O), then send the range. The whole item is “Add to project”.' })
    void ask('sendRangeToTimeline', { range: marked })
  }

  const live = useRef(actions)
  live.current = actions

  /** The item reached its end: with A-B repeat on it starts again at A, otherwise the queue moves on. */
  const onEnd = (m: HTMLMediaElement): void => {
    const r = abRef.current
    if (r.on && r.a !== null) {
      m.currentTime = r.a
      void m.play().catch(() => {})
      return
    }
    setPlaying(false)
    if (cmpRef.current) return // comparing: the pair stays put (both hold their last frame) instead of moving the queue on
    actions.advance()
  }

  // A new order or a different list: the shuffle round and the way back start over from the current item.
  useEffect(() => {
    played.current = new Set([index])
    history.current = []
  }, [items]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pictures and GIFs move on by themselves after the chosen time (a queue of one only when repeating all).
  useEffect(() => {
    if (!slide || timed || error || !item || cmp || (items.length < 2 && !repeatAll)) return
    const t = window.setTimeout(() => live.current.advance(), slide * 1000)
    return () => window.clearTimeout(t)
  }, [slide, timed, error, item?.path, cycle, items.length, repeatAll, !!cmp]) // eslint-disable-line react-hooks/exhaustive-deps

  // B left the queue (removed, or dropped when its protected folder locked): leave compare, which releases B's decoder.
  useEffect(() => {
    if (cmp && (!items.some((x) => x.path === cmp.b.path) || item?.path === cmp.b.path || kind === 'audio')) {
      setCmp(null)
      setBSize(null)
    }
  }, [items, cmp, item?.path, kind])

  // Queue editing. The playing item stays the playing item through a move; removing it moves on to the next.
  const q = { items, index }
  const queueOps = {
    move: (from: number, to: number): void => onQueue(moveQueueItem(q, from, to)),
    remove: (i: number): void => onQueue(removeQueueItem(q, i)),
    clear: (): void => onQueue(clearQueueExceptCurrent(q))
  }

  // The same actions answer to Command Search, and to the keys of the registry while the player is open.
  useEffect(() => {
    const run = (id: string) => (): void => (live.current as Record<string, () => void>)[id.slice('player.'.length)]?.()
    return registerCommands(Object.fromEntries(PLAYER_COMMAND_IDS.filter((id) => id !== 'player.detach' || !detached).map((id) => [id, { run: run(id) }])))
  }, [detached])

  usePlayerWindowKeys(!!detached, live, media, KEYS)

  // Playlist lengths (page and float): each timed, unprotected item is probed once, one after the other, at most 50.
  useEffect(() => {
    if (!variant || !showQueue) return
    const todo = items
      .filter((it) => (it.kind === 'video' || it.kind === 'audio') && !isProtectedPath(it.path) && !asked.current.has(it.path))
      .slice(0, Math.max(0, 50 - asked.current.size))
    if (!todo.length) return
    for (const it of todo) asked.current.add(it.path)
    let live = true
    void (async () => {
      for (const it of todo) {
        const d = await mediaLength(it.path, it.kind)
        if (!live) return asked.current.delete(it.path)
        setLengths((m) => ({ ...m, [it.path]: d }))
      }
    })()
    return () => {
      live = false
      for (const it of todo) if (!(it.path in lengthsRef.current)) asked.current.delete(it.path)
    }
  }, [variant, showQueue, items])

  // Pan by dragging when zoomed.
  const drag = useRef<{ x: number; y: number; pan: { x: number; y: number } } | null>(null)
  const box = (): { w: number; h: number } => {
    const r = stage.current?.getBoundingClientRect()
    const side = cmpRef.current?.layout === 'side' // each picture has half the stage
    return { w: (r?.width ?? 0) / (side ? 2 : 1), h: r?.height ?? 0 }
  }

  if (!item) return <div className="player-empty">Nothing to play.</div>

  const title = displayTitle(item.title, item.kind)
  const dur = duration || info?.duration || 0
  const natural = size ?? (info && info.width ? { w: info.width, h: info.height } : null)
  const mediaStyle: React.CSSProperties = {
    objectFit: fit === 'fill' ? 'cover' : 'contain',
    transform: zoom > 1 ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` : undefined,
    cursor: zoom > 1 ? 'grab' : undefined
  }
  const common = {
    className: 'player-media',
    style: mediaStyle,
    draggable: false,
    onPointerDown: (e: React.PointerEvent) => {
      if (zoom <= 1) return
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      drag.current = { x: e.clientX, y: e.clientY, pan }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (d) setPan(clampPan({ x: d.pan.x + (e.clientX - d.x) / zoom, y: d.pan.y + (e.clientY - d.y) / zoom }, zoom, box()))
    },
    onPointerUp: () => (drag.current = null),
    onWheel: (e: React.WheelEvent) => {
      if (!e.ctrlKey && kind !== 'image' && kind !== 'gif') return
      actions[e.deltaY < 0 ? 'zoomIn' : 'zoomOut']()
    }
  }

  const compareNote = cmp ? sizeNote(natural, bSize) : null
  const sources = stopped ? undefined : src
  const infoList = <MediaPlayerInfo title={title} itemPath={item.path} info={info} kind={kind} natural={natural} dur={dur} timed={timed} />
  const keyOf = (id: string): string | undefined => COMMANDS.find((c) => c.id === `player.${id}`)?.shortcut
  const actionsMenu = onAction && (
    <div className="player-actions" ref={menuBox}>
      <button
        className={variant ? 'ghost small' : 'link small'}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title="Use this item: add it to the project, a panel, the Library, Split / Trim; capture a frame; set a thumbnail. Nothing changes the file."
        onClick={() => setMenuOpen((o) => !o)}
      >
        ⋯ Actions
      </button>
      {menuOpen && (
        <div className="player-menu" role="menu" aria-label="Player actions">
          {MENU.map((m) => {
            const why = m.id === 'properties' ? null : actionRefusal(m.id, item.kind, isProtectedPath(item.path))
            return (
              <button key={m.id} role="menuitem" disabled={!!why} title={why ?? m.tip} data-action={m.id} onClick={() => (actions as Record<string, () => void>)[m.id]()}>
                {m.label}
              </button>
            )
          })}
          <EditInImageStudioItem
            flagOn={imageStudioOn}
            detached={detached}
            kind={item.kind}
            path={item.path}
            onClosed={() => setMenuOpen(false)}
            onRefused={(text) => setNote({ ok: false, text })}
          />
          {detached && (
            <button
              role="menuitem"
              data-action="resetWindow"
              title="Forget the saved size and position of this window and return to the default"
              onClick={() => {
                setMenuOpen(false)
                void window.api.player.resetWindow()
              }}
            >
              Reset player window
            </button>
          )}
        </div>
      )}
    </div>
  )
  // Secondary controls (page and float): one "⋯ More" menu instead of a second transport row (UIREVIEW D5/D7). Each entry runs
  // the same action as its command (and its key), so nothing is lost; the full list is also in Media › Player.
  const moreItems: MenuItem[] = [
    ...(timed ? [{ label: 'Stop', shortcut: keyOf('stop'), title: 'Back to the start and free the file', onSelect: actions.stop }] : []),
    ...(timed && onFloat ? [{ label: 'A–B loop', shortcut: keyOf('abRepeat'), checked: abActive, title: AB_HELP, onSelect: actions.abRepeat }] : []),
    ...(timed
      ? [
          { separator: true, label: '' },
          { label: 'Mark In', shortcut: keyOf('markIn'), checked: marks.a !== null, onSelect: actions.markIn },
          { label: 'Mark Out', shortcut: keyOf('markOut'), checked: marks.b !== null, onSelect: actions.markOut },
          { label: 'Clear marks', shortcut: keyOf('clearMarks'), disabled: marks.a === null && marks.b === null, onSelect: actions.clearMarks },
          { separator: true, label: '' },
          { label: 'Loop this item', shortcut: keyOf('loop'), checked: loop, onSelect: actions.loop },
          { label: 'Normalize volume', shortcut: keyOf('normalize'), checked: normalize, title: 'Even out loud and quiet files toward −16 LUFS for playback only', onSelect: actions.normalize }
        ]
      : []),
    ...(kind !== 'audio'
      ? [
          { separator: true, label: '' },
          { label: fit === 'fill' ? 'Fit the picture' : 'Fill the view', shortcut: keyOf('fit'), onSelect: actions.fit },
          { label: 'Zoom in', shortcut: keyOf('zoomIn'), disabled: zoom >= 8, onSelect: actions.zoomIn },
          { label: `Zoom out (${Math.round(zoom * 100)}%)`, shortcut: keyOf('zoomOut'), disabled: zoom <= 1, onSelect: actions.zoomOut },
          ...(onFloat ? [{ label: 'Compare with another item…', shortcut: keyOf('compare'), checked: !!cmp, onSelect: actions.compare }] : []),
          { label: 'Fullscreen', shortcut: keyOf('fullscreen'), onSelect: actions.fullscreen }
        ]
      : []),
    ...(onPage && subCues
      ? [{ separator: true, label: '' }, { label: 'Subtitle size', items: SUBTITLE_SIZES.map((s) => ({ label: `Text ${s}`, radio: true, checked: subSize === s, onSelect: () => setSubSize(s) })) }]
      : []),
    ...(onPage && onDetach ? [{ separator: true, label: '' }, { label: 'Open in its own window', title: 'It keeps playing while you work here', onSelect: onDetach }] : [])
  ]
  // Controls drawn by both layouts (one definition each).
  const slideSelect = (
    <select title="Move on to the next item by itself after this many seconds (pictures and GIFs)" aria-label="Slide time" value={slide ?? ''} onChange={(e) => setSlide(e.target.value ? Number(e.target.value) : null)}>
      {SLIDE_SECONDS.map((s) => (
        <option key={s ?? 'off'} value={s ?? ''}>{s === null ? 'Stay' : `${s} s${s === DEFAULT_SLIDE_SECONDS ? ' (usual)' : ''}`}</option>
      ))}
    </select>
  )
  const speedSelect = (
    <select className={variant ? 'player-pill' : undefined} title="Playback speed ([ slower, ] faster)" aria-label="Speed" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
      {SPEEDS.map((s) => (
        <option key={s} value={s}>{variant ? (s % 1 ? String(s) : s.toFixed(1)) : s}×</option>
      ))}
    </select>
  )
  const audioSelect = kind === 'video' && tracks.audio.length > 1 && (
    <select
      className={variant ? 'player-pill' : undefined}
      title="Audio track (Shift+A switches to the next). Your choice is kept for this item until the player closes."
      aria-label="Audio track"
      value={audioSel ?? tracks.audio[0].index}
      onChange={(e) => void chooseAudio(Number(e.target.value))}
    >
      {tracks.audio.map((a, n) => (
        <option key={a.index} value={a.index}>{audioLabel(a, n)}</option>
      ))}
    </select>
  )
  const subtitleSelect = (
    <select className={variant ? 'player-pill' : undefined} title="Subtitles (T cycles). Picture-based subtitles are listed but can’t be shown." aria-label="Subtitles" value={subSel} onChange={(e) => void chooseSub(e.target.value)}>
      {subtitleOptions(tracks).map((o) => (
        <option key={o.id} value={o.id} disabled={o.disabled} title={o.tip}>{variant ? (o.id === 'off' ? 'Subtitles: off' : `Subtitles: ${o.label}`) : o.label}</option>
      ))}
    </select>
  )
  const volumeSlider = <input type="range" className="player-volume player-vol" aria-label="Volume" title="Volume (Up/Down)" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => setVol({ volume: Number(e.target.value), muted: false })} />
  const muteButton = (
    <Button kind="ghost" className={variant ? 'player-vol-btn' : 'player-vol'} title="Mute (M)" aria-label="Mute" selected={muted} onClick={actions.mute}>
      {muted || volume === 0 ? '🔇' : '🔊'}
    </Button>
  )
  const moreMenu = <Menu label="⋯" ariaLabel="More player controls" title="More: stop, In / Out marks, loop, normalize, zoom, fullscreen" className="player-more" align="right" items={moreItems} />
  function playerShellHead(): React.JSX.Element {
    return (
      <>
{onFloat && (
        <div className="player-head">
          <span className="player-title" title={title}>{title}</span>
          <span className="player-count muted">{items.length > 1 ? `${index + 1} / ${items.length}` : ''}</span>
          {onOpenPage && (
            <Button kind="ghost" className="small" title="Show this queue on the Player page, with the playlist and every control" onClick={onOpenPage}>
              Open Player
            </Button>
          )}
          <Button kind="ghost" className="small" title="Close the player (Esc)" aria-label="Close player" onClick={onClose}>✕</Button>
        </div>
      )}
      {!variant && <div className="player-head">
        <span className="player-title" title={title}>{title}</span>
        <span className="player-count muted">{items.length > 1 ? `${index + 1} / ${items.length}` : ''}</span>
        {!detached && onDetach && (
          <button className="link small" title="Open the player in its own window; it keeps playing while you work here (Command: Player: open in its own window)" onClick={onDetach}>
            ⧉ Detach
          </button>
        )}
        {actionsMenu}
        <button className="link small" title="Resolution, codec, frame rate and duration (I)" aria-pressed={showInfo} onClick={actions.info}>ⓘ Info</button>
        {!detached && <button className="link small" title="Close the player (Esc)" aria-label="Close player" onClick={onClose}>✕</button>}
      </div>}
      </>
    )
  }
  function playerShellMain(): React.JSX.Element {
    return (
      <>
<div className="player-main">
      <div ref={stage} className={`player-stage${cmp ? ` cmp cmp-${cmp.layout}` : ''}`} onDoubleClick={actions.fullscreen}>
        <div className={cmp ? 'cmp-pane cmp-a' : 'cmp-none'} data-testid={cmp ? 'compare-a' : undefined}>
        {error ? (
          <div className="player-error" role="alert">
            <strong>Can’t play this item</strong>
            <span>{error}</span>
            {items.length > 1 && <span className="muted">Use Next or Previous to continue.</span>}
          </div>
        ) : kind === 'video' ? (
          <video
            key={`${item.path}|${alt ?? ''}`}
            ref={bindMedia}
            {...common}
            src={sources}
            crossOrigin="anonymous"
            autoPlay={wantPlay.current}
            loop={loop && !abActive}
            playsInline
            disablePictureInPicture
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={(e) => onEnd(e.currentTarget)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
            onLoadedMetadata={(e) => setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })}
            onError={failed}
            style={{ ...mediaStyle, ['--cue-scale' as string]: subtitleScale(subSize) }}
          />
        ) : kind === 'audio' ? (
          <div className="player-audio">
            <div className="player-art" aria-hidden>🎵</div>
            <audio
              key={item.path}
              ref={bindMedia}
              src={sources}
              autoPlay={wantPlay.current}
              loop={loop && !abActive}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={(e) => onEnd(e.currentTarget)}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
              onError={failed}
            />
          </div>
        ) : (
          <img
            key={item.path}
            ref={bindImg}
            {...common}
            src={src}
            crossOrigin="anonymous"
            alt=""
            onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={failed}
          />
        )}
        </div>
        {cmp && (
          <>
            <div className="cmp-pane cmp-b" style={cmp.layout === 'wipe' ? { clipPath: wipeGeometry(wipe).clip } : undefined}>
              {/* Stop frees side B's decoder and file handle too; it is attached again on Play. */}
              {!stopped && (
                <PlayerCompareSide
                  key={cmp.b.path}
                  item={cmp.b}
                  getA={getA}
                  fps={fps}
                  volume={volume}
                  silent={muted || cmp.audio !== 'b'}
                  lowLoad={!!exportBusy}
                  mediaProps={common}
                  onSize={setBSize}
                />
              )}
            </div>
            <span className="cmp-label cmp-label-a" data-testid="compare-label-a" title={item.title}>A · {item.title}</span>
            <span className="cmp-label cmp-label-b" data-testid="compare-label-b" title={cmp.b.title}>B · {cmp.b.title}</span>
            {cmp.layout === 'wipe' && (
              <div
                className="cmp-divider"
                data-wipe="1"
                data-testid="compare-divider"
                role="slider"
                tabIndex={0}
                aria-label="Wipe divider between A and B"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(wipe * 100)}
                title="Drag to wipe between A (left) and B (right). Left / Right nudge it; hold Shift for fine steps."
                style={{ left: `${wipeGeometry(wipe).percent}%` }}
                onPointerDown={(e) => {
                  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
                  e.currentTarget.dataset.drag = '1'
                  e.stopPropagation()
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.dataset.drag !== '1') return
                  const r = stage.current?.getBoundingClientRect()
                  if (!r) return
                  const p = wipeFromPointer(e.clientX, r.left, r.width)
                  setWipe(p)
                  setSessionWipe(p)
                }}
                onPointerUp={(e) => {
                  delete e.currentTarget.dataset.drag
                }}
                onDoubleClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
                  e.preventDefault()
                  e.stopPropagation()
                  const p = nudgeWipe(wipe, e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey)
                  setWipe(p)
                  setSessionWipe(p)
                }}
              >
                <span aria-hidden>⇹</span>
              </div>
            )}
          </>
        )}
        {audioUrl && kind === 'video' && !stopped && <audio key={audioUrl} ref={bindAudio} src={audioUrl} preload="auto" hidden />}
        {busy && <div className="player-busy muted" role="status">{busy}</div>}
        {stopped && !error && (
          <button className="player-resume" title="Play from the start" onClick={actions.playPause}>
            ▶ Stopped. Play
          </button>
        )}
      </div>
        {showInfo && !showQueue && infoList}
      </div>
      </>
    )
  }
  function playerShellCompare(): React.JSX.Element {
    return (
      <>
{(cmp || pickOpen) && (
        <div className="player-compare" role="group" aria-label="Compare">
          {pickOpen && (
            <div className="player-compare-pick" role="menu" aria-label="Compare with">
              <span className="muted">Compare “{item.title}” with:</span>
              {compareCandidates(items, index).map(({ item: c }) => (
                <button
                  key={c.path}
                  role="menuitem"
                  data-testid="compare-pick"
                  title={`Show ${c.title} next to ${item.title}`}
                  onClick={() => {
                    setCmp({ b: c, layout: cmp?.layout ?? 'wipe', audio: 'a' })
                    setBSize(null)
                    setWipe(getSessionWipe())
                    setPickOpen(false)
                  }}
                >
                  {c.kind === 'video' ? '🎬' : '🖼'} {c.title}
                </button>
              ))}
              <button className="link small" onClick={() => setPickOpen(false)}>Cancel</button>
            </div>
          )}
          {cmp && !pickOpen && (
            <>
              <strong>Compare</strong>
              <button aria-pressed={cmp.layout === 'side'} className={cmp.layout === 'side' ? 'active' : ''} title="Show A and B next to each other (Shift+L switches)" onClick={() => setCmp({ ...cmp, layout: 'side' })}>Side by side</button>
              <button aria-pressed={cmp.layout === 'wipe'} className={cmp.layout === 'wipe' ? 'active' : ''} title="Show A and B in one picture with a draggable divider (Shift+L switches)" onClick={() => setCmp({ ...cmp, layout: 'wipe' })}>Wipe</button>
              <button aria-pressed={cmp.audio === 'b'} title="Which sound you hear: A or B (Shift+B)" onClick={actions.compareAudio}>Sound: {cmp.audio.toUpperCase()}</button>
              <button title="Choose another item for B" onClick={() => setPickOpen(true)}>Change B…</button>
              <button title="Leave the comparison and go back to A alone (Esc)" onClick={actions.compare}>Exit compare</button>
            </>
          )}
        </div>
      )}
      </>
    )
  }
  function playerShellSeek(): React.JSX.Element {
    return (
      <>
        <div className="player-seek">
          {timed ? (
            <>
              <div className="player-seekbox">
              {ab && dur > 0 && (
                <span
                  className={`player-abrange${abActive ? ' on' : ''}`}
                  aria-hidden
                  style={{ left: `${(ab.start / dur) * 100}%`, width: `${((ab.end - ab.start) / dur) * 100}%` }}
                />
              )}
              <input
                type="range"
                aria-label="Seek"
                title="Drag to scrub; Left/Right jump 5 seconds, , and . step one frame"
                min={0}
                max={dur > 0 ? dur : 0}
                step={0.01}
                value={Math.min(time, dur || 0)}
                disabled={!dur}
                onChange={(e) => {
                  const m = media.current
                  if (m) m.currentTime = seekTarget(Number(e.target.value), m.duration)
                }}
              />
              </div>
            </>
          ) : (
            <span className="muted player-still-note">{kind === 'gif' ? 'GIF' : 'Picture'}{natural ? ` · ${natural.w} × ${natural.h}` : ''}</span>
          )}
        </div>
      </>
    )
  }
  function playerShellControlsVariant(): React.JSX.Element {
    return (
      <>
        <div className="player-controls player-controls-one">
            <Toolbar
              label="Player transport"
              items={[
                { id: 'prev', label: 'Previous item', icon: '⏮', shortcut: 'Page Up', group: 'play', disabled: shuffle ? history.current.length === 0 : index <= 0 && !(repeatAll && items.length > 1), run: actions.previous },
                ...(timed ? [{ id: 'play', label: playing ? 'Pause' : 'Play', icon: playing ? '⏸' : '▶', shortcut: 'Space', group: 'play', run: actions.playPause }] : []),
                { id: 'next', label: 'Next item', icon: '⏭', shortcut: 'Page Down', group: 'play', disabled: shuffle || repeatAll ? items.length < 2 : index >= items.length - 1, run: actions.next },
                ...(onFloat ? [{ id: 'queue', label: 'Queue', icon: '☰', shortcut: 'Q', hint: 'show or hide the queue list', group: 'mode', pressed: showQueue, run: actions.queue }] : [])
              ]}
            />
            {timed && onPage && (
              <div className="player-counter" role="group" aria-label="Position and length">
                <span className="player-counter-cell">
                  <span className="player-counter-label">Timecode</span>
                  {kind === 'video' ? (
                    <Button
                      kind="ghost"
                      className="player-time player-time-btn"
                      aria-label="Frame readout"
                      title={frameNo ? 'Frame number. Click to show the timecode instead.' : 'Timecode (hours:minutes:seconds:frames). Click to show the frame number instead.'}
                      onClick={() => setFrameNo((v) => !v)}
                    >
                      {frameNo ? `F ${frameIndex(time, info?.fps)}` : frameTimecode(time, info?.fps)}
                    </Button>
                  ) : (
                    <span className="player-time">{formatClock(time)}</span>
                  )}
                </span>
                <span className="player-counter-cell">
                  <span className="player-counter-label">Duration</span>
                  <span className="player-time">{kind === 'video' ? frameTimecode(dur, info?.fps) : formatClock(dur)}</span>
                </span>
              </div>
            )}
            {timed && onFloat && <span className="player-clock muted">{formatClock(time)} / {formatClock(dur)}</span>}
            {!timed && slideSelect}
            {timed && onPage && (
              <>
                <Button kind="ghost" title={AB_HELP} aria-label="A-B repeat" selected={abActive} className="player-pill" onClick={actions.abRepeat}>A–B loop</Button>
                {speedSelect}
                {audioSelect}
                {kind === 'video' && tracks.subtitles.length + tracks.external.length > 0 && subtitleSelect}
                {kind === 'video' && (
                  <span className="player-pill player-framestep" role="group" aria-label="Frame step" title={step.tip}>
                    Frame step
                    <Button kind="ghost" aria-label="Previous frame" title={`Previous frame (,) ${step.tip ?? ''}`} disabled={!step.ok} onClick={actions.stepBack}>‹</Button>
                    <Button kind="ghost" aria-label="Next frame" title={`Next frame (.) ${step.tip ?? ''}`} disabled={!step.ok} onClick={actions.stepForward}>›</Button>
                  </span>
                )}
                {normalize && norm.text && <span className="muted" data-testid="norm-readout" data-phase={norm.phase} title={norm.text}>{norm.text.length > 24 ? 'Unavailable' : norm.text}</span>}
              </>
            )}
            <span className="player-spacer" />
            {timed && (
              <>
                {onPage && <span className="muted player-vol-label">Volume</span>}
                {muteButton}
                {onPage && volumeSlider}
              </>
            )}
            {moreItems.length > 0 && moreMenu}
          </div>
      </>
    )
  }
  function playerShellControlsWindow(): React.JSX.Element {
    return (
      <>
        <div className="player-controls">
          <Toolbar
            label="Player transport"
            items={[
              { id: 'prev', label: 'Previous item', icon: '⏮', shortcut: 'Page Up', group: 'play', disabled: shuffle ? history.current.length === 0 : index <= 0 && !(repeatAll && items.length > 1), run: actions.previous },
              ...(timed
                ? [
                    { id: 'play', label: playing ? 'Pause' : 'Play', icon: playing ? '⏸' : '▶', shortcut: 'Space', group: 'play', run: actions.playPause },
                    { id: 'stop', label: 'Stop', icon: '⏹', shortcut: 'X', hint: 'back to the start and free the file', group: 'play', run: actions.stop }
                  ]
                : []),
              { id: 'next', label: 'Next item', icon: '⏭', shortcut: 'Page Down', group: 'play', disabled: shuffle || repeatAll ? items.length < 2 : index >= items.length - 1, run: actions.next },
              { id: 'frame-back', label: 'Previous frame', icon: '◀|', hint: step.tip, group: 'frame', disabled: !step.ok, run: actions.stepBack },
              { id: 'frame-fwd', label: 'Next frame', icon: '|▶', hint: step.tip, group: 'frame', disabled: !step.ok, run: actions.stepForward },
              { id: 'queue', label: 'Queue', icon: '☰ Queue', shortcut: 'Q', hint: 'show or hide the queue list', group: 'mode', pressed: showQueue, run: actions.queue }
            ]}
          />
          {timed && (
            <div className="player-counter" role="group" aria-label="Position and length">
              <span className="player-counter-cell">
                <span className="player-counter-label">Timecode</span>
                <span className="player-time">{formatClock(time)}</span>
              </span>
              <span className="player-counter-cell">
                <span className="player-counter-label">Duration</span>
                <span className="player-time">{formatClock(dur)}</span>
              </span>
              {kind === 'video' && (
                <button
                  className="link small player-frame"
                  title={frameNo ? 'Frame number. Click to show the timecode (hours:minutes:seconds:frames) instead.' : 'Timecode (hours:minutes:seconds:frames). Click to show the frame number instead.'}
                  aria-label="Frame readout"
                  onClick={() => setFrameNo((v) => !v)}
                >
                  {frameNo ? `Frame ${frameIndex(time, info?.fps)}` : frameTimecode(time, info?.fps)}
                </button>
              )}
            </div>
          )}
          {!timed && slideSelect}
          {timed && (
            <>
              {speedSelect}
              <button title="Mark In at this position (Shift+I). With an Out, Open in Split / Trim uses the range." aria-label="Mark In" className={`player-tool${marks.a !== null ? ' active' : ''}`} onClick={actions.markIn}>[ In</button>
              <button title="Mark Out at this position (Shift+O)" aria-label="Mark Out" className={`player-tool${marks.b !== null ? ' active' : ''}`} onClick={actions.markOut}>Out ]</button>
              {(marks.a !== null || marks.b !== null) && <button className="player-tool" title="Clear the In and Out marks (Shift+X); this also switches A-B repeat off" aria-label="Clear marks" onClick={actions.clearMarks}>Clear</button>}
              <button title="A-B repeat (A): play the marked part over and over, from In to Out (or to the end with only an In). It takes over from Loop while on. Mark an In first (Shift+I)." aria-label="A-B repeat" aria-pressed={abActive} className={abActive ? 'active' : ''} onClick={actions.abRepeat}>A-B</button>
              {audioSelect}
              {kind === 'video' && tracks.subtitles.length + tracks.external.length > 0 && (
                <>
                  {subtitleSelect}
                  {subCues && (
                    <select title="Subtitle size" aria-label="Subtitle size" value={subSize} onChange={(e) => setSubSize(e.target.value as SubtitleSize)}>
                      {SUBTITLE_SIZES.map((s) => (
                        <option key={s} value={s}>Text {s}</option>
                      ))}
                    </select>
                  )}
                </>
              )}
              {muteButton}
              {volumeSlider}
              <button
                title="Normalize volume (Shift+N): even out loud and quiet files toward −16 LUFS with a limiter so peaks never clip. Playback only: the file and exports are not changed. Off by default."
                aria-label="Normalize volume"
                aria-pressed={normalize}
                className={`player-tool${normalize ? ' active' : ''}`}
                onClick={actions.normalize}
              >
                Norm
              </button>
              {normalize && norm.text && <span className="muted" data-testid="norm-readout" data-phase={norm.phase} title={norm.text}>{norm.text.length > 24 ? 'Unavailable' : norm.text}</span>}
              <button title="Repeat this item (L)" aria-label="Loop" aria-pressed={loop} className={`player-tool${loop ? ' active' : ''}`} onClick={actions.loop}>🔁</button>
            </>
          )}
          {kind !== 'audio' && (
            <>
              <button className="player-tool" title="Fit the whole picture, or fill the view (V)" aria-label="Fit or fill" aria-pressed={fit === 'fill'} onClick={actions.fit}>{fit === 'fill' ? 'Fill' : 'Fit'}</button>
              <button className="player-tool" title="Zoom out (-)" aria-label="Zoom out" disabled={zoom <= 1} onClick={actions.zoomOut}>−</button>
              <span className="player-zoom player-tool muted">{Math.round(zoom * 100)}%</span>
              <button className="player-tool" title="Zoom in (+). Drag the picture to pan." aria-label="Zoom in" disabled={zoom >= 8} onClick={actions.zoomIn}>+</button>
              <button title="Compare with another queued item, side by side or with a wipe divider (Shift+C). Nothing is added to a project." aria-label="Compare" aria-pressed={!!cmp} className={`player-tool${cmp ? ' active' : ''}`} onClick={actions.compare}>Compare</button>
              <button className="player-tool" title="Fullscreen (F or double-click the picture)" aria-label="Fullscreen" onClick={actions.fullscreen}>⛶</button>
            </>
          )}
          {!showQueue && (
            <>
              <Button kind="ghost" className={`player-tool${shuffle ? ' active' : ''}`} aria-label="Shuffle" aria-pressed={shuffle} title="Play the items in random order, each once per round (Shift+S)" onClick={actions.shuffle}>🔀</Button>
              <Button kind="ghost" className={`player-tool${repeatAll ? ' active' : ''}`} aria-label="Repeat all" aria-pressed={repeatAll} title="Start the queue again after the last item (R)" onClick={actions.repeatAll}>🔁 All</Button>
            </>
          )}
        </div>
      </>
    )
  }
  function playerShellBar(): React.JSX.Element {
    return (
      <>
      <div className="player-bar">
        {playerShellSeek()}
        {variant ? playerShellControlsVariant() : playerShellControlsWindow()}
      </div>
      </>
    )
  }
  function playerShellQueue(): React.JSX.Element {
    return (
      <>
{showQueue && (
        <div className="player-queue" role="region" aria-label="Queue">
          {onPage && (
            <div className="player-side-tools">
              <span className="player-count muted">{items.length > 1 ? `${index + 1} / ${items.length}` : ''}</span>
              <span className="player-spacer" />
              {actionsMenu}
              <Button kind="ghost" className="small" title="Close the player (Esc)" aria-label="Close player" onClick={onClose}>✕</Button>
            </div>
          )}
          {variant ? (
            <div className="player-queue-head player-queue-head-one">
              <strong>Playlist</strong>
              <span className="muted">
                {items.length} {items.length === 1 ? 'item' : 'items'}
                {(() => {
                  const t = playlistTotal(items.map((it, i) => (i === index && dur > 0 ? dur : lengths[it.path])))
                  return t ? ` · ${t}` : ''
                })()}
              </span>
              <span className="player-spacer" />
              <Button kind="ghost" className="player-text-toggle" aria-label="Shuffle" selected={shuffle} title="Play the items in random order, each once per round (Shift+S)" onClick={actions.shuffle}>Shuffle</Button>
              <span className="muted" aria-hidden>·</span>
              <Button kind="ghost" className="player-text-toggle" aria-label="Repeat all" selected={repeatAll} title="Start the queue again after the last item (R)" onClick={actions.repeatAll}>Repeat</Button>
              {items.length > 1 && <span className="muted" aria-hidden>·</span>}
              {items.length > 1 && <Button kind="ghost" className="player-text-toggle" title="Remove everything except the playing item" onClick={queueOps.clear}>Clear</Button>}
            </div>
          ) : (
          <div className="player-queue-head">
            <strong>Playlist <span className="muted">{items.length} {items.length === 1 ? 'item' : 'items'}</span></strong>
            <Button kind="ghost" className={`small${shuffle ? ' active' : ''}`} aria-label="Shuffle" aria-pressed={shuffle} title="Play the items in random order, each once per round (Shift+S)" onClick={actions.shuffle}>🔀 Shuffle</Button>
            <Button kind="ghost" className={`small${repeatAll ? ' active' : ''}`} aria-label="Repeat all" aria-pressed={repeatAll} title="Start the queue again after the last item (R)" onClick={actions.repeatAll}>🔁 Repeat</Button>
            <button className="link small" title="Remove everything except the playing item" disabled={items.length < 2} onClick={queueOps.clear}>Clear</button>
            <button className="link small" title="Hide the queue (Q)" aria-label="Hide queue" onClick={actions.queue}>✕</button>
          </div>
          )}
          <ol>
            {items.map((it, i) => (
              <li
                key={`${i}|${it.path}`}
                className={`${i === index ? 'current' : ''} ${overRow === i ? 'over' : ''}`}
                draggable
                data-testid="queue-row"
                onDragStart={(e) => {
                  dragFrom.current = i
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(i))
                }}
                onDragOver={(e) => {
                  if (dragFrom.current === null) return
                  e.preventDefault()
                  setOverRow(i)
                }}
                onDragLeave={() => setOverRow((o) => (o === i ? null : o))}
                onDrop={(e) => {
                  e.preventDefault()
                  const from = dragFrom.current
                  dragFrom.current = null
                  setOverRow(null)
                  if (from !== null) queueOps.move(from, i)
                }}
                onDragEnd={() => {
                  dragFrom.current = null
                  setOverRow(null)
                }}
              >
                <ListRow
                  className="q-jump"
                  selected={i === index}
                  current={i === index}
                  title={`${it.title}: play this item. Alt+Up / Alt+Down move it, Delete removes it.`}
                  onClick={() => jumpRef.current(i)}
                  onKeyDown={(e) => {
                    const row = e.currentTarget
                    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                      e.preventDefault()
                      e.stopPropagation()
                      const to = i + (e.key === 'ArrowUp' ? -1 : 1)
                      queueOps.move(i, to)
                      // keep the keyboard focus on the moved row
                      setTimeout(() => row.closest('ol')?.querySelectorAll<HTMLElement>('.q-jump')[clamp(to, 0, items.length - 1)]?.focus(), 0)
                    } else if (e.key === 'Delete') {
                      e.preventDefault()
                      e.stopPropagation()
                      queueOps.remove(i)
                    }
                  }}
                >
                  <span className="muted">{i + 1}</span>
                  <span className="q-thumb" aria-hidden>{it.kind === 'audio' ? <span className="thumb-placeholder">🎵</span> : <Thumb file={it.path} kind={it.kind} />}</span>
                  <span className="q-text">
                    <span className="q-title">{displayTitle(it.title, it.kind)}</span>
                    <span className="q-sub muted">
                      {queueRowMeta({
                        kind: it.kind,
                        path: it.path,
                        width: i === index && natural && natural.w > 0 ? natural.w : null,
                        height: i === index && natural && natural.h > 0 ? natural.h : null,
                        protectedPath: isProtectedPath(it.path)
                      })}
                    </span>
                  </span>
                  {(() => {
                    const label = queueRowDurationLabel({
                      variant: !!variant,
                      isCurrent: i === index,
                      currentDur: dur,
                      stored: lengths[it.path]
                    })
                    return label ? <span className="q-dur muted">{label}</span> : null
                  })()}
                </ListRow>
                <button className="q-x" aria-label={`Remove ${it.title} from the queue`} title="Remove from the queue" onClick={() => queueOps.remove(i)}>✕</button>
              </li>
            ))}
          </ol>
          {!onFloat && <div className="player-info-card">
            <Button kind="ghost" className="small" aria-expanded={showInfo} title="Resolution, codec, frame rate and duration (I)" onClick={actions.info}>ⓘ Info {showInfo ? '▾' : '▸'}</Button>
            {showInfo && infoList}
          </div>}
        </div>
      )}
      </>
    )
  }
  function playerShellNotes(): React.JSX.Element {
    return (
      <>
{(marks.a !== null || marks.b !== null || note || compareNote) && (
        <div className="player-notes">
          {compareNote && <span className="player-note" data-testid="compare-size-note">{compareNote}</span>}
          {(marks.a !== null || marks.b !== null) && (
            <span className="player-range" data-testid="player-range" title="The marked range. Open in Split / Trim uses it.">
              {marked
                ? `Range ${rangeText(marked)}`
                : `In ${marks.a !== null ? formatClock(marks.a) : '–'} · Out ${marks.b !== null ? formatClock(marks.b) : '–'}${marks.a !== null && marks.b !== null ? ' (Out must be after In)' : ''}`}
              <button className="link small" aria-label="Clear marks" title="Clear In and Out" onClick={() => setMarks({ a: null, b: null })}>✕</button>
            </span>
          )}
          {note && (
            <span className={`player-note ${note.ok ? '' : 'bad'}`} role="status" data-testid="player-note">
              {note.text}
            </span>
          )}
        </div>
      )}
      </>
    )
  }
  return (
    <div className={`player ${detached ? 'detached' : ''} ${full ? 'is-full' : ''} ${variant ? `v-${variant}` : ''}`} role="region" aria-label="Media player" data-variant={variant ?? 'window'}>
      {playerShellHead()}
      {playerShellMain()}
      {playerShellCompare()}
      {playerShellBar()}
      {playerShellQueue()}
      {playerShellNotes()}
</div>
  )
}
