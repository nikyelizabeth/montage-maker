import { cleanAppearance, UI_SCALE_STEPS } from '../../../shared/appearance'
import type { UiPrefs } from '../../../shared/types'
import { Checkbox } from '../ui'

interface Props {
  ui: UiPrefs
  onChange: (ui: UiPrefs) => void
}

/** Settings > Accessibility: reduce motion (follows Windows by default) and UI scale 80-200%. Applied at once via the appearance. */
export function AccessibilitySettings({ ui, onChange }: Props): React.JSX.Element {
  const a = cleanAppearance(ui.appearance)
  const motion = a.reduceMotion === undefined ? 'system' : a.reduceMotion ? 'on' : 'off'
  const setMotion = (v: string): void => {
    const { reduceMotion: _r, ...rest } = a
    onChange({ ...ui, appearance: v === 'system' ? rest : { ...rest, reduceMotion: v === 'on' } })
  }
  const setScale = (pct: number): void => {
    const { uiScale: _s, ...rest } = a
    onChange({ ...ui, appearance: pct === 100 ? rest : { ...rest, uiScale: pct } })
  }
  return (
    <section data-testid="accessibility-settings" aria-labelledby="accessibility-title">
      <h3 id="accessibility-title">Accessibility</h3>
      <label className="field">
        <span>Reduce motion</span>
        <select data-testid="reduce-motion-pref" value={motion} title="Turns animations off. Follow Windows uses the Windows animation setting." onChange={(e) => setMotion(e.target.value)}>
          <option value="system">Follow Windows</option>
          <option value="on">Always reduce</option>
          <option value="off">Never reduce</option>
        </select>
      </label>
      <label className="field">
        <span>UI scale</span>
        <select data-testid="ui-scale-pref" value={a.uiScale ?? 100} title="Makes the whole app larger or smaller. Your video is not affected." onChange={(e) => setScale(Number(e.target.value))}>
          {UI_SCALE_STEPS.map((p) => (
            <option key={p} value={p}>
              {p}%
            </option>
          ))}
        </select>
      </label>
      <Checkbox
        className="check"
        testId="color-blind-pref"
        label="Colour-blind-safe track colours"
        checked={a.colorBlindTracks === true}
        onChange={(on) => {
          const { colorBlindTracks: _c, ...rest } = a
          onChange({ ...ui, appearance: on ? { ...rest, colorBlindTracks: true } : rest })
        }}
      />
      <Checkbox
        className="check"
        testId="high-contrast-pref"
        label="High contrast (dark themes)"
        checked={a.highContrast === true}
        onChange={(on) => {
          const { highContrast: _h, ...rest } = a
          onChange({ ...ui, appearance: on ? { ...rest, highContrast: true } : rest })
        }}
      />
      <Checkbox
        className="check"
        testId="plain-counter-pref"
        label="Plain counter font"
        checked={a.plainCounter === true}
        onChange={(on) => {
          const { plainCounter: _p, ...rest } = a
          onChange({ ...ui, appearance: on ? { ...rest, plainCounter: true } : rest })
        }}
      />
      <p className="hint">Each profile keeps its own choice. The Preview and your exports are never changed by these settings.</p>
    </section>
  )
}
