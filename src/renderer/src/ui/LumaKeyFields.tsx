import { cleanKey, DEFAULT_LUMA_KEY, keyActive, lumaParamsOf, type KeySpec } from '../../../shared/montage/keyOps'

/**
 * Bounded Inspector chrome for LAY-luma-key (shared by Layers, Clip and Panel properties).
 * Lives under ui/ so controls count against the shared library, not one-off allowlist debt.
 */
export function LumaKeyFields({
  value,
  disabled,
  testId,
  onChange
}: {
  value: KeySpec | undefined
  disabled?: boolean
  testId: string
  onChange: (next: KeySpec | undefined, label: string, coalesce?: string) => void
}): React.JSX.Element {
  const on = keyActive(value)
  const p = lumaParamsOf(value)
  const set = (patch: Partial<KeySpec> & { mode?: 'luma' }, label: string, coalesce?: string): void => {
    if (!on && patch.mode !== 'luma' && !('threshold' in patch || 'softness' in patch || 'invert' in patch)) {
      onChange(undefined, label, coalesce)
      return
    }
    const next = cleanKey({
      mode: 'luma',
      threshold: patch.threshold ?? p.threshold,
      softness: patch.softness ?? p.softness,
      invert: patch.invert ?? p.invert
    })
    onChange(next, label, coalesce)
  }
  return (
    <div className="inspector-fieldset" data-testid={testId}>
      <label className="check" title="Key out dark (or bright) areas by luminance. Same settings in preview and export. Full colour key is not in this build.">
        <input
          type="checkbox"
          data-testid={`${testId}-enable`}
          checked={on}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.checked) onChange(cleanKey({ mode: 'luma', ...DEFAULT_LUMA_KEY }) ?? { mode: 'luma' }, 'Luma key on')
            else onChange(undefined, 'Luma key off')
          }}
        />{' '}
        Luma key
      </label>
      {on && (
        <>
          <label className="field" title="Luminance level that keys out (0 = black, 1 = white). Softness widens the edge.">
            <span>Threshold</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.threshold}
              disabled={disabled}
              data-testid={`${testId}-threshold`}
              aria-label="Luma key threshold"
              onChange={(e) => set({ threshold: Number(e.target.value) }, 'Luma key threshold', `${testId}:threshold`)}
            />
            <span className="muted small">{Math.round(p.threshold * 100)}%</span>
          </label>
          <label className="field" title="Soft edge around the threshold (0 = hard cut).">
            <span>Softness</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.softness}
              disabled={disabled}
              data-testid={`${testId}-softness`}
              aria-label="Luma key softness"
              onChange={(e) => set({ softness: Number(e.target.value) }, 'Luma key softness', `${testId}:softness`)}
            />
            <span className="muted small">{Math.round(p.softness * 100)}%</span>
          </label>
          <label className="check" title="Key out bright areas instead of dark ones.">
            <input
              type="checkbox"
              data-testid={`${testId}-invert`}
              checked={p.invert}
              disabled={disabled}
              onChange={(e) => set({ invert: e.target.checked }, e.target.checked ? 'Luma key invert on' : 'Luma key invert off')}
            />{' '}
            Invert (key bright)
          </label>
        </>
      )}
    </div>
  )
}
