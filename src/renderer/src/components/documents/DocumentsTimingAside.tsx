/**
 * Documents timing chrome (DOC-timing-outline): outline pane, timecode-link jump/insert,
 * line-level lyric cues, speaking-time estimate. Pure helpers live in shared/documents/timing.ts.
 * Does not fork the Music Video LyricsPanel — document body stays the LRC source of truth.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_WORDS_PER_MINUTE,
  buildOutline,
  buildTimecodeLink,
  estimateSpeakingTime,
  extractTimecodeLinks,
  formatTimecode,
  linkAtOffset,
  parseLyricCues,
  parseTimecode,
  patchLyricCueInText,
  timecodeLinkStatus,
  type OutlineEntry,
  type TimecodeLink,
  type TimecodeStatus
} from '../../../../shared/documents/timing'
import { Button, TextField } from '../../ui'
import { activePreview } from '../../preview/active'

export const DOCUMENTS_TIMING_EVENT = 'mm-documents-timing'

export type DocumentsTimingAction = 'toggleOutline' | 'toggleLyrics' | 'jumpTimecode' | 'insertTimecode'

export function dispatchDocumentsTiming(action: DocumentsTimingAction): void {
  window.dispatchEvent(new CustomEvent(DOCUMENTS_TIMING_EVENT, { detail: action }))
}

function statusLabel(s: TimecodeStatus): string {
  switch (s) {
    case 'ok':
      return 'OK'
    case 'out-of-range':
      return 'Out of range'
    case 'missing-version':
      return 'Missing version'
    case 'blocked':
      return 'Blocked'
    default:
      return 'Invalid'
  }
}

function focusEditorAt(offset: number): void {
  const ta = document.querySelector('[data-testid="documents-editor"]') as HTMLTextAreaElement | null
  if (!ta) return
  ta.focus()
  const o = Math.max(0, Math.min(offset, ta.value.length))
  ta.setSelectionRange(o, o)
  const before = ta.value.slice(0, o)
  const line = before.split('\n').length
  const lineHeight = Number.parseFloat(getComputedStyle(ta).lineHeight) || 18
  ta.scrollTop = Math.max(0, (line - 3) * lineHeight)
}

export interface DocumentsTimingAsideProps {
  text: string
  format: 'txt' | 'markdown' | 'script'
  editable: boolean
  caret: number
  onText: (next: string) => void
  onStatus: (msg: string) => void
  showOutline: boolean
  showLyrics: boolean
  onShowOutline: (v: boolean) => void
  onShowLyrics: (v: boolean) => void
}

export function DocumentsTimingAside({
  text,
  format,
  editable,
  caret,
  onText,
  onStatus,
  showOutline,
  showLyrics,
  onShowOutline,
  onShowLyrics
}: DocumentsTimingAsideProps): React.JSX.Element {
  const [wpm, setWpm] = useState(DEFAULT_WORDS_PER_MINUTE)
  const outline = useMemo(() => buildOutline(text, format), [text, format])
  const links = useMemo(() => extractTimecodeLinks(text), [text])
  const cues = useMemo(() => parseLyricCues(text), [text])
  const speaking = useMemo(() => estimateSpeakingTime(text, wpm), [text, wpm])
  const targetDurationMs = useMemo(() => {
    const eng = activePreview()
    if (!eng) return undefined
    const sec = eng.getState().duration
    return sec > 0 ? Math.round(sec * 1000) : undefined
  }, [text, links.length])

  const live = useRef({ text, caret, editable, showOutline, showLyrics, links, targetDurationMs, onText, onStatus, onShowOutline, onShowLyrics })
  live.current = { text, caret, editable, showOutline, showLyrics, links, targetDurationMs, onText, onStatus, onShowOutline, onShowLyrics }

  const jumpLink = (link: TimecodeLink): void => {
    const status = timecodeLinkStatus(link, { durationMs: live.current.targetDurationMs })
    if (status !== 'ok') {
      live.current.onStatus(`Cannot jump: ${statusLabel(status).toLowerCase()}.`)
      return
    }
    const eng = activePreview()
    if (eng) eng.seek(link.ms / 1000)
    ;(window as unknown as { __mmDocumentsLastJumpMs?: number }).__mmDocumentsLastJumpMs = link.ms
    live.current.onStatus(`Jumped to ${formatTimecode(link.ms)}.`)
  }

  const jumpAtCaret = (): void => {
    const link = linkAtOffset(live.current.links, live.current.caret)
    if (!link) {
      live.current.onStatus('No timecode link at the caret.')
      return
    }
    jumpLink(link)
  }

  const insertAtPlayhead = (): void => {
    if (!live.current.editable) return
    const eng = activePreview()
    const ms = Math.round((eng?.now() ?? 0) * 1000)
    const token = buildTimecodeLink(ms)
    const ta = document.querySelector('[data-testid="documents-editor"]') as HTMLTextAreaElement | null
    const start = ta ? ta.selectionStart : live.current.caret
    const end = ta ? ta.selectionEnd : live.current.caret
    const next = live.current.text.slice(0, start) + token + live.current.text.slice(end)
    live.current.onText(next)
    requestAnimationFrame(() => focusEditorAt(start + token.length))
    live.current.onStatus(`Inserted timecode link at ${formatTimecode(ms)}.`)
  }

  useEffect(() => {
    const onCmd = (e: Event): void => {
      const action = (e as CustomEvent<DocumentsTimingAction>).detail
      if (action === 'toggleOutline') live.current.onShowOutline(!live.current.showOutline)
      else if (action === 'toggleLyrics') live.current.onShowLyrics(!live.current.showLyrics)
      else if (action === 'jumpTimecode') jumpAtCaret()
      else if (action === 'insertTimecode') insertAtPlayhead()
    }
    window.addEventListener(DOCUMENTS_TIMING_EVENT, onCmd)
    return () => window.removeEventListener(DOCUMENTS_TIMING_EVENT, onCmd)
  }, [])

  const goOutline = (entry: OutlineEntry): void => {
    focusEditorAt(entry.index)
    onStatus(`Outline: ${entry.title}`)
  }

  return (
    <aside className="documents-timing" data-testid="documents-timing" style={{ display: 'grid', gap: 8, marginTop: 8 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Button
          kind={showOutline ? 'primary' : 'secondary'}
          data-testid="documents-outline-toggle"
          selected={showOutline}
          onClick={() => onShowOutline(!showOutline)}
          title="Show or hide the heading outline"
        >
          Outline
        </Button>
        <Button
          kind={showLyrics ? 'primary' : 'secondary'}
          data-testid="documents-lyrics-toggle"
          selected={showLyrics}
          onClick={() => onShowLyrics(!showLyrics)}
          title="Show or hide line lyric cues (LRC)"
        >
          Lyric cues
        </Button>
        <Button data-testid="documents-insert-timecode" disabled={!editable} onClick={insertAtPlayhead} title="Insert a [[tc:…]] link at the playhead">
          Insert timecode
        </Button>
        <Button data-testid="documents-jump-timecode" onClick={jumpAtCaret} title="Jump the playhead to the timecode link at the caret">
          Jump at caret
        </Button>
        <span className="muted small" data-testid="documents-speaking-time" title="Word-count estimate only — not AI or voice analysis">
          Speaking time (estimate): ~{speaking.seconds}s · {speaking.words} words @ {speaking.wordsPerMinute} wpm
        </span>
        <TextField
          label="WPM"
          value={String(wpm)}
          data-testid="documents-speaking-wpm"
          onChange={(v) => {
            const n = Number(v)
            if (Number.isFinite(n)) setWpm(Math.max(40, Math.min(400, Math.round(n))))
          }}
          style={{ width: 72 }}
        />
      </div>

      {showOutline && (
        <nav aria-label="Document outline" data-testid="documents-outline" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8, maxHeight: 180, overflow: 'auto' }}>
          {outline.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              No headings yet.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {outline.map((e) => (
                <li key={`${e.line}-${e.title}`} style={{ marginBottom: 4, paddingLeft: (e.level - 1) * 12 }}>
                  <Button kind="ghost" data-testid={`documents-outline-${e.line}`} onClick={() => goOutline(e)} style={{ textAlign: 'left', width: '100%' }}>
                    {e.title}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}

      {links.length > 0 && (
        <div data-testid="documents-timecode-links" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Timecode links
          </p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {links.map((link, i) => {
                  const status = timecodeLinkStatus(link, { durationMs: targetDurationMs })
              return (
                <li key={`${link.index}-${i}`} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="small">
                    {link.label} · {formatTimecode(link.ms)} · {link.mode}
                    {link.pinnedVersion !== undefined ? `=${link.pinnedVersion}` : ''}
                  </span>
                  <span className="muted small" data-testid={`documents-timecode-status-${i}`}>
                    {statusLabel(status)}
                  </span>
                  <Button
                    kind="secondary"
                    data-testid={`documents-timecode-jump-${i}`}
                    disabled={status !== 'ok'}
                    onClick={() => jumpLink(link)}
                  >
                    Jump
                  </Button>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {showLyrics && (
        <div data-testid="documents-lyrics-cues" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Lyric cues (line timing — syllable timing is not available here)
          </p>
          {cues.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              Add lines like [00:12.00] lyric text
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {cues.map((c, i) => (
                <li key={`${c.startMs}-${i}`} className="row" style={{ gap: 8, marginBottom: 6, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <TextField
                    label="Time"
                    value={formatTimecode(c.startMs)}
                    disabled={!editable}
                    data-testid={`documents-lyric-time-${i}`}
                    onChange={(v) => {
                      const ms = parseTimecode(v)
                      if (ms === null) return
                      onText(patchLyricCueInText(text, i, { startMs: ms }))
                    }}
                    style={{ width: 110 }}
                  />
                  <TextField
                    label="Line"
                    value={c.text}
                    disabled={!editable}
                    data-testid={`documents-lyric-text-${i}`}
                    onChange={(v) => onText(patchLyricCueInText(text, i, { text: v }))}
                    style={{ flex: 1, minWidth: 160 }}
                  />
                  <Button
                    data-testid={`documents-lyric-jump-${i}`}
                    onClick={() => {
                      const eng = activePreview()
                      eng?.seek(c.startMs / 1000)
                      ;(window as unknown as { __mmDocumentsLastJumpMs?: number }).__mmDocumentsLastJumpMs = c.startMs
                      onStatus(`Jumped to lyric at ${formatTimecode(c.startMs)}.`)
                    }}
                  >
                    Jump
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
