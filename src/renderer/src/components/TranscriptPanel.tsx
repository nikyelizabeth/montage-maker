import { useEffect, useMemo, useRef, useState } from 'react'
import { findCandidates, montageToSource, sourceToMontage, transcriptWords, wordAt, type CutCandidate } from '../../../shared/montage/textCut'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { Button, Checkbox, SearchField, Select } from '../ui'
import { registerCommands } from '../store/commands'
import { cutTranscriptRanges, loadTranscript, type LoadedTranscript as Loaded } from '../store/transcriptEdit'

/**
 * Keys the focused word list handles itself (and stops before the global shortcuts): Left/Right (+Shift to select) move,
 * Delete/Backspace cut a selection. Keys with Ctrl/Alt/Meta are left to the global shortcuts.
 */
export function transcriptKeyAction(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'altKey' | 'metaKey'>, hasSelection: boolean): 'prev' | 'next' | 'cut' | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null
  if (e.key === 'ArrowLeft') return 'prev'
  if (e.key === 'ArrowRight') return 'next'
  if ((e.key === 'Delete' || e.key === 'Backspace') && hasSelection) return 'cut'
  return null
}

/**
 * Text-based editing (NF-2): the speech transcript of one video in the project. Click a word to seek, select words
 * (Shift+click / Shift+arrows) and cut them; the cut ripples through the montage as one undo step. Filler words and
 * long pauses are listed for review: nothing is removed until the person ticks and applies it. Sources are never touched.
 * Word times are an even split of each transcript segment (the transcript has no word timing).
 */
