import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_LOOP_QUERY,
  encodeLoopBrowserDrag,
  groupLoopsByTag,
  LOOP_BROWSER_ASSET_MIME,
  loopBrowserTags,
  queryLoopBrowser,
  type LoopEntry
} from '../../../../shared/music/loopBrowser'
import { Button } from '../../ui/Button'
import { SearchField, Select } from '../../ui/Fields'
import { endDrag, startDrag } from '../../store/dragPayload'

export type LoopBrowserAuditionApi = {
  /** Start or stop preview. Host may use `<audio>` or a stub in tests. */
  toggle: (loop: LoopEntry, playing: boolean) => void | Promise<void>
  /** Called when the picked row changes so the previous preview stops. */
  stop?: () => void
}

export type LoopBrowserProps = {
  loops: readonly LoopEntry[]
  /** Optional media URL resolver; when set, an `<audio>` element auditions the picked row. */
  mediaUrl?: (src: string) => string
  /** Extra audition hook (tests / engine). Defaults to HTMLAudioElement when `mediaUrl` is set. */
  audition?: LoopBrowserAuditionApi
  /** Empty-state copy when the catalogue has no loops yet. */
  emptyHint?: string
  /** Optional row under the audition bar (e.g. Labs synced-preview toggles). */
  auditionExtras?: React.ReactNode
  /** Notified when the picked loop id changes (null when cleared). */
  onPick?: (id: string | null) => void
}

/**
 * Loop browser: tag filter, search, audition, drag onto arrangement (same MIME as Library assets).
 * Mounted from MusicWorkspace via LoopBrowserHost (Tools › Loop browser… / Ctrl K). Catalogue is
 * passed in (Library audio and/or installed pack loops) so this panel stays free of pack-job I/O.
 */
export function LoopBrowser({
  loops,
  mediaUrl,
  audition,
  emptyHint = 'No loops yet. Import a licensed sound pack or tag Library audio as loops.',
  auditionExtras,
  onPick
}: LoopBrowserProps): React.JSX.Element {
  const [words, setWords] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  const pick = (id: string | null): void => {
    setPicked(id)
    onPick?.(id)
  }

  const allTags = useMemo(() => loopBrowserTags(loops), [loops])
  const list = useMemo(
    () => queryLoopBrowser(loops, { ...DEFAULT_LOOP_QUERY, words, tag, tags: [] }),
    [loops, words, tag]
  )
  const groups = useMemo(() => groupLoopsByTag(list), [list])
  const pickedLoop = picked ? loops.find((L) => L.id === picked) ?? null : null

  useEffect(() => {
    setPlaying(false)
    audition?.stop?.()
    const a = audioRef.current
    if (a) {
      a.pause()
      a.currentTime = 0
    }
  }, [picked, audition])

  useEffect(() => () => { audition?.stop?.() }, [audition])

  const toggleAudition = (): void => {
    if (!pickedLoop) return
    const next = !playing
    if (audition) {
      void Promise.resolve(audition.toggle(pickedLoop, next)).then(
        () => setPlaying(next),
        () => setPlaying(false)
      )
      return
    }
    const a = audioRef.current
    if (!a || !mediaUrl) return
    if (playing) {
      a.pause()
      a.currentTime = 0
      setPlaying(false)
    } else {
      void a.play().then(() => setPlaying(true), () => setPlaying(false))
    }
  }

  const onRowDragStart = (e: React.DragEvent, id: string): void => {
    startDrag(e.dataTransfer, 'assets', [id])
    // Keep MIME explicit for hosts that only read getData (matches shared contract).
    e.dataTransfer.setData(LOOP_BROWSER_ASSET_MIME, encodeLoopBrowserDrag([id]))
  }

  return (
    <section className="loop-browser" data-testid="loop-browser" aria-label="Loop browser">
      <header className="arr-toolbar">
        <h3 className="small">Loop browser</h3>
        <SearchField label="Search loops" placeholder="Search" value={words} testId="loop-browser-search" onChange={setWords} />
        <Select
          label="Tag"
          value={tag ?? ''}
          testId="loop-browser-tag"
          onChange={(v) => setTag(v || null)}
          options={[{ value: '', label: 'All tags' }, ...allTags.map((t) => ({ value: t, label: t }))]}
        />
      </header>

      {loops.length === 0 && <p className="muted" data-testid="loop-browser-empty">{emptyHint}</p>}
      {loops.length > 0 && list.length === 0 && (
        <p className="muted" data-testid="loop-browser-no-match">No loops match these filters.</p>
      )}

      {groups.map((g) => (
        <section key={g.label} className="loop-browser-group" aria-label={`Tag ${g.label}`} data-testid={`loop-browser-group-${g.label}`}>
          <h4 className="small">{g.label} <span className="muted">({g.items.length})</span></h4>
          <ul>
            {g.items.map((L) => (
              <li
                key={L.id}
                data-testid={`loop-browser-row-${L.id}`}
                aria-current={picked === L.id ? 'true' : undefined}
                draggable
                title="Drag onto the arrangement to place this loop"
                onDragStart={(e) => onRowDragStart(e, L.id)}
                onDragEnd={endDrag}
              >
                <Button
                  data-testid={`loop-browser-pick-${L.id}`}
                  aria-pressed={picked === L.id}
                  onClick={() => pick(L.id)}
                >
                  {L.title}
                </Button>
                {L.tags.map((t) => (
                  <span key={t} className="muted small" data-testid={`loop-browser-tag-chip-${L.id}-${t}`}> {t}</span>
                ))}
                {L.durationSec != null && (
                  <span className="muted small"> {L.durationSec.toFixed(1)} s</span>
                )}
                {L.bpm != null && (
                  <span className="muted small" data-testid={`loop-browser-bpm-${L.id}`}> {Math.round(L.bpm)} BPM</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {pickedLoop && (
        <div className="loop-browser-audition arr-toolbar" data-testid={`loop-browser-audition-${pickedLoop.id}`}>
          <span className="small">{pickedLoop.title}</span>
          <Button
            data-testid={`loop-browser-play-${pickedLoop.id}`}
            aria-pressed={playing}
            onClick={toggleAudition}
          >
            {playing ? 'Stop' : 'Play'}
          </Button>
          {mediaUrl && !audition && (
            <audio
              ref={audioRef}
              src={mediaUrl(pickedLoop.src)}
              preload="none"
              hidden
              data-testid={`loop-browser-audio-${pickedLoop.id}`}
              onEnded={() => setPlaying(false)}
              onPause={() => setPlaying(false)}
            />
          )}
        </div>
      )}
      {auditionExtras}
    </section>
  )
}
