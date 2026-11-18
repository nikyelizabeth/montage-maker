import { useEffect, useRef, useState } from 'react'
import { mediaUrl } from '../../util'
import { waveformColumns } from '../../../../shared/music/waveform'
import { Button } from '../../ui/Button'
import { SearchField, Select, TextField } from '../../ui/Fields'
import { Checkbox } from '../../ui/Toggle'
import { PACK_REFUSAL_TEXT, type PackRefusal } from '../../../../shared/music/packText'
import { DEFAULT_QUERY, assetTitle, groupAssets, isProtectedPath, queryAssets, type LibraryOp, type LibraryQuery } from '../../../../shared/library'
import { useLibrary } from '../../store/library'
import { endDrag, startDrag } from '../../store/dragPayload'
import { KEY_NOT_ANALYSED, bpmLabel, tempoFromAnalysis } from '../../../../shared/music/sampleSlices'
import { keyName } from '../../../../shared/music/musicDetect'
import type { EffectiveMusic } from '../../../../shared/music/musicAnalysisStore'
import { MusicAnalysisPanel } from './MusicAnalysisPanel'

/**
 * DAW-D13c cp1: the sample browser for the music studio. It lists the audio items of the Library (the same data and query code as
 * the Library view), with search, a tag filter, a favourites filter and categories (the tag groups). Tags and favourites are the
 * Library's own fields, changed through the same `library.op` calls; nothing new is stored. Protected items show a lock label.
 * BPM and key come in later checkpoints; nothing is guessed here.
 */
