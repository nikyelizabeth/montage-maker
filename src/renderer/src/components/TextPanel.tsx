import { useEffect, useMemo, useState } from 'react'
import { parseResolution } from '../../../shared/montage/layouts'
import { layerBox, targetRect } from '../../../shared/montage/layers'
import type { TextAlign, TextScript, TextStyle } from '../../../shared/montage/model'
import { gutterPx } from '../../../shared/montage/layouts'
import {
  blockSeconds,
  CAPTION_STYLE_PRESETS,
  GENERIC_FONTS,
  isScheduled,
  MAX_SCROLL_CUES,
  outsideTitleSafe,
  scriptCues,
  TEXT_PLACEMENTS,
  textScale,
  usedFonts
} from '../../../shared/montage/text'
import { insertedLabel } from '../../../shared/montage/scenes'
import { formatTime } from '../../../shared/timeline'
import type { Project, TextPreset } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { Button } from '../ui'
import { TranscriptPanel } from './TranscriptPanel'
import { selectLayer, useLayerSelection } from '../store/layers'
import {
  addTitle,
  arrangeText,
  duplicateTextById,
  exportSubtitles,
  fmtSec,
  importFonts,
  isCaptionStale,
  onForgetText,
  removeText,
  replaceFont,
  resetTextPosition,
  setSafeAreas,
  setText,
  useSafeAreas,
  useTextItem
} from '../store/texts'
import { layoutText } from '../text/draw'
import { COMMON_FONTS, fontAvailable, fontGeneration, installedFonts, onFontsChanged } from '../text/fonts'
import { addIntro, addOutro } from '../store/scenes'
import { sceneDraft, SceneForm, SceneList, type SceneDraft } from './InsertedScenes'
import { ScriptDialog, type ScriptDialogMode } from './ScriptDialog'
import { TextFit } from './TextFit'
import { TextRepeat } from './TextRepeat'

const pct = (v: number): number => Math.round(v * 1000) / 10
const sec = (v: number): number => Math.round(v * 100) / 100

/** Re-renders when a font finishes loading (availability and measurements change). */
function useFontGeneration(): number {
  const [g, setG] = useState(fontGeneration())
  useEffect(() => onFontsChanged(() => setG(fontGeneration())), [])
  return g
}

let measure: CanvasRenderingContext2D | null = null

/** Blocks (1-based) whose text doesn't fit the box at the export size. */
export function overflowingBlocks(p: Project, t: TextScript): number[] {
  // Scrolling text is meant to be longer than its box.
  if (t.scroll) return []
  const [W, H] = parseResolution(p.render.resolution)
  const r = targetRect(t, p.arrangement, W, H, gutterPx(p.render, W, H))
  if (!r) return []
  const box = layerBox(t, r)
  measure ??= document.createElement('canvas').getContext('2d')!
  // Measuring is the slow part (a 10,000-block script took ~0.5 s each time the panel drew), so each
  // block's answer is kept for its text in this style, box and font state.
  const key = `${fontGeneration()}|${box.w}|${box.h}|${W}x${H}|${JSON.stringify(t.style)}`
  let known = overflowCache.get(key)
  if (!known) {
    if (overflowCache.size > 50) overflowCache.clear()
    overflowCache.set(key, (known = new Map()))
  }
  if (known.size > 100000) known.clear()
  const out: number[] = []
  t.blocks.forEach((b, i) => {
    if (!b.text.trim()) return
    let over = known.get(b.text)
    if (over === undefined) known.set(b.text, (over = !!layoutText(measure!, b.text, t.style, box.w, box.h, textScale(W, H)).overflow))
    if (over) out.push(i + 1)
  })
  return out
}
const overflowCache = new Map<string, Map<string, boolean>>()
// Its keys are the blocks' words: emptied when a protected project locks.
onForgetText(() => overflowCache.clear())

/** What's wrong with a text, in words (first problem only), or null. */
export function textProblem(p: Project, t: TextScript): string | null {
  if (!fontAvailable(t.style.font)) return `The font "${t.style.font}" isn't available: replace it, or import its file.`
  if (!t.blocks.some((b) => b.text.trim())) return 'It has no text.'
  if (!scriptCues(t, p.arrangement, p.render.fps).length && isScheduled(t))
    return t.target === 'panel' && !p.arrangement.scenes.some((s) => s.panels.some((x) => x.index === t.panel)) ? `No scene has panel ${(t.panel ?? 0) + 1}.` : 'Its repeat rule gives no appearances (check the range).'
  if (!scriptCues(t, p.arrangement, p.render.fps).length) return t.scene && !p.arrangement.scenes.some((s) => s.id === t.scene) ? 'Its scene is gone.' : 'It starts after the end of the montage.'
  const over = overflowingBlocks(p, t)
  if (over.length) return `${over.length === 1 ? `Block ${over[0]} doesn't` : `${over.length} blocks don't`} fit the box (make the box bigger or the text smaller).`
  if (outsideTitleSafe(t)) return 'The box reaches outside the title-safe area (it may be cut off on some screens).'
  return null
}

export function textsSummary(p: Project): string {
  const n = p.arrangement.texts?.length ?? 0
  const cards = p.arrangement.scenes.filter((s) => s.card).length
  const parts = [n ? `${n} text${n === 1 ? '' : 's'}` : 'No texts']
  if (cards) parts.push(`${cards} inserted scene${cards === 1 ? '' : 's'}`)
  return parts.join(' · ')
}

