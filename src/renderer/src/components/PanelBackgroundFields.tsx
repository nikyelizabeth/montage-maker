import { useRef, useState } from 'react'
import { bgAlpha, bgOf, DEFAULT_BG_COLOR } from '../../../shared/montage/panelBackground'
import { copyPanelBackground, pickPanelBackgroundFile, setPanelBackground } from '../store/panelEdits'
import { useProjectState } from '../store/project'
import { displayTitle } from '../../../shared/titles'

let edits = 0

/**
 * The background behind one scene panel's picture (G4): none (the montage background shows), a colour, or a picture,
 * GIF or video of the project's extra media (a video loops, muted), with an opacity. It shows in the bars of a Fit
 * picture and in an empty panel. Every change is an op (`panel.setBackground`): it undoes, saves, and Preview and
 * export draw the same.
 */
export function PanelBackgroundFields({ sceneId, panelId }: { sceneId: string; panelId: string }): React.JSX.Element | null {
  const { project: p } = useProjectState()
  const [note, setNote] = useState('')
  const key = useRef('')
  const panel = p.arrangement.scenes.find((s) => s.id === sceneId)?.panels.find((x) => x.id === panelId)
  if (!panel) return null
  const no = panel.index + 1
  const b = bgOf(panel)
  const kind = !b ? 'none' : b.media ? 'media' : 'color'
  const files = p.layerMedia ?? []
  const set = (args: Record<string, unknown>, label: string): void => setNote(setPanelBackground(sceneId, panelId, args, label, key.current || undefined) ?? '')
  const focus = (): void => void (key.current = `panelbg:${++edits}`)

  const choose = (k: string): void => {
    if (k === 'none') return set({ kind: 'none' }, `Panel ${no} background off`)
    if (k === 'color') return set({ kind: 'color' }, `Panel ${no} background colour`)
    if (files[0]) return set({ kind: 'media', media: files[0].id }, `Panel ${no} background file`)
    void pickPanelBackgroundFile(sceneId, panelId).then((err) => setNote(err ?? ''))
  }

  return (
    <fieldset className="panel-edges panel-bg" aria-label={`Background of panel ${no}`}>
      <legend>Background</legend>
      <div className="row wrap">
        <select aria-label={`Background kind of panel ${no}`} value={kind} title="What shows behind the picture: in the bars of a Fit picture and in an empty panel" onChange={(e) => choose(e.target.value)}>
          <option value="none">None (montage background)</option>
          <option value="color">Colour</option>
          <option value="media">Picture or video</option>
        </select>
        {b && !b.media && (
          <input type="color" aria-label={`Background colour of panel ${no}`} value={b.color ?? DEFAULT_BG_COLOR} onFocus={focus} onChange={(e) => set({ kind: 'color', color: e.target.value }, `Panel ${no} background colour`)} />
        )}
        {b?.media && (
          <>
            <select aria-label={`Background file of panel ${no}`} value={b.media} onChange={(e) => set({ kind: 'media', media: e.target.value }, `Panel ${no} background file`)}>
              {!files.some((m) => m.id === b.media) && <option value={b.media}>Missing file</option>}
              {files.map((m) => (
                <option key={m.id} value={m.id}>
                  {displayTitle(m)}
                </option>
              ))}
            </select>
            <button title="Pick a picture, GIF or video from your files" onClick={() => void pickPanelBackgroundFile(sceneId, panelId).then((err) => setNote(err ?? ''))}>
              Choose file…
            </button>
          </>
        )}
      </div>
      {b && (
        <label className="field">
          <span>Background opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(bgAlpha(b) * 100)}
            aria-label={`Background opacity of panel ${no}`}
            onFocus={focus}
            onPointerDown={focus}
            onChange={(e) => set({ opacity: Number(e.target.value) / 100 }, `Panel ${no} background opacity`)}
          />
          <span className="muted small">{Math.round(bgAlpha(b) * 100)}%</span>
        </label>
      )}
      {b && (
        <div className="row wrap">
          <button title={`Give every other panel of this scene panel ${no}’s background (one undo step)`} onClick={() => setNote(copyPanelBackground(sceneId, panelId, 'scene') ?? 'Applied to the panels of this scene. Undo takes it back.')}>
            Apply to all panels
          </button>
        </div>
      )}
      {note && <p className="hint small">{note}</p>}
      <p className="hint small">Shown behind the picture (bars of a Fit picture, empty panels). Opacity lays it over the scene colour. Panels in this scene only.</p>
    </fieldset>
  )
}