const humanBytes = (n: number): string => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${(n / 1024 ** 3).toFixed(2)} GB`)

/** DAW-D13c2 cp3: index a sample pack folder by reading only its pack.json. The result lives in this component only. */
function PackIndexPanel(): React.JSX.Element {
  const [job, setJob] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const [info, setInfo] = useState<{ name: string; fileCount: number; totalBytes: number; licence: string | null } | null>(null)
  useEffect(
    () =>
      window.api.library.onPackIndexDone((d) => {
        setJob(null)
        if (d.state === 'done' && d.index) { setInfo(d.index); setMsg('') }
        else { setInfo(null); setMsg(d.state === 'cancelled' ? 'Pack indexing cancelled.' : PACK_REFUSAL_TEXT[(d.reason ?? 'unreadable') as PackRefusal] ?? PACK_REFUSAL_TEXT.unreadable) }
      }),
    []
  )
  const start = async (): Promise<void> => {
    setMsg('')
    const r = await window.api.library.packIndexStart()
    if ('jobId' in r) { setInfo(null); setJob(r.jobId) }
    else if ('busy' in r) setMsg('A pack is already being indexed.')
  }
  return (
    <div className="pack-index" data-testid="pack-index">
      <div className="arr-toolbar">
        {job === null
          ? <Button data-testid="pack-index-start" onClick={() => void start()}>Index pack...</Button>
          : <Button data-testid="pack-index-cancel" onClick={() => void window.api.library.packIndexCancel(job)}>Cancel indexing</Button>}
        {job !== null && <span role="status" className="muted">Indexing...</span>}
      </div>
      {msg && <div role="status" className="muted" data-testid="pack-index-msg">{msg}</div>}
      {info && (
        <div role="status" data-testid="pack-index-result">
          <strong>{info.name}</strong>: {info.fileCount} {info.fileCount === 1 ? 'file' : 'files'}, {humanBytes(info.totalBytes)}. {info.licence ? `Licence: ${info.licence}` : 'Licence not stated'}
        </div>
      )}
    </div>
  )
}

const AUDITION_RATE = 48000
const AUDITION_WAVE_W = 480
const AUDITION_WAVE_H = 48

/**
 * DAW-D13c4 cp1: audition of the picked sample. The waveform is the whole file from the existing peaks path (`audio:playback:peaks`,
 * protected items decrypt in memory and keep their peaks in the encrypted cache); playback is a plain `<audio>` element on the
 * existing media route, so there is no new engine and nothing on the real-time audio thread. Play stops on Stop, at the end, when
 * another row is picked (this component unmounts) and when the Library locks (`unloadProtectedMedia`).
 */
function Audition({ id, src }: { id: string; src: string }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const el = useRef<HTMLAudioElement>(null)
  const [wave, setWave] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  useEffect(() => {
    let alive = true
    setWave('loading')
    void (window.api.audio.playback.peaks(src, id, 2, AUDITION_RATE) as Promise<{ ok?: boolean; blockFrames?: number; totalFrames?: number; data?: unknown } | undefined>).then(
      (r) => {
        const c = canvas.current
        if (!alive || !c) return
        if (!r || r.ok === false || typeof r.blockFrames !== 'number' || typeof r.totalFrames !== 'number' || !r.data) { setWave('unavailable'); return }
        const data = r.data instanceof Int16Array ? r.data : new Int16Array(r.data as ArrayLike<number>)
        const ctx = c.getContext('2d')
        if (!ctx) { setWave('unavailable'); return }
        ctx.clearRect(0, 0, c.width, c.height)
        ctx.fillStyle = '#9ad' // design-check-allow: waveform ink drawn on canvas
        const mid = c.height / 2
        waveformColumns(data, r.blockFrames, 0, r.totalFrames, c.width).forEach((col, x) => {
          const top = mid - col.max * mid
          ctx.fillRect(x, top, 1, Math.max(1, mid - col.min * mid - top))
        })
        setWave('ready')
      },
      () => { if (alive) setWave('unavailable') }
    )
    return () => { alive = false }
  }, [id, src])
  useEffect(() => () => { const a = el.current; if (a) { a.pause(); a.removeAttribute('src'); a.load() } }, [])
  const toggle = (): void => {
    const a = el.current
    if (!a) return
    if (playing) { a.pause(); a.currentTime = 0; setPlaying(false); setPos(0) }
    else void a.play().then(() => setPlaying(true), () => setPlaying(false))
  }
  return (
    <div className="sample-audition" data-testid={`sample-audition-${id}`}>
      <div style={{ position: 'relative', height: AUDITION_WAVE_H }} data-testid={`sample-wave-${id}`} data-state={wave}>
        <canvas ref={canvas} width={AUDITION_WAVE_W} height={AUDITION_WAVE_H} style={{ width: '100%', height: AUDITION_WAVE_H }} />
        {playing && <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: `${pos * 100}%`, width: 1, background: 'currentColor' }} />}
        {wave === 'loading' && <span className="muted small">Loading waveform…</span>}
        {wave === 'unavailable' && <span className="muted small" data-testid={`sample-wave-unavailable-${id}`}>Waveform unavailable for this sample.</span>}
      </div>
      <Button data-testid={`sample-audition-play-${id}`} aria-pressed={playing} onClick={toggle}>{playing ? 'Stop' : 'Play'}</Button>
      <audio ref={el} src={mediaUrl(src)} preload="none" hidden data-testid={`sample-audio-${id}`}
        onTimeUpdate={(e) => { const a = e.currentTarget; if (a.duration > 0) setPos(a.currentTime / a.duration) }}
        onEnded={() => { setPlaying(false); setPos(0) }} onPause={() => setPlaying(false)} />
    </div>
  )
}

export function SampleBrowser({ onLoopFound }: { onLoopFound?: () => void } = {}): React.JSX.Element {
  const lib = useLibrary()
  const [loopBusy, setLoopBusy] = useState(false)
  const [loopMsg, setLoopMsg] = useState<Record<string, string>>({})
  const [analysed, setAnalysed] = useState<Record<string, EffectiveMusic | null>>({})
  const [words, setWords] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [favorites, setFavorites] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [draftTags, setDraftTags] = useState('')
  const [notice, setNotice] = useState('')

  if (!lib) {
    return (
      <details className="sample-browser" data-testid="sample-browser">
        <summary>Sample library</summary>
        <p className="muted">The Library is locked or not open. Its samples show here when it is open.</p>
      </details>
    )
  }

  const samples = lib.assets.filter((a) => a.kind === 'audio')
  const allTags = [...new Set(samples.flatMap((a) => a.tags))].sort((x, y) => x.localeCompare(y))
  const query: LibraryQuery = { ...DEFAULT_QUERY, kinds: ['audio'], words, favorites, tag, sort: 'title', desc: false }
  const list = queryAssets({ assets: samples, folders: lib.folders, collections: lib.collections, recent: lib.recent }, query)
  const groups = groupAssets(list, 'tag', lib.folders)

  /** Runs only on this button, one item at a time; the result is kept by the main process and shown as text. */
  const findLoop = async (id: string): Promise<void> => {
    setLoopBusy(true)
    try {
      const r = await window.api.library.loopFind(id)
      const text = !r.ok ? r.error : r.loop ? `Loop found: ${(r.loop.startSample / r.sampleRate).toFixed(2)}–${(r.loop.endSample / r.sampleRate).toFixed(2)} s` : 'No loop found in this sample.'
      setLoopMsg((m) => ({ ...m, [id]: text }))
      if (r.ok && r.loop) onLoopFound?.()
    } catch {
      setLoopMsg((m) => ({ ...m, [id]: 'The loop could not be analysed.' }))
    } finally { setLoopBusy(false) }
  }
  const run = async (op: LibraryOp): Promise<void> => {
    const r = await window.api.library.op(op)
    setNotice(r.error ?? '')
  }

  return (
    <details className="sample-browser" data-testid="sample-browser" open>
      <summary>Sample library ({samples.length} {samples.length === 1 ? 'sample' : 'samples'})</summary>
      <div className="arr-toolbar">
        <SearchField label="Search samples" placeholder="Search" value={words} testId="sample-search" onChange={setWords} />
        <Select label="Tag" value={tag ?? ''} testId="sample-tag-filter" onChange={(v) => setTag(v || null)}
          options={[{ value: '', label: 'All tags' }, ...allTags.map((t) => ({ value: t, label: t }))]} />
        <Checkbox label="Favourites only" checked={favorites} testId="sample-favorites-filter" onChange={setFavorites} />
      </div>
      <PackIndexPanel />
      {notice && <div role="status" className="muted" data-testid="sample-notice">{notice}</div>}
      {samples.length === 0 && <p className="muted">No audio samples in the Library yet. Import audio into the Library to use it here.</p>}
      {samples.length > 0 && list.length === 0 && <p className="muted">No samples match these filters.</p>}
      {groups.map((g) => (
        <section key={g.label} className="sample-browser-group" aria-label={`Category ${g.label}`}>
          <h4 className="small">{g.label} <span className="muted">({g.items.length})</span></h4>
          <ul>
            {g.items.map((a) => (
              <li key={a.id} data-testid={`sample-row-${a.id}`} aria-current={picked === a.id ? 'true' : undefined} draggable
                title="Drag onto a sampler to add this sample"
                onDragStart={(e) => startDrag(e.dataTransfer, 'assets', [a.id])} onDragEnd={endDrag}>
                <Button onClick={() => { setPicked(a.id); setDraftTags('') }} aria-pressed={picked === a.id}>{assetTitle(a)}</Button>
                {isProtectedPath(a.src) && <span className="muted small" data-testid={`sample-lock-${a.id}`}> Locked (protected)</span>}
                <span className="muted small"> {a.duration != null ? `${a.duration.toFixed(1)} s` : 'Length not known'}</span>
                {/* Only a result the analysis panel reported reaches this row (picked and analysed or stored); else "not analysed", never a guess. */}
                <span className="muted small" data-testid={`sample-bpm-${a.id}`}> {bpmLabel(analysed[a.id]?.bpm ?? tempoFromAnalysis(undefined))}</span>
                <span className="muted small" data-testid={`sample-key-${a.id}`}> {analysed[a.id] ? `Key: ${analysed[a.id]!.key ? keyName(analysed[a.id]!.key!) : 'none'}` : KEY_NOT_ANALYSED}</span>
                <Button aria-pressed={a.favorite} data-testid={`sample-favorite-${a.id}`} aria-label={`${a.favorite ? 'Remove' : 'Add'} favourite ${assetTitle(a)}`}
                  onClick={() => void run({ op: 'setFavorite', ids: [a.id], favorite: !a.favorite })}>{a.favorite ? '★' : '☆'}</Button>
                {picked === a.id && <Audition id={a.id} src={a.src} />}
                {picked === a.id && (
                  <div className="arr-toolbar" data-testid={`sample-loop-${a.id}`}>
                    <Button disabled={loopBusy} data-testid={`sample-loop-find-${a.id}`} onClick={() => void findLoop(a.id)}>Find loop</Button>
                    {loopBusy && <span role="status" className="muted">Analysing...</span>}
                    {loopMsg[a.id] && <span role="status" className="muted" data-testid={`sample-loop-msg-${a.id}`}>{loopMsg[a.id]}</span>}
                  </div>
                )}
                {picked === a.id && <MusicAnalysisPanel id={a.id} onResult={(m) => setAnalysed((x) => ({ ...x, [a.id]: m }))} />}
                {picked === a.id && (
                  <div className="arr-toolbar" data-testid={`sample-tags-${a.id}`}>
                    {a.tags.map((t) => (
                      <Button key={t} aria-label={`Remove tag ${t} from ${assetTitle(a)}`} onClick={() => void run({ op: 'removeTags', ids: [a.id], tags: [t] })}>{t} ×</Button>
                    ))}
                    <TextField label="Tags to add" value={draftTags} placeholder="Add tags, comma separated" data-testid="sample-tag-input" onChange={setDraftTags} />
                    <Button disabled={!draftTags.trim()} onClick={() => { void run({ op: 'addTags', ids: [a.id], tags: draftTags.split(',') }); setDraftTags('') }}>Add tags</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  )
}
