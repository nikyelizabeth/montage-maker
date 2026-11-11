import { useEffect, useMemo, useState } from 'react'
import { formatAccelerator, parseAccelerator, type AccPlatform } from '../../../shared/accelerator'
import { shortcutGroups, type CommandDef } from '../../../shared/commands'
import { platformOf } from '../store/menuItems'
import {
  KEYMAP_PRESETS,
  applyOverlay,
  effectiveCommands,
  exportKeymap,
  findConflicts,
  getKeymapState,
  importKeymap,
  setBinding,
  setKeymapState,
  stateFromPreset,
  subscribeKeymap,
  type KeymapState
} from '../store/keymap'
import { Button, Dialog, Popover, SearchField, Select, TextArea, TextField } from '../ui'

function eventToAcceleratorText(e: React.KeyboardEvent, platform: AccPlatform): string | null {
  if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return null
  const parts: string[] = []
  const mod = platform === 'darwin' ? e.metaKey : e.ctrlKey
  if (mod) parts.push('Mod')
  if (platform === 'darwin' && e.ctrlKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (platform !== 'darwin' && e.metaKey) parts.push('Meta')
  const key =
    e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key === 'ArrowLeft' ? 'Left' : e.key === 'ArrowRight' ? 'Right' : e.key === 'ArrowUp' ? 'Up' : e.key === 'ArrowDown' ? 'Down' : e.key
  parts.push(key)
  const text = parts.join('+')
  return parseAccelerator(text) ? text : null
}

/** Help > Keyboard shortcuts: searchable editor with presets, conflict detection, import/export (UQ-3). */
export function ShortcutsDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const platform = platformOf()
  const [state, setState] = useState<KeymapState>(() => getKeymapState())
  const [query, setQuery] = useState('')
  const [captureId, setCaptureId] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [importText, setImportText] = useState<string | null>(null)

  useEffect(() => subscribeKeymap(() => setState(getKeymapState())), [])

  const commands = useMemo(() => effectiveCommands(state), [state])
  const conflicts = useMemo(() => findConflicts(commands), [commands])
  const conflictIds = useMemo(() => new Set(conflicts.flatMap((c) => c.commandIds)), [conflicts])
  const groups = useMemo(() => shortcutGroups(platform, commands), [platform, commands])
  const q = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!q) return groups
    return groups
      .map((g) => ({
        ...g,
        rows: g.rows.filter((r) => r.label.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.keys.some((k) => k.toLowerCase().includes(q)))
      }))
      .filter((g) => g.rows.length)
  }, [groups, q])

  const presetOptions = KEYMAP_PRESETS.map((p) => ({ value: p.id, label: p.name }))
  if (state.activePresetId === 'custom') presetOptions.push({ value: 'custom', label: 'Custom' })

  const applyState = (next: KeymapState): void => {
    setKeymapState(next)
    setState(next)
    setNote(null)
  }

  const onPreset = (id: string): void => {
    if (id === 'custom') return
    applyState(stateFromPreset(id))
  }

  const onResetCommand = (id: string): void => {
    applyState(setBinding(state, id, null))
  }

  const onCaptureKey = (id: string, e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      setCaptureId(null)
      return
    }
    e.preventDefault()
    e.stopPropagation()
    const text = eventToAcceleratorText(e, platform)
    if (!text) return
    const next = setBinding(state, id, { shortcut: text })
    const trial = applyOverlay(undefined, next.overlay)
    const hit = findConflicts(trial).filter((c) => c.commandIds.includes(id))
    if (hit.length) {
      setNote(`That key conflicts with ${hit[0].commandIds.filter((x) => x !== id).join(', ') || 'another command'}.`)
      setCaptureId(null)
      return
    }
    applyState(next)
    setCaptureId(null)
  }

  const onExport = async (): Promise<void> => {
    const text = exportKeymap(state)
    try {
      await navigator.clipboard.writeText(text)
      setNote('Shortcut map copied to the clipboard (JSON).')
    } catch {
      setImportText(text)
      setNote('Clipboard unavailable — JSON shown below; copy it manually.')
    }
  }

  const onImport = (): void => {
    const raw = importText ?? ''
    const res = importKeymap(raw)
    if (!res.ok) {
      setNote(res.error)
      return
    }
    applyState(res.state)
    setImportText(null)
    setNote('Shortcut map imported.')
  }

  const byId = useMemo(() => new Map(commands.map((c) => [c.id, c])), [commands])

  return (
    <Dialog
      title="Keyboard shortcuts"
      onClose={onClose}
      width={720}
      size="L"
      actions={
        <>
          <Button kind="ghost" data-testid="shortcuts-export" onClick={() => void onExport()}>
            Export
          </Button>
          <Button kind="ghost" data-testid="shortcuts-import-toggle" onClick={() => setImportText((t) => (t === null ? '' : null))}>
            Import
          </Button>
          <Button kind="primary" onClick={onClose} autoFocus={!captureId}>
            Close
          </Button>
        </>
      }
    >
      <div className="shortcuts-editor" data-testid="shortcuts-editor">
        <div className="shortcuts-editor-toolbar">
          <Select
            label="Preset"
            testId="shortcuts-preset"
            value={state.activePresetId === 'custom' ? 'custom' : state.activePresetId}
            options={presetOptions}
            onChange={onPreset}
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'end', minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <SearchField label="Search shortcuts" value={query} onChange={setQuery} placeholder="Search by name or key" testId="shortcuts-search" />
            </div>
            <Popover label="About keyboard shortcuts" trigger="?">
              <p className="muted small" data-testid="shortcuts-help-pop" style={{ margin: 8, maxWidth: 280 }}>
                A preset swaps the key layout. Your changes stay on this profile. Import is refused if keys conflict.
              </p>
            </Popover>
          </div>
        </div>
        {conflicts.length > 0 && (
          <div className="shortcuts-editor-conflicts" data-testid="shortcuts-conflicts" role="status">
            {conflicts.length} conflict{conflicts.length === 1 ? '' : 's'}:{' '}
            {conflicts
              .slice(0, 3)
              .map((c) => `${formatAccelerator(parseAccelerator(c.accelerator)!, platform)} (${c.commandIds.join(', ')})`)
              .join('; ')}
            {conflicts.length > 3 ? '…' : ''}
          </div>
        )}
        {note && (
          <div className="shortcuts-editor-note" data-testid="shortcuts-note" role="status">
            {note}
          </div>
        )}
        {importText !== null && (
          <div className="shortcuts-editor-import" data-testid="shortcuts-import">
            <TextArea
              label="Paste an exported shortcut JSON map"
              rows={6}
              value={importText}
              onChange={setImportText}
              spellCheck={false}
              data-testid="shortcuts-import-text"
            />
            <Button kind="primary" data-testid="shortcuts-import-apply" onClick={onImport}>
              Apply import
            </Button>
          </div>
        )}
        <div style={{ maxHeight: '50vh', overflow: 'auto' }} data-testid="shortcuts-list">
          {filtered.map((g, gi) => (
            <section key={g.category} style={{ marginTop: gi === 0 ? 0 : 14 }} data-testid={`shortcuts-group-${g.category}`}>
              <h3 style={{ margin: '0 0 6px' }}>{g.category}</h3>
              <table className="shortcuts-editor-table" style={{ width: '100%', tableLayout: 'fixed' }}>
                <tbody>
                  {g.rows.map((r) => {
                    const def = byId.get(r.id) as CommandDef | undefined
                    const capturing = captureId === r.id
                    const canReset = !!(def && state.overlay[r.id] !== undefined)
                    return (
                      <tr key={r.id} data-conflict={conflictIds.has(r.id) ? 'true' : undefined}>
                        <td>{r.label}</td>
                        <td>
                          {capturing ? (
                            <TextField
                              label={`New shortcut for ${r.label}`}
                              value=""
                              onChange={() => {}}
                              data-testid={`shortcuts-capture-${r.id}`}
                              placeholder="Press keys…"
                              autoFocus
                              readOnly
                              onKeyDown={(e) => onCaptureKey(r.id, e)}
                              onBlur={() => setCaptureId(null)}
                            />
                          ) : (
                            r.keys.map((k) => (
                              <kbd key={k} style={{ marginRight: 6 }}>
                                {k}
                              </kbd>
                            ))
                          )}
                          {!r.keys.length && !capturing && <span className="hint">None</span>}
                        </td>
                        <td style={{ width: 148, textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <Button
                            kind="ghost"
                            data-testid={`shortcuts-edit-${r.id}`}
                            aria-label={`Set shortcut for ${r.label}`}
                            onClick={() => setCaptureId(r.id)}
                            disabled={!!captureId && !capturing}
                          >
                            Set
                          </Button>
                          {canReset ? (
                            <Button kind="ghost" data-testid={`shortcuts-reset-${r.id}`} aria-label={`Reset shortcut for ${r.label}`} onClick={() => onResetCommand(r.id)}>
                              Reset
                            </Button>
                          ) : (
                            <Button kind="ghost" disabled tabIndex={-1} aria-hidden style={{ visibility: 'hidden' }}>
                              Reset
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          ))}
          {!filtered.length && <p className="hint">No shortcuts match “{query.trim()}”.</p>}
        </div>
      </div>
    </Dialog>
  )
}
