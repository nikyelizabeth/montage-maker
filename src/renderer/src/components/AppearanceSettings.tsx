import { useState } from 'react'
import { DAW_STYLES, DAW_STYLE_LABEL, ACCENTS, ACCENT_COLORS, ACCENT_LABEL, THEME_LABEL, THEME_MODES, SKIN_SURFACES, themePreviewSkins, checkCustomAccent, cleanAppearance, type AccentName } from '../../../shared/appearance'
import { deriveBrandGradient } from '../../../shared/brandDerive'
import { resolveSkin } from '../../../shared/appearance'
import type { UiPrefs } from '../../../shared/types'
import { resolvedTheme } from '../appearance'

interface Props {
  ui: UiPrefs
  onChange: (ui: UiPrefs) => void
}

/**
 * Settings > Appearance (UI-1): theme and accent. The change shows at once in every window, no restart. The accent colours
 * selected / active / focus / progress parts only; the Preview and exports never use it.
 */
export function AppearanceSettings({ ui, onChange }: Props): React.JSX.Element {
  const a = cleanAppearance(ui.appearance)
  const [problem, setProblem] = useState<string | null>(null)
  const [draft, setDraft] = useState(a.custom ?? '#3366cc') // design-check-allow: default of the user-picked custom accent (saved data)
  const theme = resolvedTheme()
  const set = (patch: Partial<typeof a>): void => onChange({ ...ui, appearance: { ...a, ...patch } })
  const pickPreset = (accent: AccentName): void => {
    setProblem(null)
    const { custom: _custom, ...rest } = a
    onChange({ ...ui, appearance: { ...rest, accent } })
  }
  const tryCustom = (hex: string): void => {
    setDraft(hex)
    const r = checkCustomAccent(hex.toLowerCase())
    if (r.ok) {
      setProblem(null)
      // A first custom colour turns the brand match on; later picks keep the user's choice.
      set({ custom: hex.toLowerCase(), ...(a.custom ? {} : { matchBrandToAccent: true }) })
    } else setProblem(r.reason ?? 'This colour cannot be used.')
  }
  const brandFallback =
    a.matchBrandToAccent && !a.highContrast && deriveBrandGradient(a.custom ? { custom: a.custom } : a.accent, resolveSkin(a.theme, theme === 'dark'), false).mode === 'default'
      ? 'This accent is too grey, dark or light for a clear logo tint, so the brand colours are used.'
      : null
  return (
    <section data-testid="appearance-settings" aria-label="Appearance">
      <div className="field">
        <span id="theme-preview-label">Theme</span>
        <span
          className="theme-previews"
          role="radiogroup"
          aria-labelledby="theme-preview-label"
          data-testid="theme-previews"
          title="Light or dark colours for the whole app. Follow system switches when Windows does, without restarting."
        >
          {THEME_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={a.theme === m}
              data-theme-preview={m}
              className={`theme-preview${a.theme === m ? ' on' : ''}`}
              title={THEME_LABEL[m]}
              onClick={() => set({ theme: m })}>
              <span className="theme-preview-swatch">
                {themePreviewSkins(m).map((s) => (
                  <span key={s} className="theme-preview-half" style={{ background: SKIN_SURFACES[s].bg, borderColor: SKIN_SURFACES[s].border }}>
                    <span className="theme-preview-panel" style={{ background: SKIN_SURFACES[s].panel, borderColor: SKIN_SURFACES[s].border }}>
                      <span style={{ background: SKIN_SURFACES[s].text }} />
                      <span style={{ background: SKIN_SURFACES[s].muted }} />
                    </span>
                  </span>
                ))}
              </span>
              <span className="theme-preview-name">{THEME_LABEL[m]}</span>
            </button>
          ))}
        </span>
      </div>
      <label className="field">
        <span>Music surfaces</span>
        <select
          data-testid="daw-style-pref"
          value={a.daw ?? 'mirage'}
          title="How the music workspace layers its panels. Only colours change; nothing is hidden."
          onChange={(e) => {
            const { daw: _daw, ...rest } = a
            onChange({ ...ui, appearance: e.target.value === 'mirage' ? rest : { ...rest, daw: e.target.value as 'studio' | 'hardware' } })
          }}>
          {DAW_STYLES.map((m) => (
            <option key={m} value={m}>
              {DAW_STYLE_LABEL[m]}
            </option>
          ))}
        </select>
      </label>
      <div className="field">
        <span id="accent-label">Accent colour</span>
        <span className="accent-swatches" role="radiogroup" aria-labelledby="accent-label" data-testid="accent-swatches">
          {ACCENTS.map((n) => {
            const on = !a.custom && a.accent === n
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={ACCENT_LABEL[n]}
                data-accent={n}
                className={`accent-swatch${on ? ' on' : ''}`}
                style={{ background: ACCENT_COLORS[theme][n].accent }}
                title={ACCENT_LABEL[n]}
                onClick={() => pickPreset(n)}
              />
            )
          })}
        </span>
      </div>
      <div className="field">
        <span>Your own colour</span>
        <span className="inline">
          <input type="color" aria-label="Custom accent colour" data-testid="accent-custom" value={draft} title="Pick a colour of your own. It is only used if it is easy to see and read in both themes." onChange={(e) => tryCustom(e.target.value)} />{' '}
          <span className={`accent-custom-state${a.custom ? ' on' : ''}`}>{a.custom ? `In use: ${a.custom}` : 'Not in use'}</span>{' '}
          <button disabled={!a.custom} title="Go back to the accent colour chosen above" onClick={() => pickPreset(a.accent)}>
            Use a preset
          </button>
        </span>
      </div>
      <div className="field">
        <span id="brand-match-label">Logo and AI button</span>
        <span className="inline">
          <label>
            <input
              type="checkbox"
              data-testid="brand-match"
              checked={!!a.matchBrandToAccent}
              onChange={(e) => {
                const { matchBrandToAccent: _m, ...rest } = a
                onChange({ ...ui, appearance: e.target.checked ? { ...rest, matchBrandToAccent: true } : rest })
              }}
            />{' '}
            Match logo and AI button to accent
          </label>{' '}
          <button
            type="button"
            data-testid="brand-colours-reset"
            disabled={!a.matchBrandToAccent}
            title="Use the Montage Mirage pink and violet again"
            onClick={() => {
              const { matchBrandToAccent: _m, ...rest } = a
              onChange({ ...ui, appearance: rest })
            }}>
            Brand colours
          </button>
        </span>
      </div>
      {brandFallback && (
        <p className="hint" data-testid="brand-fallback">
          {brandFallback}
        </p>
      )}
      {problem && (
        <p className="hint accent-problem" role="alert" data-testid="accent-problem">
          {problem}
        </p>
      )}
      <p className="hint">The accent colours what is selected or active and the keyboard focus. The Preview and your exports are never tinted by it. Each profile keeps its own choice; before you sign in the app looks neutral.</p>
    </section>
  )
}
