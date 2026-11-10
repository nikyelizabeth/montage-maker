# SPEC — Accent-matched branding + profile picture

**Id:** DESIGN-accent-matched-branding-and-avatar-mockup  
**Release:** 1.6.10 (design only; no product code before/without a placed build task)  
**Agent:** cursor (Lane C)  
**Status:** design complete — awaiting manager SIGNOFF + build-task placement

## 1. Goals (owner 2026-11-09 23:10 / 23:12)

1. **Accent-matched branding** — optional re-tint of in-app brand wordmark, logo mark, and AI button from a gradient derived from the user’s accent. Shapes never change; tint only. Live update when accent changes. **Never** on login/sign-in (always default brand).
2. **Profile picture** — colour/initials, or photo from media library / PC file / project frame; circle crop + zoom/position; preview; remove/reset. Local profile data only; protected/encrypted profiles store the image under the same protection. Optional skippable step in new-profile setup.

## 2. Surfaces that stay default brand (binding)

| Surface | Brand treatment |
|---|---|
| Login / sign-in / lock | Always default pink→violet (`#FF4F9A` → `#9B7BFF`) |
| Exports / Preview canvas / rendered video | Never tinted by UI tokens or this option |
| Splash / installer | Default brand |
| Window / taskbar / A4 app icon | Default brand (packaged assets unchanged) |
| In-app bars (Home, studios) when option ON | Accent-derived gradient on mark + MIRAGE wordmark + AI button |
| In-app when option OFF / “Brand colours” | Default brand |

## 3. Settings UX

**Location:** Settings → Appearance (after Accent colour).

| Control | Behaviour |
|---|---|
| **Match logo and AI button to accent** | Checkbox / switch. |
| Default | **ON** when `appearance.custom` is set; **OFF** for named presets (Mirage pink, Purple, …) so stock accents keep the house brand unless the user opts in. |
| **Brand colours** | Always one click away: selecting it turns the option OFF and restores `--brand-a`/`--brand-b` to defaults immediately. |
| Live update | Changing accent (preset or custom) recomputes the derived pair while the option is ON; no restart. |

Proposed appearance field (build task):

```ts
/** When true, in-app brand mark / MIRAGE wordmark / AI button use accent-derived --brand-a/--brand-b. Login always ignores this. Absent = false for presets; UI defaults ON when saving a custom accent. */
matchBrandToAccent?: boolean
```

## 4. Colour derivation formula

### 4.1 Canonical brand (unchanged masters)

| Token / use | Value |
|---|---|
| `--brand-a` (pink stop) | `#FF4F9A` |
| `--brand-b` (violet stop) | `#9B7BFF` |
| Wordmark + AI fill/border | `linear-gradient(90deg, var(--brand-a), var(--brand-b))` |
| A1 Sharp Peaks mark SVG | `linearGradient` userSpaceOnUse `x1=4 y1=4 x2=60 y2=60` (≈45°), stops 0→a, 1→b |

Reference: `src/shared/designTokens.ts` `BRAND`, `BrandMark.tsx`, `.brand-wordmark-mirage` / `.ai-btn` in `styles.css`.

### 4.2 Hue-shift algorithm (same structure/angle/stops)

Work in **OKLCH** (perceptual). Fall back to HSL only if OKLCH is unavailable in a unit-test helper (product prefers OKLCH).

1. Let `A0 = OKLCH(#FF4F9A)`, `B0 = OKLCH(#9B7BFF)`.
2. Let `Δh = B0.h − A0.h` (shortest signed hue delta, degrees; expected ≈ **−79.5°**).
3. Let `S` = the effective accent fill hex for the current theme (`accentColors(...)` / `customColors(...)`).
4. Convert `S` → OKLCH `As`.
5. **Derived stops** (structure preserved: two stops, same L/C as brand masters, hues from accent):
   - `brand-a' = OKLCH(A0.L, A0.C, As.h)` then clip to sRGB gamut (reduce C until in-gamut).
   - `brand-b' = OKLCH(B0.L, B0.C, As.h + Δh)` then clip to sRGB.
6. Apply **fallback** (§4.3) before publish; then **contrast gate** (§4.4).
7. Set CSS `--brand-a` / `--brand-b` on the document (post-unlock windows only). Mark SVG gradient stops read the same variables (or mirrored computed colours).

**Shapes never change** — only stop colours. Angle and stop offsets stay exactly as today.

### 4.3 Grey / very-dark / very-light fallback

Before accepting `brand-a'`/`brand-b'`:

| Condition on accent `S` (any theme base) | Action |
|---|---|
| Chroma too low (near grey): OKLCH C &lt; **0.04** (≈ Graphite / desaturated) | Use **safe pair**: keep Δh; force `L` to brand masters; force `C` to `min(A0.C, max(0.08, As.C*3))` — if still grey, **fall back to default brand** |
| Very dark: relative luminance Y &lt; **0.08** | Mix accent toward white until Y ≥ 0.12, then derive; if still failing contrast gate → default brand |
| Very light: Y &gt; **0.85** | Mix toward black until Y ≤ 0.75, then derive; else default brand |
| Named accent **graphite** with option ON | Prefer default brand (documented exception) unless user custom is chromatic |

