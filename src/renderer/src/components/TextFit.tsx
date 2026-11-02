import type { TextFit as Fit, TextScript } from '../../../shared/montage/model'
import { bakeFit, DEFAULT_READING, dropHiddenBlocks, fitRange, scriptReport } from '../../../shared/montage/text'
import type { Project } from '../../../shared/types'

const sec = (v: number): number => Math.round(v * 100) / 100

/**
 * Fitting a script to time (spec §18) and what doesn't fit: blocks that never show or are too short
 * to read are reported, never dropped without asking.
 */
export function TextFit({
  project: p,
  text: t,
  locked,
  tip,
  set,
  simple
}: {
  project: Project
  text: TextScript
  locked: boolean
  tip: (text: string) => string
  set: (patch: Partial<TextScript>, label: string, coalesce?: string) => void
  /** Quick Mode (spec §23): automatic fitting only; the range and share are kept but edited in Advanced. */
  simple?: boolean
}): React.JSX.Element {
  const fps = p.render.fps
  const a = p.arrangement
  const f = t.fit
  const fit = (patch: Partial<Fit>, label: string, coalesce?: string): void => {
    const next = { ...(f ?? { mode: 'range' }), ...patch } as Record<string, unknown>
    for (const [k, v] of Object.entries(next)) if (v === undefined) delete next[k]
    set({ fit: next as unknown as Fit }, label, coalesce)
  }
  const report = scriptReport(t, a, fps)
  const range = f ? fitRange(f, a) : null
  const extend = (): void => (f ? fit({ to: undefined }, 'Fit to the end') : set({ span: undefined }, 'Run to the end'))
  /** Extending helps only when the text or its range stops before the end and more blocks would then show. */
  const canExtend = (f ? f.to !== undefined : t.span !== undefined) && scriptReport(f ? { ...t, fit: { ...f, to: undefined } } : { ...t, span: undefined }, a, fps).hidden.length < report.hidden.length
  const numField = (label: string, value: number | undefined, onChange: (v: number | undefined) => void, title: string, placeholder: string): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <span className="row">
        <input
          type="number"
          min={0}
          step={1}
          value={value !== undefined ? sec(value) : ''}
          placeholder={placeholder}
          disabled={locked}
          title={tip(title)}
          onChange={(e) => {
            const v = e.target.value === '' ? undefined : Number(e.target.value)
            if (v === undefined || Number.isFinite(v)) onChange(v && v > 0 ? v : undefined)
          }}
        />
        <span className="muted small">s</span>
      </span>
    </label>
  )

  return (
    <>
      <div className="grid2">
        <label className="field">
          <span>Fit blocks</span>
          <select
            value={f?.mode ?? 'off'}
            disabled={locked}
            title={tip('Spread the blocks over a time range or over scenes; worked out again when the montage changes. Blocks with their own length keep it')}
            onChange={(e) => (e.target.value === 'off' ? set({ fit: undefined }, 'Stop fitting script') : fit({ mode: e.target.value as Fit['mode'] }, 'Fit script'))}
          >
            <option value="off">Off (Timing below)</option>
            <option value="range">Into a time range</option>
            <option value="scenes">Across scenes</option>
          </select>
        </label>
        {f && !simple && (
          <label className="field">
            <span>Share</span>
            <select value={f.weight ?? 'length'} disabled={locked} title={tip('Longer blocks get more time, or every block the same')} onChange={(e) => fit({ weight: e.target.value === 'equal' ? 'equal' : undefined }, 'Fit share')}>
              <option value="length">By text length</option>
              <option value="equal">Equally</option>
            </select>
          </label>
        )}
        {f && !simple && numField('From', f.from, (v) => fit({ from: v }, 'Fit range', 'fit-from'), 'Seconds into the montage where the blocks start', 'start')}
        {f && !simple && numField('To', f.to, (v) => fit({ to: v }, 'Fit range', 'fit-to'), 'Seconds into the montage where the blocks end (empty: the end, following its length)', 'end')}
      </div>
      {f && (
        <div className="row wrap">
          <span className="hint">
            {range ? `${f.mode === 'scenes' ? 'One or more blocks per scene' : 'Blocks share'} ${sec(range.from)}–${sec(range.to)} s; refits when the montage changes.` : 'The range is empty.'}
          </span>
          <button className="small" hidden={simple} disabled={locked || !range} title={tip('Store these lengths on the blocks so they stay as they are when the montage changes')} onClick={() => set({ ...bakeFit(t, a, fps), fit: undefined }, 'Keep fitted timing')}>
            Keep this timing
          </button>
        </div>
      )}
      {report.hidden.length > 0 && (
        <p className="warn-text small">
          {report.hidden.length === 1 ? 'Block ' + (report.hidden[0] + 1) + ' doesn’t' : `${report.hidden.length.toLocaleString()} blocks don’t`} show before the end (nothing was removed).{' '}
          {canExtend && (
            <button className="small" disabled={locked} title={tip(f ? 'Let the range run to the end of the montage' : 'Let the text run to the end of the montage')} onClick={extend}>
              Extend
            </button>
          )}{' '}
          {!f && (
            <button className="small" disabled={locked} title={tip('Fit all blocks between the text’s start and the end of the montage')} onClick={() => fit({ mode: 'range', from: t.start || undefined }, 'Fit script')}>
              Fit them in
            </button>
          )}{' '}
          <button className="small" disabled={locked} title={tip('Delete the blocks that don’t show (undo brings them back)')} onClick={() => set(dropHiddenBlocks(t, a, fps), 'Drop blocks that don’t show')}>
            Drop them
          </button>
        </p>
      )}
      {report.short.length > 0 && (
        <p className="warn-text small">
          {report.short.length === 1 ? 'Block ' + (report.short[0] + 1) + ' shows' : `${report.short.length.toLocaleString()} blocks show`} too briefly to read at {t.reading || DEFAULT_READING} words a minute.
          {!f && !t.reading && (
            <>
              {' '}
              <button className="small" disabled={locked} title={tip('Give longer blocks enough time to read at this speed')} onClick={() => set({ reading: t.reading || DEFAULT_READING }, 'Reading speed')}>
                Use reading speed
              </button>
            </>
          )}
          {f && range && range.to < a.duration && (
            <>
              {' '}
              <button className="small" disabled={locked} title={tip('Let the range run to the end of the montage')} onClick={extend}>
                Extend
              </button>
            </>
          )}
        </p>
      )}
    </>
  )
}