export function TranscriptPanel({ project: p }: { project: Project }): React.JSX.Element | null {
  const candidatesMedia = useMemo(() => p.media.filter((m) => m.kind === 'video' && m.assetId), [p.media])
  const [mediaId, setMediaId] = useState<string>('')
  const [data, setData] = useState<Loaded | null>(null)
  const [sel, setSel] = useState<{ a: number; b: number } | null>(null)
  const [current, setCurrent] = useState(-1)
  const [query, setQuery] = useState('')
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [notice, setNotice] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const media = candidatesMedia.find((m) => m.id === mediaId) ?? null

  useEffect(() => {
    if (!mediaId && candidatesMedia.length) setMediaId(candidatesMedia[0].id)
  }, [candidatesMedia, mediaId])

  useEffect(() => {
    setData(null)
    setSel(null)
    setChecked(new Set())
    setNotice('')
    if (!media?.assetId) return
    let live = true
    void loadTranscript(media.assetId).then((r) => live && setData(r))
    return () => {
      live = false
    }
  }, [media?.assetId])

  const segments = useMemo(() => (data && 'segments' in data ? data.segments : []), [data])
  const words = useMemo(() => transcriptWords(segments), [segments])
  const candidates = useMemo(() => findCandidates(words, segments), [words, segments])
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? new Set(words.filter((w) => w.text.toLowerCase().includes(q)).map((w) => w.i)) : new Set<number>()
  }, [query, words])

  // Playhead -> word (about 4 times a second; the preview owns the clock).
  useEffect(() => {
    if (!mediaId || !words.length) return
    const id = setInterval(() => {
      const pv = activePreview()
      if (!pv) return
      const src = montageToSource(p.arrangement, mediaId, pv.now())
      setCurrent(src === null ? -1 : wordAt(words, src))
    }, 250)
    return () => clearInterval(id)
  }, [mediaId, words, p.arrangement])

  useEffect(() => {
    if (current >= 0) box.current?.querySelector(`[data-w="${current}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const seekWord = (i: number): void => {
    const w = words[i]
    if (!w) return
    const at = sourceToMontage(p.arrangement, mediaId, w.start + 1e-3)
    if (at === null) setNotice('That word is not on the timeline (it was cut or never added).')
    else {
      setNotice('')
      activePreview()?.seek(at)
    }
  }

  const pick = (i: number, extend: boolean): void => {
    setSel((s) => (extend && s ? { a: s.a, b: i } : { a: i, b: i }))
    seekWord(i)
  }

  const range = sel ? { lo: Math.min(sel.a, sel.b), hi: Math.max(sel.a, sel.b) } : null
  const selectedCount = range ? range.hi - range.lo + 1 : 0

  const cutSelection = (): void => {
    if (!range || !media) return
    const r = cutTranscriptRanges(media.id, [{ start: words[range.lo].start, end: words[range.hi].end }], `Cut ${selectedCount} spoken ${selectedCount === 1 ? 'word' : 'words'}`)
    setNotice(r.reason ?? `Cut ${r.closed.toFixed(1)} s.`)
    if (!r.reason) setSel(null)
  }

  const applyChecked = (): void => {
    if (!media) return
    const chosen = candidates.filter((c) => checked.has(c.id))
    const r = cutTranscriptRanges(media.id, chosen.map((c) => ({ start: c.start, end: c.end })), `Cut ${chosen.length} filler words and pauses`)
    setNotice(r.reason ?? `Cut ${chosen.length} items, ${r.closed.toFixed(1)} s shorter.`)
    if (!r.reason) setChecked(new Set())
  }

  const toggle = (c: CutCandidate): void =>
    setChecked((s) => {
      const n = new Set(s)
      if (n.has(c.id)) n.delete(c.id)
      else n.add(c.id)
      return n
    })

  // Ctrl K / shortcut list entry for the same cut (M5). Local: the Delete key itself stays with the focused word list.
  const cutRef = useRef(cutSelection)
  cutRef.current = cutSelection
  useEffect(() => registerCommands({ 'text.cutTranscriptSelection': { run: () => cutRef.current() } }), [])

  const onKey = (e: React.KeyboardEvent): void => {
    if (!words.length) return
    const action = transcriptKeyAction(e, !!range)
    if (!action) return
    // The word list owns these keys: stop them before the window shortcut listener (e.g. music locate on Left/Right).
    e.preventDefault()
    e.stopPropagation()
    if (action === 'cut') {
      cutSelection()
      return
    }
    const at = range ? sel!.b : current
    const next = Math.max(0, Math.min(words.length - 1, (at < 0 ? 0 : at) + (action === 'next' ? 1 : -1)))
    pick(next, e.shiftKey)
    box.current?.querySelector<HTMLElement>(`[data-w="${next}"]`)?.focus()
  }

  // Roving tab stop (M1): the word list is one Tab stop; the selection end, else the current word, else the first word.
  const focusWord = sel ? sel.b : current >= 0 ? current : 0

  if (!candidatesMedia.length) return <p className="muted small">Add a video from the Library to edit it by its words.</p>

  const bySeg = new Map<number, typeof words>()
  for (const w of words) bySeg.set(w.seg, [...(bySeg.get(w.seg) ?? []), w])

  return (
    <div className="settings transcript-panel" data-testid="transcript-panel">
      <div className="row wrap">
        <Select label="Video" value={mediaId} onChange={setMediaId} testId="transcript-media" options={candidatesMedia.map((m) => ({ value: m.id, label: m.title || m.name }))} />
        <SearchField label="Find a word" value={query} onChange={setQuery} testId="transcript-search" />
        <Button disabled={!range} onClick={cutSelection} data-testid="transcript-cut" title="Remove the selected words from the timeline and close the gap (Delete). One undo step; the video file is not changed.">
          Cut selection{range ? ` (${selectedCount})` : ''}
        </Button>
      </div>
      {data && 'error' in data && (
        <p className="warn-text small" data-testid="transcript-error">
          {data.error}
        </p>
      )}
      {!data && <p className="muted small">Loading transcript…</p>}
      {words.length > 0 && (
        <div ref={box} className="transcript-words" role="group" aria-label="Transcript (arrows move, Shift+arrows select, Delete cuts)" onKeyDown={onKey} data-testid="transcript-words">
          {[...bySeg.entries()].map(([seg, ws]) => (
            <p key={seg} className="transcript-seg">
              {ws.map((w) => {
                const inSel = !!range && w.i >= range.lo && w.i <= range.hi
                return (
                  <Button
                    key={w.i}
                    kind="ghost"
                    data-w={w.i}
                    tabIndex={w.i === focusWord ? 0 : -1}
                    className={`transcript-word${inSel ? ' selected' : ''}${w.i === current ? ' current' : ''}${hits.has(w.i) ? ' hit' : ''}`}
                    selected={inSel}
                    onClick={(e) => pick(w.i, e.shiftKey)}
                  >
                    {w.text}
                  </Button>
                )
              })}
            </p>
          ))}
        </div>
      )}
      {candidates.length > 0 && (
        <div data-testid="transcript-fillers">
          <p className="small">
            <strong>Fillers and pauses</strong> ({candidates.length}). Tick the ones to remove; nothing is cut until you apply.
          </p>
          <ul className="transcript-fillers-list">
            {candidates.map((c) => (
              <li key={c.id} className="row">
                <Checkbox label={`${c.kind === 'filler' ? `“${c.label}”` : c.label} at ${c.start.toFixed(1)} s`} checked={checked.has(c.id)} onChange={() => toggle(c)} />
                <Button onClick={() => { const w = wordAt(words, c.start + 1e-3); if (w >= 0) seekWord(w) }}>Go to</Button>
              </li>
            ))}
          </ul>
          <div className="row wrap">
            <Button onClick={() => setChecked(new Set(candidates.map((c) => c.id)))}>Tick all</Button>
            <Button onClick={() => setChecked(new Set())} disabled={!checked.size}>
              Reject all
            </Button>
            <Button onClick={applyChecked} disabled={!checked.size} data-testid="transcript-apply">
              Cut ticked ({checked.size})
            </Button>
          </div>
        </div>
      )}
      {notice && (
        <p className="muted small" role="status" data-testid="transcript-notice">
          {notice}
        </p>
      )}
      {words.length > 0 && <p className="muted small">Word times are estimated within each sentence.</p>}
    </div>
  )
}