UI copy when falling back: short status under the control — “This accent is too grey/dark/light for a clear logo tint — using brand colours.” (behind `?` on small sizes per help-text rule; one line OK on first use).

### 4.4 Contrast rules (all themes)

Checked for every theme skin the product ships (Mirage, Studio, Hardware, Light, Gray, Pink) and both high-contrast variants.

| Use | Requirement |
|---|---|
| MIRAGE wordmark (clipped gradient text) on `--bg` and `--panel` | Each stop, treated as text colour vs surface, ≥ **4.5:1** **or** the composite mid-stop sample at 50% mix ≥ 4.5:1; if either stop fails, nudge that stop’s L toward the better contrast direction in 0.02 steps (max 12) then re-gate |
| AI button label (gradient text) on `--panel` | Same as wordmark |
| AI button border gradient visibility on `--panel` | At least one stop ≥ **3:1** vs panel |
| Mark stroke on `--bg` / `--panel` | Same as border (≥ **3:1** either stop) |
| **High contrast** (dark or light HC) | **No gradient** — both `--brand-a` and `--brand-b` set to the **same** solid: prefer accent fill if fill-vs-bg ≥ 4.5:1 and fill-vs-panel ≥ 3:1; else default `--brand-a` (`#FF4F9A`) adjusted only if needed for HC surfaces; wordmark/AI/mark use solid colour |
| Login / lock | Ignore derived colours entirely |

Unit tests (build task): pure function `deriveBrandGradient(accentHex, skin, highContrast) → { a, b, mode: 'gradient'|'solid'|'default' }` covered for 8 presets + custom samples + grey/black/white + every skin + HC.

## 5. Profile picture

### 5.1 Choices

| Source | When shown |
|---|---|
| **Colour / initials** | Always. Fill = current accent, or a picked colour (swatches + custom). Initials from display name (`initials()`). |
| **Media library** | When the unlocked profile has ≥1 image/video still eligible; else hide. |
| **File on this PC** | Always (open dialog; images only). |
| **Frame from a project** | When ≥1 openable project exists; else hide. |
| **Remove / reset** | Clears photo; returns to initials on accent (or name-hash hue if no accent override stored). |

New-profile setup (owner 23:12): same chooser; **hide empty sources** (library + project frame) when none exist; **Skip for now** keeps initials avatar; changeable later in profile settings.

### 5.2 Crop UI

- Circle mask preview (final avatar is circular in UI).
- Zoom slider + drag to position.
- Live preview of the circle at toolbar/Home sizes.
- Confirm writes downscaled bytes; Cancel discards.

### 5.3 Storage (security)

| Rule | Detail |
|---|---|
| Location | Profile data only — extend existing `VisibleEntry.avatar` (base64 PNG/JPEG) via `checkAvatar` / `setAvatar`. Nothing uploaded. |
| Cap (current contract) | **≤ 24 KB**, **≤ 128×128**, PNG or JPEG (`src/shared/profiles.ts`). Build task **keeps** this cap: picker downscales/compresses before write. |
| Protected / encrypted profiles | Avatar bytes live in the same registry/profile ciphertext as today (visible registry encrypted at rest when app encryption is on). No plaintext sidecar outside the profile store. |
| Hidden profiles | **No avatar** (existing rule: hidden entries never carry `avatar`). Setup step omitted for hidden. |
| Lock screen | May show avatar for **visible** tiles only (already); login brand mark stays default brand. |
| Derived from protected media | If the user picks a library item or project frame that is **protected**, decode only while unlocked; write the **downscaled avatar copy** into profile avatar storage (not a reference to protected media). Do not leave unencrypted temps; use existing staging wipe rules. |

Proposed optional preference (build): `avatarFill?: 'accent' | '#rrggbb'` for colour mode when no photo.

## 6. Out of scope / non-goals

- Redesigning login brand or A4 installer icon.
- Changing export colours.
- Raising avatar byte/side limits in this design (keep 24 KB / 128).
- Product implementation (separate proposed build task).

## 7. Mockup boards

See `INDEX.md`. Open the HTML files in a browser for SIGNOFF.

## 8. Codex decisions

1. **Preset accents default OFF** for match-brand; **custom default ON** — matches owner “default ON for custom accents” without forcing every preset user into tinted logos.
2. **OKLCH hue-shift preserving master L/C** — safest perceptual match to “same structure, hues shifted”.
3. **Graphite / low-chroma → default brand** — avoids muddy logos.
4. **HC → solid only** — owner rule.
5. **Reuse 24 KB / 128 avatar contract** — no security/policy change.
6. **Build-task draft under this folder** (Owns excludes `planning/replan/proposed-tasks/`); manager copies into proposed-tasks when placing.