export function textWarnings(p: Project): string[] {
  const out: string[] = []
  const missing = usedFonts(p.arrangement).filter((f) => !fontAvailable(f))
  if (missing.length) out.push(`Missing font${missing.length === 1 ? '' : 's'}: ${missing.join(', ')}. Export stops until ${missing.length === 1 ? "it's" : "they're"} replaced or imported.`)
  const bad = (p.arrangement.texts ?? []).filter((t) => !t.hidden && fontAvailable(t.style.font) && textProblem(p, t))
  if (bad.length) out.push(`${bad[0].name}: ${textProblem(p, bad[0])}${bad.length > 1 ? ` (and ${bad.length - 1} more)` : ''}`)
  return out
}

interface Props {
  project: Project
  presets: TextPreset[]
  onPresets: (presets: TextPreset[]) => void
  /** Quick Mode: titles and cards only, fewer controls. */
  quick?: boolean
}

/** Titles, title cards and scripts: adding, listing, fonts, and the selected text's settings. */
export function TextPanel({ project: p, presets, onPresets, quick }: Props): React.JSX.Element {
  useFontGeneration()
  const texts = p.arrangement.texts ?? []
  const sel = useLayerSelection()
  const text = texts.find((t) => t.id === sel) ?? null
  const safe = useSafeAreas()
  const [dialog, setDialog] = useState<ScriptDialogMode | null>(null)
  const [card, setCard] = useState<SceneDraft | null>(null)
  const [fontFail, setFontFail] = useState<string[]>([])
  const missing = usedFonts(p.arrangement).filter((f) => !fontAvailable(f))

  return (
    <div className="settings layers texts">
      <div className="row wrap">
        <button data-testid="text-add-title" onClick={addTitle} title="Add a text over the montage, starting at the preview's playhead">
          Add title
        </button>
        {quick && (
          <>
            <button onClick={() => addIntro()} title="Add an intro at the start: a title over the montage background (or black); the montage gets 3 s longer">
              Add intro
            </button>
            <button onClick={() => addOutro()} title="Add an outro at the end: a closing text the montage fades into; the montage gets 3 s longer">
              Add outro
            </button>
          </>
        )}
        <button onClick={() => setCard(sceneDraft(p))} title="Insert a scene of its own (title card, intro, outro, break or an empty scene to fill); the montage gets longer by its length">
          Add scene…
        </button>
        <button onClick={() => setDialog({ kind: 'new' })} title="Paste or open a text and split it into blocks shown one after another">
          Add script…
        </button>
        {!quick && (
          <>
            <button onClick={() => setDialog({ kind: 'srt' })} title="Open a subtitle file (.srt); each subtitle keeps its own times">
              Import subtitles…
            </button>
          </>
        )}
      </div>

      {card && <SceneForm project={p} draft={card} onDraft={setCard} onClose={() => setCard(null)} quick={quick} />}

      <SceneList project={p} quick={quick} />

      {!quick && (
        <details className="transcript-details" data-testid="transcript-details">
          <summary title="Cut a video by selecting its spoken words; review fillers and pauses">Edit by transcript</summary>
          <TranscriptPanel project={p} />
        </details>
      )}

      {missing.map((f) => (
        <MissingFont key={f} family={f} />
      ))}
      {!quick && (
        <div className="row wrap">
          <button
            onClick={async () => {
              const paths = await window.api.text.pickFonts()
              if (paths.length) setFontFail(await importFonts(paths))
            }}
            title="Add TrueType, OpenType or WOFF font files to this project; texts can then use them by name"
          >
            Import font file…
          </button>
          <label className="check" title="Outline the action- and title-safe areas on the preview only; they are never exported">
            <input type="checkbox" checked={safe} onChange={(e) => setSafeAreas(e.target.checked)} /> Show safe areas on the preview
          </label>
        </div>
      )}
      {fontFail.length > 0 && <p className="warn-text small">Couldn't load {fontFail.map((f) => f.split(/[\\/]/).pop()).join(', ')} as a font.</p>}
      {!!p.fonts?.length && !quick && <p className="muted small">Imported fonts: {p.fonts.map((f) => f.family).join(', ')}</p>}

      {texts.length === 0 ? (
        <p className="hint">A title sits over the montage; a title card is a scene of its own. Scripts show blocks of text one after another, from pasted text or a subtitle file.</p>
      ) : (
        <ul className="layer-list" role="listbox" aria-label="Texts, top first">
          {[...texts].reverse().map((t) => {
            const problem = textProblem(p, t)
            return (
              <li
                key={t.id}
                role="option"
                aria-selected={t.id === sel}
                className={`${t.id === sel ? 'selected' : ''} ${t.hidden ? 'hidden-layer' : ''}`}
                title="Select this text to edit it below; drag it on the preview to move it"
                onClick={() => selectLayer(t.id)}
              >
                <button
                  className="icon-btn"
                  aria-pressed={!t.hidden}
                  aria-label={t.hidden ? `Show ${t.name}` : `Hide ${t.name}`}
                  title={t.hidden ? 'Show this text again in the preview and export' : 'Hide this text in the preview and export (it is kept)'}
                  onClick={(e) => {
                    e.stopPropagation()
                    setText(t.id, { hidden: t.hidden ? undefined : true }, t.hidden ? 'Show text' : 'Hide text')
                  }}
                >
                  {t.hidden ? '◌' : '👁'}
                </button>
                <button
                  className="icon-btn"
                  aria-pressed={!!t.locked}
                  aria-label={t.locked ? `Unlock ${t.name}` : `Lock ${t.name}`}
                  title={t.locked ? 'Unlock this text so it can be changed and dragged' : 'Lock this text: no changes or dragging until unlocked'}
                  onClick={(e) => {
                    e.stopPropagation()
                    setText(t.id, { locked: t.locked ? undefined : true }, t.locked ? 'Unlock text' : 'Lock text')
                  }}
                >
                  {t.locked ? '🔒' : '🔓'}
                </button>
                <span className="layer-kind" aria-hidden>
                  {t.kind === 'title' ? 'T' : '¶'}
                </span>
                <span className="layer-name">
                  {t.name}
                  {t.kind === 'script' && <span className="muted small"> · {t.blocks.length.toLocaleString()} block{t.blocks.length === 1 ? '' : 's'}</span>}
                  {t.scene && p.arrangement.scenes.find((s) => s.id === t.scene)?.card && <span className="muted small"> · card</span>}
                </span>
                {problem && (
                  <span className="warn-text small" title={problem}>
                    ⚠
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {text && <TextInspector key={text.id} project={p} text={text} presets={presets} onPresets={onPresets} quick={quick} onEditScript={() => setDialog({ kind: 'replace', id: text.id })} />}
      {dialog && <ScriptDialog mode={dialog} project={p} onClose={() => setDialog(null)} />}
    </div>
  )
}

const TEXT_LOCKED = 'This text is locked; unlock it in the list above to change it'

function MissingFont({ family }: { family: string }): React.JSX.Element {
  const [to, setTo] = useState('Segoe UI')
  return (
    <div className="warn-box small">
      <p>
        The font <b>{family}</b> isn't available on this computer. The preview uses a stand-in; the export stops until it's replaced or its file is imported.
      </p>
      <div className="row">
        <span>Replace with</span>
        <FontPicker value={to} onChange={setTo} />
        <button
          onClick={() => replaceFont(family, to)}
          disabled={!fontAvailable(to)}
          title={fontAvailable(to) ? `Use ${to} instead of ${family} in every text of this project` : `${to} isn't available on this computer; choose another font`}
        >
          Replace
        </button>
      </div>
    </div>
  )
}

function FontPicker({ value, onChange, disabled }: { value: string; onChange: (f: string) => void; disabled?: boolean }): React.JSX.Element {
  const [list, setList] = useState<string[] | null>(null)
  const [asked, setAsked] = useState(false)
  const options = useMemo(() => {
    const set = new Set([...(list ?? COMMON_FONTS.filter(fontAvailable)), ...GENERIC_FONTS.slice(0, 4)])
    return [...set]
  }, [list])
  return (
    <span className="row font-picker">
      <input
        type="text"
        list="mm-fonts"
        aria-label="Font"
        title={disabled ? TEXT_LOCKED : 'Font family name: type one or pick from the list (installed or imported fonts)'}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)} />
      <datalist id="mm-fonts">
        {options.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      {!list && (
        <button
          className="small"
          disabled={asked}
          title={asked ? "This computer didn't allow listing its installed fonts; type the font name instead" : 'Lists the fonts installed on this computer (Local Font Access)'}
          onClick={async () => {
            setAsked(true)
            setList(await installedFonts())
          }}
        >
          {asked ? 'Not available' : 'Installed…'}
        </button>
      )}
    </span>
  )
}

/** The "Shows on" choices for the scenes of a project (extracted from TextInspector for complexity). */
function buildScopeOptions(scenes: Project['arrangement']['scenes']): { value: string; label: string }[] {
  const scopeOptions: { value: string; label: string }[] = [{ value: 'frame', label: 'Whole montage' }]
  // A panel in every scene that has it (by panel number): needs a repeat rule, hidden where the panel is missing.
  ;[...new Set(scenes.flatMap((s) => s.panels.map((x) => x.index)))]
    .sort((a, b) => a - b)
    .forEach((n) => scopeOptions.push({ value: `every|${n}`, label: `Panel ${n + 1} in every scene (repeating)` }))
  const several = scenes.filter((s) => !s.card).length > 1
  let sceneNo = 0
  scenes.forEach((s) => {
    if (s.card) {
      const name = `${insertedLabel(s)} at ${formatTime(s.start)}`
      scopeOptions.push({ value: `scene|${s.id}`, label: s.panels.length ? `${name} (whole frame)` : name })
      for (const sp of [...s.panels].sort((x, y) => x.index - y.index)) scopeOptions.push({ value: `${s.id}|${sp.index}`, label: `${name}, panel ${sp.index + 1}` })
      return
    }
    const n = ++sceneNo
    if (several) scopeOptions.push({ value: `scene|${s.id}`, label: `Scene ${n} (whole frame)` })
    ;[...s.panels]
      .sort((a, b) => a.index - b.index)
      .forEach((sp) => scopeOptions.push({ value: `${s.id}|${sp.index}`, label: several ? `Scene ${n}, panel ${sp.index + 1}` : `Panel ${sp.index + 1}` }))
  })
  return scopeOptions
}

/** The current "Shows on" select value for a text. */
function scopeValueOf(t: TextScript): string {
  if (t.target === 'panel') return t.scene === undefined ? `every|${t.panel}` : `${t.scene}|${t.panel}`
  return t.scene ? `scene|${t.scene}` : 'frame'
}

/** A text fitted to the whole montage (not tied to a scene and not scheduled). */
function isFittedText(t: TextScript, scheduled: boolean): boolean {
  return !!t.fit && t.scene === undefined && !scheduled
}

/** The captions source of a script text (none for other kinds). */
function captionRefs(t: TextScript): { asset: string | undefined; source: string | undefined } {
  return { asset: t.kind === 'script' ? t.captions?.asset : undefined, source: t.kind === 'script' ? t.captions?.source : undefined }
}

/** The text patch and undo label for a "Shows on" choice. */
function scopePatch(v: string, t: TextScript): [Partial<TextScript>, string] {
  if (v === 'frame') return [{ target: 'frame', scene: undefined, panel: undefined }, 'Text over the whole montage']
  if (v.startsWith('scene|')) return [{ target: 'frame', scene: v.slice(6), panel: undefined }, 'Text on one scene']
  if (v.startsWith('every|')) return [{ target: 'panel', scene: undefined, panel: Number(v.slice(6)), schedule: t.schedule ?? { mode: 'whole' } }, 'Text in a panel of every scene']
  const [sceneId, panel] = v.split('|')
  return [{ target: 'panel', scene: sceneId, panel: Number(panel) }, 'Text in one panel']
}

function TextInspector({
  project: p,
  text: t,
  presets,
  onPresets,
  quick,
  onEditScript
}: {
  project: Project
  text: TextScript
  presets: TextPreset[]
  onPresets: (presets: TextPreset[]) => void
  quick?: boolean
  onEditScript: () => void
}): React.JSX.Element {
  const [presetName, setPresetName] = useState('')
  const [shown, setShown] = useState(50)
  // A block picked in the timeline is listed and scrolled to here.
  const item = useTextItem()
  const focusBlock = item?.text === t.id ? item.block : undefined
  useEffect(() => {
    if (focusBlock === undefined) return
    if (focusBlock >= shown && !find.trim()) setShown(focusBlock + 50)
    requestAnimationFrame(() => document.querySelector('.block-list li.focus')?.scrollIntoView({ block: 'nearest' }))
  }, [focusBlock])
  const [subError, setSubError] = useState('')
  const [captionStale, setCaptionStale] = useState(false)
  const { asset: captionAsset, source: captionSource } = captionRefs(t)
  useEffect(() => {
    if (!captionAsset || !captionSource) return setCaptionStale(false)
    let live = true
    void isCaptionStale(t.id, captionAsset, captionSource).then((s) => live && setCaptionStale(s))
    return () => {
      live = false
    }
  }, [captionAsset, captionSource, t.id])
  const locked = !!t.locked
  const set = (patch: Partial<TextScript>, label: string, coalesce?: string): void => setText(t.id, patch, label, coalesce ? `${coalesce}:${t.id}` : undefined)
  /** Help text, or why the control is unavailable while the text is locked. */
  const tip = (text: string): string => (locked ? TEXT_LOCKED : text)
  const style = (patch: Partial<TextStyle>, label: string, coalesce?: string): void => set({ style: { ...t.style, ...patch } }, label, coalesce)
  const scenes = p.arrangement.scenes
  const scene = scenes.find((s) => s.id === t.scene)
  const cues = scriptCues(t, p.arrangement, p.render.fps)
  const fps = p.render.fps
  const over = overflowingBlocks(p, t)
  const problem = textProblem(p, t)
  const scheduled = isScheduled(t)
  const fitted = isFittedText(t, scheduled)
  const [find, setFind] = useState('')
  const q = find.trim().toLowerCase()
  const matches = t.blocks.map((b, i) => ({ b, i })).filter(({ b }) => !q || b.text.toLowerCase().includes(q))

  const num = (label: string, value: number | '', onChange: (v: number | null) => void, opts: { min?: number; max?: number; step?: number; unit?: string; placeholder?: string; title?: string } = {}): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <span className="row">
        <input
          type="number"
          value={value}
          min={opts.min}
          max={opts.max}
          step={opts.step ?? 0.1}
          placeholder={opts.placeholder}
          disabled={locked}
          title={opts.title && tip(opts.title)}
          onChange={(e) => {
            if (e.target.value === '') return onChange(null)
            const v = Number(e.target.value)
            if (Number.isFinite(v)) onChange(v)
          }}
        />
        {opts.unit && <span className="muted small">{opts.unit}</span>}
      </span>
    </label>
  )
  const slider = (label: string, value: number, min: number, max: number, step: number, txt: string, onChange: (v: number) => void, title?: string): React.JSX.Element => (
    <label className="field slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={locked} title={title && tip(title)} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="value">{txt}</span>
    </label>
  )

  const scopeValue = scopeValueOf(t)
  const scopeOptions = buildScopeOptions(scenes)

  return (
    <div className="layer-inspector">
      {problem && <p className="warn-text small">{problem}</p>}
      <label className="field">
        <span>Name</span>
        <input type="text" value={t.name} disabled={locked} title={tip('Name shown in the text list (not drawn on the video)')} onChange={(e) => set({ name: e.target.value }, 'Rename text', 'name')} />
      </label>
      {t.kind === 'script' && t.blocks.some((b) => b.at !== undefined) && (
        <div className="row wrap" data-testid="text-export-subtitles">
          <Button title="Save these subtitles as a .srt file (times as shown on the montage)" onClick={() => void exportSubtitles(t.id, 'srt').then((r) => r && 'error' in r && setSubError(r.error))}>
            Export .srt…
          </Button>
          <Button title="Save these subtitles as a .vtt (WebVTT) file" onClick={() => void exportSubtitles(t.id, 'vtt').then((r) => r && 'error' in r && setSubError(r.error))}>
            Export .vtt…
          </Button>
          {captionStale && (
            <span className="warn-text small" data-testid="captions-stale" title="The transcript of the source changed after these captions were made. They are kept as they are (they may be hand-corrected).">
              Transcript changed
            </span>
          )}
          {subError && <span className="warn-text small">{subError}</span>}
        </div>
      )}
      {!quick && (
        <label className="field">
          <span>Shows on</span>
          <select
            value={scopeValue}
            disabled={locked}
            title={tip('Where the text is drawn: over the whole montage, during one scene or title card, or cut to one panel of a scene')}
            onChange={(e) => {
              const [patch, label] = scopePatch(e.target.value, t)
              set(patch, label)
            }}
          >
            {scopeOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <h4>Text</h4>
      {t.blocks.length === 1 && t.kind === 'title' ? (
        <textarea className="text-edit" rows={3} aria-label="Text" title={tip('The words shown; press Enter for a new line')} value={t.blocks[0].text} disabled={locked} onChange={(e) => set({ blocks: [{ ...t.blocks[0], text: e.target.value }] }, 'Edit text', 'text')} />
      ) : (
        <>
          {t.blocks.length > 20 && (
            <input type="search" className="block-find" placeholder="Find in blocks" aria-label="Find in blocks" title="List only the blocks containing these words" value={find} onChange={(e) => setFind(e.target.value)} />
          )}
          <ol className="block-list">
            {matches.slice(0, shown).map(({ b, i }) => (
              <li key={b.id} className={`${over.includes(i + 1) ? 'over' : ''} ${i === focusBlock ? 'focus' : ''}`}>
                <textarea
                  rows={Math.min(4, Math.max(1, b.text.split('\n').length))}
                  value={b.text}
                  aria-label={`Block ${i + 1}`}
                  title={tip('Text of this block; blocks show one after another')}
                  disabled={locked}
                  onChange={(e) => set({ blocks: t.blocks.map((x) => (x.id === b.id ? { ...x, text: e.target.value } : x)) }, 'Edit text', 'text')}
                />
                <input
                  type="number"
                  aria-label={`Seconds for block ${i + 1}`}
                  title={tip(
                    b.at !== undefined
                      ? `Seconds this block shows (0.1 or more); it starts at ${formatTime(b.at)}`
                      : 'Seconds this block shows (0.1 or more); empty uses the script’s timing'
                  )}
                  min={0.1}
                  step={0.1}
                  placeholder={sec(blockSeconds(t, { ...b, duration: undefined })).toString()}
                  value={b.duration !== undefined ? sec(b.duration) : ''}
                  disabled={locked}
                  onChange={(e) => {
                    const v = e.target.value === '' ? undefined : Number(e.target.value)
                    set({ blocks: t.blocks.map((x) => (x.id === b.id ? { ...x, duration: v && v > 0 ? v : undefined } : x)) }, 'Block length', 'blocklen')
                  }}
                />
                <button
                  className="icon-btn"
                  aria-label={`Delete block ${i + 1}`}
                  title={t.blocks.length <= 1 ? 'A text needs at least one block' : tip('Delete this block')}
                  disabled={locked || t.blocks.length <= 1}
                  onClick={() => set({ blocks: t.blocks.filter((x) => x.id !== b.id) }, 'Delete block')}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
          {q && !matches.length && <p className="hint">No block contains “{find.trim()}”.</p>}
          {matches.length > shown && (
            <button className="small" title="List more blocks here (only the first ones are listed, to stay quick)" onClick={() => setShown(shown + 200)}>
              Show more ({(matches.length - shown).toLocaleString()} more blocks)
            </button>
          )}
          <div className="row wrap">
            <button
              disabled={locked}
              title={tip('Add an empty block at the end')}
              onClick={() => {
                let n = t.blocks.length + 1
                while (t.blocks.some((b) => b.id === `b${n}`)) n++
                set({ blocks: [...t.blocks, { id: `b${n}`, text: '' }] }, 'Add block')
              }}
            >
              Add block
            </button>
            {!quick && (
              <button disabled={locked} onClick={onEditScript} title={tip('Paste new text and split it again')}>
                Replace text…
              </button>
            )}
          </div>
        </>
      )}

      <h4>Timing</h4>
      {t.scene === undefined && <TextRepeat project={p} text={t} locked={locked} tip={tip} set={set} simple={quick} />}
      {t.scene === undefined && !scheduled && t.kind === 'script' && <TextFit project={p} text={t} locked={locked} tip={tip} set={set} simple={quick} />}
      <div className="grid2">
        {!scheduled && !fitted && num('Start', sec(t.start), (v) => set({ start: Math.max(0, v ?? 0) }, 'Text start', 'start'), { min: 0, step: 0.1, unit: 's', title: scene ? 'Seconds from the start of its scene' : 'Seconds from the start of the montage' })}
        {!scheduled && !fitted && num('Run for', t.span !== undefined ? sec(t.span) : '', (v) => set({ span: v && v > 0 ? v : undefined }, 'Text span', 'span'), { min: 0.1, step: 0.5, unit: 's', placeholder: 'to end', title: 'The longest it shows (empty: to the end of the montage or scene)' })}
        {num('Each block', sec(t.perBlock), (v) => set({ perBlock: Math.max(0.1, v ?? 3) }, 'Seconds per block', 'perBlock'), {
          min: 0.1,
          step: 0.1,
          unit: 's',
          title: 'Seconds each block shows unless it has its own length (0.1 or more)'
        })}
        {!quick &&
          num('Gap', sec(t.gap), (v) => set({ gap: Math.max(0, v ?? 0) }, 'Gap between blocks', 'gap'), { min: 0, step: 0.1, unit: 's', title: 'Seconds with no text between one block and the next (0 or more)' })}
      </div>
      {!quick && (
        <>
          <div className="grid2">
            {num('Reading', t.reading ?? '', (v) => set({ reading: v && v > 0 ? v : undefined }, 'Reading speed', 'reading'), { min: 60, step: 10, unit: 'wpm', placeholder: 'off', title: 'Longer blocks stay up long enough to read at this many words per minute' })}
            {!fitted && num('Repeat', t.repeat ?? 1, (v) => set({ repeat: v && v > 1 ? Math.floor(v) : undefined }, 'Repeat text', 'repeat'), {
              min: 1,
              step: 1,
              unit: '×',
              title: 'How many times the whole text plays through (1 or more)'
            })}
          </div>
          <label className="check" hidden={fitted}>
            <input type="checkbox" checked={!!t.loop} disabled={locked} title={tip('Loop the whole block sequence: start again from the first block each time they run out (to show one caption again at set times, use Repeat above)')} onChange={(e) => set({ loop: e.target.checked || undefined }, e.target.checked ? 'Loop text' : 'Stop looping text')} /> Loop the sequence until it
            {t.span ? ` has run ${fmtSec(t.span)}` : scene ? ' scene ends' : ' montage ends'}
          </label>
          <label className="field">
            <span>Scroll</span>
            <select
              value={t.scroll ?? 'none'}
              disabled={locked}
              title={tip(`Move each block through its box while it shows: up like credits, or left like a news ticker (on one line). The block's showing time sets the speed. Texts showing more than ${MAX_SCROLL_CUES} times stay still`)}
              onChange={(e) => set({ scroll: e.target.value === 'none' ? undefined : (e.target.value as 'up' | 'left') }, 'Text scroll')}
            >
              <option value="none">Still</option>
              <option value="up">Up (credits)</option>
              <option value="left">Left (ticker)</option>
            </select>
          </label>
          {t.scroll && cues.length > MAX_SCROLL_CUES && <p className="warn-text small">It shows {cues.length.toLocaleString()} times, more than {MAX_SCROLL_CUES}, so it stays still.</p>}
        </>
      )}
      <div className="row wrap" hidden={scheduled || fitted}>
        <button
          disabled={locked}
          title={tip('Make the text start at the preview’s current position')}
          onClick={() => {
            const now = activePreview()?.now() ?? 0
            const base = scene?.start ?? 0
            set({ start: Math.max(0, Math.round((now - base) * fps) / fps) }, 'Text starts at the playhead')
          }}
        >
          Start at playhead
        </button>
      </div>
      <p className="hint">
        {cues.length
          ? `Shows ${cues.length.toLocaleString()} time${cues.length === 1 ? '' : 's'}, from ${formatTime(cues[0].f0 / fps)} to ${formatTime(cues[cues.length - 1].f1 / fps)}.`
          : 'Doesn’t show anywhere yet.'}
        {(t.repeat ?? 1) > 1 || t.loop || scheduled ? ' Repeats follow the rule; the blocks aren’t copied.' : ''}
      </p>
      {slider('Fade in', t.fadeIn ?? 0, 0, 2, 0.05, `${(t.fadeIn ?? 0).toFixed(2)} s`, (v) => set({ fadeIn: v || undefined }, 'Text fade in', 'fadeIn'), 'Seconds each block takes to fade in, 0–2')}
      {slider('Fade out', t.fadeOut ?? 0, 0, 2, 0.05, `${(t.fadeOut ?? 0).toFixed(2)} s`, (v) => set({ fadeOut: v || undefined }, 'Text fade out', 'fadeOut'), 'Seconds each block takes to fade out, 0–2')}

      <h4>Style</h4>
      <label className="field">
        <span>Font</span>
        <FontPicker value={t.style.font} disabled={locked} onChange={(f) => style({ font: f }, 'Text font', 'font')} />
      </label>
      {!fontAvailable(t.style.font) && <p className="warn-text small">“{t.style.font}” isn’t available; the preview shows a stand-in.</p>}
      <div className="grid2">
        <label className="field">
          <span>Weight</span>
          <select value={t.style.weight} disabled={locked} title={tip('How thick the letters are; not every font has every weight')} onChange={(e) => style({ weight: Number(e.target.value) }, 'Text weight')}>
            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>
                {w === 400 ? 'Regular' : w === 700 ? 'Bold' : w}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Colour</span>
          <input type="color" value={t.style.color} disabled={locked} title={tip('Colour of the letters')} onChange={(e) => style({ color: e.target.value }, 'Text colour', 'color')} />
        </label>
      </div>
      {slider('Size', t.style.size, 12, 240, 1, `${t.style.size} px`, (v) => style({ size: v }, 'Text size', 'size'), 'Letter size, 12–240 px at 1080 lines (scales with the export size)')}
      <div className="row wrap">
        <span className="muted small">Align</span>
        {(['left', 'center', 'right'] as TextAlign[]).map((a) => (
          <button key={a} className={t.style.align === a ? 'active' : ''} aria-pressed={t.style.align === a} disabled={locked} title={tip(`Line up the lines of text on the ${a === 'center' ? 'centre' : a} of the box`)} onClick={() => style({ align: a }, 'Text alignment')}>
            {a === 'left' ? 'Left' : a === 'center' ? 'Centre' : 'Right'}
          </button>
        ))}
        {(['top', 'middle', 'bottom'] as const).map((a) => (
          <button key={a} className={t.style.valign === a ? 'active' : ''} aria-pressed={t.style.valign === a} disabled={locked} title={tip(`Put the text at the ${a} of its box`)} onClick={() => style({ valign: a }, 'Text vertical alignment')}>
            {a === 'top' ? 'Top' : a === 'middle' ? 'Middle' : 'Bottom'}
          </button>
        ))}
      </div>
      <div className="row wrap">
        <label className="check">
          <input type="checkbox" checked={!!t.style.italic} disabled={locked} title={tip('Slanted letters')} onChange={(e) => style({ italic: e.target.checked || undefined }, 'Italic')} /> Italic
        </label>
        <label className="check">
          <input type="checkbox" checked={!!t.style.uppercase} disabled={locked} title={tip('Show every letter as a capital (the text itself is unchanged)')} onChange={(e) => style({ uppercase: e.target.checked || undefined }, 'Capitals')} /> Capitals
        </label>
      </div>
      {!quick && (
        <>
          {slider('Line spacing', t.style.lineHeight, 0.8, 2.5, 0.05, `${t.style.lineHeight.toFixed(2)}×`, (v) => style({ lineHeight: v }, 'Line spacing', 'lineHeight'), 'Space between lines, 0.8–2.5 × the letter size')}
          {slider('Letter spacing', t.style.letterSpacing ?? 0, -5, 30, 0.5, `${t.style.letterSpacing ?? 0} px`, (v) => style({ letterSpacing: v || undefined }, 'Letter spacing', 'letterSpacing'), 'Extra space between letters, −5 to 30 px at 1080 lines')}
        </>
      )}
      <label className="check">
        <input type="checkbox" checked={!!t.style.outline} /* design-check-allow: default text colour (saved data) */ disabled={locked} title={tip('Draw a coloured edge around the letters, for reading over busy pictures')} onChange={(e) => style({ outline: e.target.checked ? { color: '#000000', width: 4 } : null }, e.target.checked ? 'Text outline on' : 'Text outline off')} /> Outline
      </label>
      {t.style.outline && (
        <div className="row">
          <input type="color" aria-label="Outline colour" title={tip('Colour of the edge around the letters')} value={t.style.outline.color} disabled={locked} onChange={(e) => style({ outline: { ...t.style.outline!, color: e.target.value } }, 'Outline colour', 'outlineColor')} />
          {slider('Width', t.style.outline.width, 1, 20, 0.5, `${t.style.outline.width} px`, (v) => style({ outline: { ...t.style.outline!, width: v } }, 'Outline width', 'outlineWidth'), 'Outline thickness, 1–20 px at 1080 lines')}
        </div>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={!!t.style.shadow}
          disabled={locked}
          title={tip('Draw a soft shadow under the letters')}
          onChange={(e) => style({ shadow: e.target.checked ? { color: '#000000', blur: 8, x: 0, y: 3 } : null }, e.target.checked ? 'Text shadow on' : 'Text shadow off')} // design-check-allow: default text colour (saved data)
        />{' '}
        Shadow
      </label>
      {t.style.shadow && (
        <div className="row">
          <input type="color" aria-label="Shadow colour" title={tip('Colour of the shadow')} value={t.style.shadow.color} disabled={locked} onChange={(e) => style({ shadow: { ...t.style.shadow!, color: e.target.value } }, 'Shadow colour', 'shadowColor')} />
          {slider('Blur', t.style.shadow.blur, 0, 40, 1, `${t.style.shadow.blur} px`, (v) => style({ shadow: { ...t.style.shadow!, blur: v } }, 'Shadow blur', 'shadowBlur'), 'How soft the shadow is, 0–40 px at 1080 lines')}
        </div>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={!!t.style.box}
          disabled={locked}
          title={tip('Put a coloured, rounded panel behind the text so it reads over any picture')}
          onChange={(e) => style({ box: e.target.checked ? { color: '#000000', opacity: 0.6, padding: 14, radius: 8 } : null }, e.target.checked ? 'Text plate on' : 'Text plate off')} // design-check-allow: default text colour (saved data)
        />{' '}
        Plate behind the text
      </label>
      {t.style.box && (
        <>
          <div className="row">
            <input type="color" aria-label="Plate colour" title={tip('Colour of the plate behind the text')} value={t.style.box.color} disabled={locked} onChange={(e) => style({ box: { ...t.style.box!, color: e.target.value } }, 'Plate colour', 'boxColor')} />
            {slider('Opacity', t.style.box.opacity, 0, 1, 0.05, `${Math.round(t.style.box.opacity * 100)}%`, (v) => style({ box: { ...t.style.box!, opacity: v } }, 'Plate opacity', 'boxOpacity'), 'How solid the plate is, 0–100 %')}
          </div>
          {!quick && slider('Padding', t.style.box.padding, 0, 60, 1, `${t.style.box.padding} px`, (v) => style({ box: { ...t.style.box!, padding: v } }, 'Plate padding', 'boxPadding'), 'Space between the text and the plate’s edge, 0–60 px at 1080 lines')}
        </>
      )}
      <p className="hint">Sizes are for a 1080-line picture and scale with the export size.</p>

      <h4>Box</h4>
      <label className="field">
        <span>Place</span>
        <select
          value=""
          disabled={locked}
          title={tip('Move and size the text box to a ready-made spot, such as lower third or centre')}
          onChange={(e) => {
            const pl = TEXT_PLACEMENTS.find((x) => x.id === e.target.value)
            if (pl) set(pl.box, `Text: ${pl.label.toLowerCase()}`)
          }}
        >
          <option value="">Choose a placement…</option>
          {TEXT_PLACEMENTS.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      {!quick && (
        <div className="grid2">
          {num('Left', pct(t.x), (v) => set({ x: (v ?? 0) / 100 }, 'Move text', 'move'), { step: 0.5, unit: '%', title: 'Left edge of the text box, in % of the width it shows on' })}
          {num('Top', pct(t.y), (v) => set({ y: (v ?? 0) / 100 }, 'Move text', 'move'), { step: 0.5, unit: '%', title: 'Top edge of the text box, in % of the height it shows on' })}
          {num('Width', pct(t.w), (v) => set({ w: Math.max(0.01, (v ?? 1) / 100) }, 'Resize text', 'size'), {
            min: 1,
            step: 0.5,
            unit: '%',
            title: 'Width of the text box in % (1 or more); lines wrap inside it'
          })}
          {num('Height', pct(t.h), (v) => set({ h: Math.max(0.01, (v ?? 1) / 100) }, 'Resize text', 'size'), {
            min: 1,
            step: 0.5,
            unit: '%',
            title: 'Height of the text box in % (1 or more)'
          })}
        </div>
      )}
      {slider('Opacity', t.opacity ?? 1, 0, 1, 0.01, `${Math.round((t.opacity ?? 1) * 100)}%`, (v) => set({ opacity: v < 1 ? v : undefined }, 'Text opacity', 'opacity'), 'How solid the whole text is, 0–100 %')}
      <div className="row wrap">
        <button disabled={locked} title={tip('Put the text box back in its default place and size: centre for titles, lower third for scripts, bottom for subtitles (one undo step)')} onClick={() => resetTextPosition(t.id)}>
          Reset position
        </button>
      </div>
      <p className="hint">Drag the box on the preview to move it (it snaps; hold Alt not to); drag its corner to resize. Arrow keys on the preview nudge it.</p>

      {!quick && (
        <>
          <h4>Order and copies</h4>
          <div className="row wrap">
            <button disabled={locked} title={tip('Draw this text over the text above it (Ctrl+] on the preview)')} onClick={() => arrangeText(t.id, 'up')}>
              Forward
            </button>
            <button disabled={locked} title={tip('Draw this text under the text below it (Ctrl+[ on the preview)')} onClick={() => arrangeText(t.id, 'down')}>
              Backward
            </button>
            <button disabled={locked} title={tip('Draw this text over all other texts (Ctrl+Shift+] on the preview)')} onClick={() => arrangeText(t.id, 'front')}>
              To front
            </button>
            <button disabled={locked} title={tip('Draw this text under all other texts (Ctrl+Shift+[ on the preview)')} onClick={() => arrangeText(t.id, 'back')}>
              To back
            </button>
            <button
              title="Add an unlocked copy of this text that changes on its own"
              onClick={() => duplicateTextById(t.id)}
            >
              Duplicate
            </button>
          </div>
          <h4>Style presets</h4>
          <label className="field">
            <span>Apply</span>
            <select
              value=""
              disabled={locked}
              title={tip('Give this text the font, size, colours, outline, shadow and plate of a built-in or saved style')}
              onChange={(e) => {
                const pr = [...CAPTION_STYLE_PRESETS, ...presets].find((x) => x.id === e.target.value)
                if (pr) set({ style: pr.style }, `Text style: ${pr.name}`)
              }}
            >
              <option value="">Choose a preset…</option>
              <optgroup label="Built-in">
                {CAPTION_STYLE_PRESETS.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </optgroup>
              {presets.length > 0 && (
                <optgroup label="Saved">
                  {presets.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <div className="row">
            <input type="text" placeholder="Preset name" aria-label="Text preset name" title="Name for saving this text’s style; the same name replaces that style" value={presetName} onChange={(e) => setPresetName(e.target.value)} />
            <button
              disabled={!presetName.trim()}
              title={presetName.trim() ? 'Saves the font, size, colours, outline, shadow and plate for use in any project' : 'Type a preset name first'}
              onClick={() => {
                const name = presetName.trim()
                onPresets([...presets.filter((x) => x.name !== name), { id: `tp-${Date.now().toString(36)}`, name, style: t.style }])
                setPresetName('')
              }}
            >
              Save style
            </button>
          </div>
        </>
      )}
      <div className="row wrap">
        <button
          className="danger"
          disabled={locked}
          title={tip('Delete this text from the project (Undo brings it back)')}
          onClick={() => removeText(t.id)}
        >
          Delete text
        </button>
      </div>
    </div>
  )
}
