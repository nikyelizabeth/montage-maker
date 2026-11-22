import { useDeferredValue, useMemo, useState } from 'react'
import type { TextBlock, TextFit, TextScript } from '../../../shared/montage/model'
import { DEFAULT_STYLE, isScheduled, parseSubtitles, scriptCues, scriptReport, splitScript, type SplitMode } from '../../../shared/montage/text'
import { formatTime } from '../../../shared/timeline'
import type { Project } from '../../../shared/types'
import { addScript, replaceBlocks } from '../store/texts'
import { Button, Dialog } from '../ui'

export type ScriptDialogMode = { kind: 'new' } | { kind: 'srt' } | { kind: 'replace'; id: string }

const MODES: { id: SplitMode; label: string }[] = [
  { id: 'lines', label: 'Each line' },
  { id: 'paragraphs', label: 'Each paragraph (blank line between)' },
  { id: 'sentences', label: 'Each sentence' },
  { id: 'words', label: 'Every few words' },
  { id: 'length', label: 'At most so many characters (whole words)' }
]

const PREVIEW = 100

/** Paste or open a script and see how it splits into blocks before adding it; or read a subtitle file. */
export function ScriptDialog({ mode, project: p, onClose }: { mode: ScriptDialogMode; project: Project; onClose: () => void }): React.JSX.Element {
  const replacing = mode.kind === 'replace' ? (p.arrangement.texts ?? []).find((t) => t.id === mode.id) : undefined
  const [source, setSource] = useState(() => replacing?.source ?? replacing?.blocks.map((b) => b.text).join('\n\n') ?? '')
  const [srt, setSrt] = useState(mode.kind === 'srt')
  const [split, setSplit] = useState<SplitMode>(replacing ? 'paragraphs' : 'lines')
  const [n, setN] = useState(8)
  const [maxChars, setMaxChars] = useState(80)
  const canFit = !replacing || (replacing.scene === undefined && !isScheduled(replacing))
  const [fitMode, setFitMode] = useState<'off' | TextFit['mode']>(replacing?.fit?.mode ?? 'off')
  const [name, setName] = useState(replacing?.name ?? (mode.kind === 'srt' ? 'Subtitles' : 'Script'))
  const [error, setError] = useState('')
  const perBlock = replacing?.perBlock ?? 3

  // A long paste is split (and timed below) at low priority, so typing in it never waits (spec §23).
  const deferred = useDeferredValue(source)
  const result = useMemo((): { blocks: Omit<TextBlock, 'id'>[]; skipped: number } => {
    if (srt) return parseSubtitles(deferred)
    return { blocks: splitScript(deferred, split, split === 'length' ? maxChars : n).map((text) => ({ text })), skipped: 0 }
  }, [deferred, srt, split, n, maxChars])

  const fit: TextFit | undefined = !srt && canFit && fitMode !== 'off' ? { ...(replacing?.fit ?? {}), mode: fitMode } : undefined
  /** The script as it would be, timed on this montage: shown before anything is applied. */
  const planned = useMemo(() => {
    const blocks = result.blocks.map((b, i) => ({ ...b, id: `b${i + 1}` }))
    const base: TextScript = replacing ?? { id: 'new', name, kind: 'script', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks, perBlock: 3, gap: 0.2, style: DEFAULT_STYLE }
    const s: TextScript = { ...base, blocks, fit }
    if (!fit) delete s.fit
    const first = new Map<number, number>()
    for (const c of scriptCues(s, p.arrangement, p.render.fps)) if (!first.has(c.block)) first.set(c.block, c.f0 / p.render.fps)
    return { first, report: scriptReport(s, p.arrangement, p.render.fps) }
  }, [result, fitMode, srt, p.arrangement, p.render.fps])

  const open = async (kind: 'txt' | 'srt'): Promise<void> => {
    const r = await window.api.text.openScript(kind)
    if (!r) return
    if ('error' in r) return setError(r.error)
    const bad = kind === 'srt' ? parseSubtitles(r.text).error : undefined
    setError(bad ?? '')
    if (bad) return
    setSource(r.text)
    setSrt(kind === 'srt')
    if (mode.kind !== 'replace') setName(r.name.replace(/\.[^.]+$/, ''))
  }

  const total = srt
    ? result.blocks.reduce((m, b) => Math.max(m, (b.at ?? 0) + (b.duration ?? 0)), 0)
    : result.blocks.length * perBlock + Math.max(0, result.blocks.length - 1) * (replacing?.gap ?? 0.2)
  const apply = (): void => {
    // The split shown must be the one of the text as it is now.
    if (!result.blocks.length || deferred !== source) return
    const extra: Partial<TextScript> = srt ? { source: undefined, fit: undefined } : { source, ...(canFit ? { fit } : {}) }
    if (replacing) replaceBlocks(replacing.id, result.blocks, extra)
    else addScript(name.trim() || 'Script', result.blocks, srt ? {} : { source, ...(fit ? { fit } : {}) })
    onClose()
  }

  return (
    <Dialog
      title={replacing ? `Replace the text of “${replacing.name}”` : srt ? 'Import subtitles' : 'Add a script'}
      onClose={onClose}
      width={900}
      actions={
        <>
          <Button title="Close without adding or changing any text" onClick={onClose}>
            Cancel
          </Button>
          <Button
            kind="primary"
            disabled={!result.blocks.length || deferred !== source}
            title={result.blocks.length ? `Use the ${result.blocks.length.toLocaleString()} blocks shown on the right` : 'Paste or open some text first'}
            onClick={apply}
          >
            {replacing ? 'Replace text' : srt ? 'Import subtitles' : 'Add script'}
          </Button>
        </>
      }
    >
      <div className="script-dialog">
        <div className="row wrap">
          <button title="Load a plain text file into the box below, replacing what is there" onClick={() => void open('txt')}>
            Open a text file…
          </button>
          <button title="Load a subtitle file into the box below; each subtitle keeps its own times" onClick={() => void open('srt')}>
            Open subtitles (.srt, .vtt)…
          </button>
          {!replacing && (
            <label className="field">
              <span>Name</span>
              <input type="text" value={name} title="Name shown in the list of texts (not drawn on the video)" onChange={(e) => setName(e.target.value)} />
            </label>
          )}
        </div>
        {error && <p className="warn-text small">{error}</p>}
        <div className="script-cols">
          <div>
            <textarea
              className="script-source"
              aria-label="Script text"
              placeholder={srt ? 'Paste SRT subtitles here, or open a file.' : 'Paste the text here, or open a file.'}
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <label className="check" title="Read the text as SRT subtitles, keeping each one's start and end times instead of splitting it">
              <input type="checkbox" checked={srt} onChange={(e) => setSrt(e.target.checked)} /> This is a subtitle file (SRT): keep its times
            </label>
            {!srt && (
              <fieldset className="split-modes">
                <legend>Split into blocks</legend>
                {MODES.map((m) => (
                  <label key={m.id} className="check">
                    <input type="radio" name="split" checked={split === m.id} onChange={() => setSplit(m.id)} /> {m.label}
                    {m.id === 'words' && split === 'words' && (
                      <input type="number" aria-label="Words per block" title="Words in each block, 1–60" min={1} max={60} value={n} onChange={(e) => setN(Math.max(1, Number(e.target.value) || 1))} />
                    )}
                    {m.id === 'length' && split === 'length' && (
                      <input
                        type="number"
                        aria-label="Characters per block"
                        title="Most characters in a block, 10–1000; words are never cut and paragraphs always start a new block"
                        min={10}
                        max={1000}
                        value={maxChars}
                        onChange={(e) => setMaxChars(Math.min(1000, Math.max(10, Number(e.target.value) || 80)))}
                      />
                    )}
                  </label>
                ))}
              </fieldset>
            )}
            {!srt && canFit && (
              <label className="field">
                <span>Timing</span>
                <select value={fitMode} title="Show each block for its own time one after another, or fit all of them into the whole montage or across its scenes (refitted when the montage changes)" onChange={(e) => setFitMode(e.target.value as typeof fitMode)}>
                  <option value="off">One after another</option>
                  <option value="range">Fit into the whole montage</option>
                  <option value="scenes">Spread across the scenes</option>
                </select>
              </label>
            )}
          </div>
          <div className="script-preview" aria-live="polite">
            <p className="small">
              <b>{result.blocks.length.toLocaleString()}</b> block{result.blocks.length === 1 ? '' : 's'}
              {result.blocks.length > 0 && <> · about {formatTime(total)}</>}
              {result.skipped > 0 && <span className="warn-text"> · {result.skipped} unreadable entr{result.skipped === 1 ? 'y' : 'ies'} skipped</span>}
            </p>
            {planned.report.hidden.length > 0 && <p className="warn-text small">{planned.report.hidden.length.toLocaleString()} block{planned.report.hidden.length === 1 ? '' : 's'} wouldn’t show before the montage ends (they are kept; fit them in or extend afterwards).</p>}
            {planned.report.short.length > 0 && <p className="warn-text small">{planned.report.short.length.toLocaleString()} block{planned.report.short.length === 1 ? '' : 's'} would show too briefly to read.</p>}
            <ol>
              {result.blocks.slice(0, PREVIEW).map((b, i) => (
                <li key={i}>
                  {b.at !== undefined ? (
                    <span className="muted small">
                      {formatTime(b.at)}–{formatTime(b.at + (b.duration ?? 0))}{' '}
                    </span>
                  ) : (
                    planned.first.has(i) && <span className="muted small">{formatTime(planned.first.get(i)!)} </span>
                  )}
                  {b.text}
                </li>
              ))}
            </ol>
            {result.blocks.length > PREVIEW && <p className="muted small">…and {(result.blocks.length - PREVIEW).toLocaleString()} more.</p>}
            {!srt && result.blocks.length > 0 && <p className="hint">Each block shows for {perBlock} s unless you give it its own length; reading speed, gaps, repeats and loops are set on the script afterwards.</p>}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
