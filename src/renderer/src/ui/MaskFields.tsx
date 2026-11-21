import {
  cleanMasks,
  defaultBezierMask,
  defaultEllipseMask,
  defaultPolygonMask,
  defaultRectMask,
  MASK_EXPORT_NOTICE_KEYFRAMED,
  MASK_EXPORT_NOTICE_SHAPE,
  maskExportGaps,
  maskParamsOf,
  masksActive,
  type MaskShapeKind,
  type VectorMask
} from '../../../shared/montage/maskOps'
import { Notice } from './Display'

/**
 * Bounded Inspector chrome for LAY-masks (shared by Layers, Clip and Panel properties).
 * Vector shapes + garbage mattes — distinct from "Mask whole-frame overlays" panel exclusion.
 */
export function MaskFields({
  value,
  disabled,
  testId,
  kf,
  onChange
}: {
  value: VectorMask[] | undefined
  disabled?: boolean
  testId: string
  /** The holder's keyframes, so animated mask values can be flagged as preview-only. */
  kf?: unknown
  onChange: (next: VectorMask[] | undefined, label: string, coalesce?: string) => void
}): React.JSX.Element {
  const on = masksActive(value)
  const primary = on ? value![0]! : null
  const p = primary ? maskParamsOf(primary) : null
  const gaps = maskExportGaps(value, kf)

  const commit = (next: VectorMask[] | undefined, label: string, coalesce?: string): void => {
    onChange(next ? cleanMasks(next) : undefined, label, coalesce)
  }

  const patchPrimary = (patch: Partial<VectorMask>, label: string, coalesce?: string): void => {
    if (!primary) return
    const next = [{ ...primary, ...patch }, ...value!.slice(1)]
    commit(next, label, coalesce)
  }

  const addShape = (shape: MaskShapeKind): void => {
    const id = `m${Date.now().toString(36).slice(-4)}`
    const fresh =
      shape === 'ellipse'
        ? defaultEllipseMask(id)
        : shape === 'polygon'
          ? defaultPolygonMask(id)
          : shape === 'bezier'
            ? defaultBezierMask(id)
            : defaultRectMask(id)
    commit(on ? [...value!, fresh].slice(0, 16) : [fresh], `Add ${shape} mask`)
  }

  return (
    <div className="inspector-fieldset" data-testid={testId}>
      <label className="check" title="Shape masks on this picture (rectangle, ellipse, polygon, Bezier). Separate from cutting whole-frame overlays away over a panel.">
        <input
          type="checkbox"
          data-testid={`${testId}-enable`}
          checked={on}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.checked) commit([defaultRectMask('m0')], 'Vector mask on')
            else commit(undefined, 'Vector mask off')
          }}
        />{' '}
        Vector mask
      </label>
      {on && gaps.shape && (
        <Notice tone="warn" testId={`${testId}-export-shape`}>
          {MASK_EXPORT_NOTICE_SHAPE}
        </Notice>
      )}
      {on && gaps.keyframed && (
        <Notice tone="warn" testId={`${testId}-export-keyframed`}>
          {MASK_EXPORT_NOTICE_KEYFRAMED}
        </Notice>
      )}
      {on && primary && p && (
        <>
          <label className="field" title="Shape of the primary mask. Add more shapes with the buttons below.">
            <span>Shape</span>
            <select
              data-testid={`${testId}-shape`}
              value={primary.shape}
              disabled={disabled}
              aria-label="Mask shape"
              onChange={(e) => {
                const shape = e.target.value as MaskShapeKind
                const id = primary.id
                const next =
                  shape === 'ellipse'
                    ? defaultEllipseMask(id)
                    : shape === 'polygon'
                      ? defaultPolygonMask(id)
                      : shape === 'bezier'
                        ? defaultBezierMask(id)
                        : defaultRectMask(id)
                next.feather = primary.feather
                next.opacity = primary.opacity
                next.invert = primary.invert
                next.garbage = primary.garbage
                commit([next, ...value!.slice(1)], `Mask shape ${shape}`)
              }}
            >
              <option value="rect">Rectangle</option>
              <option value="ellipse">Ellipse</option>
              <option value="polygon">Polygon</option>
              <option value="bezier">Bezier</option>
            </select>
          </label>
          {(primary.shape === 'rect' || primary.shape === 'ellipse') && (
            <>
              <label className="field">
                <span>X</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={p.x}
                  disabled={disabled}
                  data-testid={`${testId}-x`}
                  aria-label="Mask X"
                  onChange={(e) => patchPrimary({ x: Number(e.target.value) }, 'Mask X', `${testId}:x`)}
                />
                <span className="muted small">{Math.round(p.x * 100)}%</span>
              </label>
              <label className="field">
                <span>Y</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={p.y}
                  disabled={disabled}
                  data-testid={`${testId}-y`}
                  aria-label="Mask Y"
                  onChange={(e) => patchPrimary({ y: Number(e.target.value) }, 'Mask Y', `${testId}:y`)}
                />
                <span className="muted small">{Math.round(p.y * 100)}%</span>
              </label>
              <label className="field">
                <span>Width</span>
                <input
                  type="range"
                  min={0.01}
                  max={1}
                  step={0.01}
                  value={p.w}
                  disabled={disabled}
                  data-testid={`${testId}-w`}
                  aria-label="Mask width"
                  onChange={(e) => patchPrimary({ w: Number(e.target.value) }, 'Mask width', `${testId}:w`)}
                />
                <span className="muted small">{Math.round(p.w * 100)}%</span>
              </label>
              <label className="field">
                <span>Height</span>
                <input
                  type="range"
                  min={0.01}
                  max={1}
                  step={0.01}
                  value={p.h}
                  disabled={disabled}
                  data-testid={`${testId}-h`}
                  aria-label="Mask height"
                  onChange={(e) => patchPrimary({ h: Number(e.target.value) }, 'Mask height', `${testId}:h`)}
                />
                <span className="muted small">{Math.round(p.h * 100)}%</span>
              </label>
            </>
          )}
          <label className="field" title="Soft edge width (0 = hard cut).">
            <span>Feather</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.feather}
              disabled={disabled}
              data-testid={`${testId}-feather`}
              aria-label="Mask feather"
              onChange={(e) => patchPrimary({ feather: Number(e.target.value) }, 'Mask feather', `${testId}:feather`)}
            />
            <span className="muted small">{Math.round(p.feather * 100)}%</span>
          </label>
          <label className="field" title="How strongly this mask affects alpha (0 = none, 100% = full).">
            <span>Opacity</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={p.opacity}
              disabled={disabled}
              data-testid={`${testId}-opacity`}
              aria-label="Mask opacity"
              onChange={(e) => patchPrimary({ opacity: Number(e.target.value) }, 'Mask opacity', `${testId}:opacity`)}
            />
            <span className="muted small">{Math.round(p.opacity * 100)}%</span>
          </label>
          <label className="check" title="Flip keep and drop areas.">
            <input
              type="checkbox"
              data-testid={`${testId}-invert`}
              checked={p.invert}
              disabled={disabled}
              onChange={(e) => patchPrimary({ invert: e.target.checked || undefined }, e.target.checked ? 'Mask invert on' : 'Mask invert off')}
            />{' '}
            Invert
          </label>
          <label className="check" title="Garbage matte: subtract this shape from coverage (same family as additive masks).">
            <input
              type="checkbox"
              data-testid={`${testId}-garbage`}
              checked={p.garbage}
              disabled={disabled}
              onChange={(e) =>
                patchPrimary({ garbage: e.target.checked || undefined }, e.target.checked ? 'Garbage matte on' : 'Garbage matte off')
              }
            />{' '}
            Garbage matte
          </label>
          <div className="row gap" data-testid={`${testId}-add`}>
            <button type="button" className="ghost small" disabled={disabled || (value?.length ?? 0) >= 16} onClick={() => addShape('rect')}>
              + Rect
            </button>
            <button type="button" className="ghost small" disabled={disabled || (value?.length ?? 0) >= 16} onClick={() => addShape('ellipse')}>
              + Ellipse
            </button>
            <button type="button" className="ghost small" disabled={disabled || (value?.length ?? 0) >= 16} onClick={() => addShape('polygon')}>
              + Polygon
            </button>
            <button type="button" className="ghost small" disabled={disabled || (value?.length ?? 0) >= 16} onClick={() => addShape('bezier')}>
              + Bezier
            </button>
          </div>
          {(value?.length ?? 0) > 1 && (
            <p className="muted small" data-testid={`${testId}-count`}>
              {value!.length} masks (primary shown; extras keep their stored shapes)
            </p>
          )}
        </>
      )}
    </div>
  )
}
