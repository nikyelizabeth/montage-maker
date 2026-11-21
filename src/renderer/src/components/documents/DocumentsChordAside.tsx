/**
 * Documents chord/section pane (DOC-chord / MU-1 thin bridge).
 * Lists [[sec:]] / [[chord:]] tokens, syncs SA4 link + arrangement markers via project edit path.
 * Never calls the audio service or blocks the real-time thread.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  arrangementKey,
  buildChordLink,
  buildSectionLink,
  chordLinkStatus,
  extractChordLinks,
  extractSectionLinks,
  CHORD_LINK_PREFIX,
  resolveChordLabel,
  sectionLinkStatus,
  type ChordLink,
  type SectionLink
} from '../../../../shared/documents/chords'
import { formatTimecode } from '../../../../shared/documents/timing'
import type { ProjectDocumentsBlock } from '../../../../shared/documents/projectDocuments'
import { readMusic } from '../../../../shared/music/model'
import { activePreview } from '../../preview/active'
import { Button, TextField } from '../../ui'
import {
  insertDocumentChordLink,
  insertDocumentSectionLink,
  syncDocumentChordLinks,
  syncDocumentMarkersFromChords
} from '../../store/documentsEdits'
import { useProjectState } from '../../store/project'

export type DocumentsChordAction =
  | 'toggleChordTrack'
  | 'insertSection'
  | 'insertChord'
  | 'syncMarkers'

export function dispatchDocumentsChord(action: DocumentsChordAction): void {
  window.dispatchEvent(new CustomEvent('mm-documents-chord', { detail: action }))
}

function playheadMs(): number {
  const eng = activePreview()
  return Math.round((eng?.now() ?? 0) * 1000)
}

export interface DocumentsChordAsideProps {
  block: ProjectDocumentsBlock
  documentId: string
  text: string
  editable: boolean
  caret: number
  onStatus: (msg: string) => void
  showChordTrack: boolean
  onShowChordTrack: (v: boolean) => void
}

export function DocumentsChordAside({
  block,
  documentId,
  text,
  editable,
  caret,
  onStatus,
  showChordTrack,
  onShowChordTrack
}: DocumentsChordAsideProps): React.JSX.Element {
  const { project } = useProjectState()
  const [sectionName, setSectionName] = useState('Verse')
  const [chordLabel, setChordLabel] = useState('I')
  const sections = useMemo(() => extractSectionLinks(text), [text])
  const chords = useMemo(() => extractChordLinks(text), [text])
  const musicRead = useMemo(() => readMusic(project.music), [project.music])
  const key = musicRead.status === 'ok' ? arrangementKey(musicRead.section) : arrangementKey(null)

  const live = useRef({
    documentId,
    editable,
    caret,
    onStatus,
    showChordTrack,
    onShowChordTrack,
    sectionName,
    chordLabel
  })
  live.current = {
    documentId,
    editable,
    caret,
    onStatus,
    showChordTrack,
    onShowChordTrack,
    sectionName,
    chordLabel
  }

  const insertSection = (): void => {
    const c = live.current
    if (!c.editable) return
    const ms = playheadMs()
    const r = insertDocumentSectionLink(c.documentId, ms, c.sectionName, c.caret)
    c.onStatus(
      'refused' in r
        ? `Could not insert section (${r.refused}).`
        : `Inserted section “${c.sectionName}” at ${formatTimecode(ms)}.`
    )
  }

  const insertChord = (): void => {
    const c = live.current
    if (!c.editable) return
    const resolved = resolveChordLabel(c.chordLabel, key)
    if ('refused' in resolved) {
      c.onStatus(`Unknown chord “${c.chordLabel}” for this key (use I–VII or a pad name).`)
      return
    }
    const ms = playheadMs()
    const r = insertDocumentChordLink(c.documentId, ms, c.chordLabel, c.caret)
    c.onStatus(
      'refused' in r
        ? `Could not insert chord (${r.refused}).`
        : `Inserted chord ${resolved.pad.name} at ${formatTimecode(ms)}.`
    )
  }

  const syncAll = (): void => {
    const c = live.current
    if (!c.editable) return
    const link = syncDocumentChordLinks(c.documentId)
    if ('refused' in link && link.refused !== 'missing-arrangement') {
      c.onStatus(`Could not sync arrangement link (${link.refused}).`)
      return
    }
    const markers = syncDocumentMarkersFromChords(c.documentId)
    if ('refused' in markers) {
      if (markers.refused === 'no-music') {
        c.onStatus(
          'refused' in link && link.refused === 'missing-arrangement'
            ? 'No Music arrangement in this project yet.'
            : 'Arrangement link updated; add Music to sync markers.'
        )
        return
      }
      if (markers.refused === 'no-changes') {
        c.onStatus(
          'refused' in link && link.refused === 'missing-arrangement'
            ? 'Markers already match; no music-arrangement document to link yet.'
            : 'Arrangement link updated; markers already match.'
        )
        return
      }
      c.onStatus(`Could not sync markers (${markers.refused}).`)
      return
    }
    c.onStatus(
      'refused' in link && link.refused === 'missing-arrangement'
        ? 'Synced markers; create a music-arrangement document later for the SA4 link.'
        : 'Synced document sections/chords to arrangement markers.'
    )
  }

  useEffect(() => {
    const onEvt = (e: Event): void => {
      const action = (e as CustomEvent<DocumentsChordAction>).detail
      const c = live.current
      if (action === 'toggleChordTrack') c.onShowChordTrack(!c.showChordTrack)
      else if (action === 'insertSection') insertSection()
      else if (action === 'insertChord') insertChord()
      else if (action === 'syncMarkers') syncAll()
    }
    window.addEventListener('mm-documents-chord', onEvt)
    return () => window.removeEventListener('mm-documents-chord', onEvt)
  }, [])

  const linked = useMemo(() => {
    const doc = block.set.documents.find((d) => d.id === documentId)
    return doc?.links.find((l) => l.id.startsWith(CHORD_LINK_PREFIX))?.to
  }, [block, documentId])

  const renderSection = (link: SectionLink, i: number): React.JSX.Element => {
    const status = sectionLinkStatus(link, {})
    return (
      <li key={`s-${link.index}-${i}`} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="small">
          {link.name} · {formatTimecode(link.ms)} · {link.mode}
        </span>
        <span className="muted small" data-testid={`documents-section-status-${i}`}>
          {status}
        </span>
        <code className="muted small">{buildSectionLink(link.ms, link.name, link.mode, link.pinnedVersion)}</code>
      </li>
    )
  }

  const renderChord = (link: ChordLink, i: number): React.JSX.Element => {
    const status = chordLinkStatus(link, {})
    const resolved = resolveChordLabel(link.label, key)
    const padName = 'refused' in resolved ? link.label : resolved.pad.name
    return (
      <li key={`c-${link.index}-${i}`} className="row" style={{ gap: 8, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="small">
          {padName} ({link.label}) · {formatTimecode(link.ms)} · {link.mode}
        </span>
        <span className="muted small" data-testid={`documents-chord-status-${i}`}>
          {status}
          {'refused' in resolved ? ` · ${resolved.refused}` : ''}
        </span>
        <code className="muted small">{buildChordLink(link.ms, link.label, link.mode, link.pinnedVersion)}</code>
      </li>
    )
  }

  return (
    <aside className="documents-chord" data-testid="documents-chord" style={{ display: 'grid', gap: 8, marginTop: 8 }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Button
          kind={showChordTrack ? 'primary' : 'secondary'}
          data-testid="documents-chord-toggle"
          selected={showChordTrack}
          onClick={() => onShowChordTrack(!showChordTrack)}
          title="Show or hide section and chord links"
        >
          Chord track
        </Button>
        <TextField
          label="Section"
          value={sectionName}
          data-testid="documents-section-name"
          onChange={setSectionName}
          style={{ width: 120 }}
        />
        <Button
          data-testid="documents-insert-section"
          disabled={!editable}
          onClick={insertSection}
          title="Insert a [[sec:…]] token at the playhead"
        >
          Insert section
        </Button>
        <TextField
          label="Chord"
          value={chordLabel}
          data-testid="documents-chord-label"
          onChange={setChordLabel}
          style={{ width: 80 }}
        />
        <Button
          data-testid="documents-insert-chord"
          disabled={!editable}
          onClick={insertChord}
          title="Insert a [[chord:…]] token at the playhead (diatonic pads / degrees)"
        >
          Insert chord
        </Button>
        <Button
          data-testid="documents-sync-chord-markers"
          disabled={!editable}
          onClick={syncAll}
          title="Link this document to the music arrangement and sync markers (edit path only)"
        >
          Sync to arrangement
        </Button>
        <span className="muted small" data-testid="documents-chord-link-status">
          {linked ? `Linked → ${linked}` : 'No arrangement link yet'}
        </span>
      </div>

      {showChordTrack && (
        <div data-testid="documents-chord-track" style={{ border: '1px solid var(--border)', borderRadius: 4, padding: 8 }}>
          <p className="muted small" style={{ margin: '0 0 6px' }}>
            Sections and chords (uses existing pads / scale lock — not a second engine)
          </p>
          {sections.length === 0 && chords.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              No [[sec:…]] or [[chord:…]] tokens yet.
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {sections.map(renderSection)}
              {chords.map(renderChord)}
            </ul>
          )}
        </div>
      )}
    </aside>
  )
}
