# Preset browser

One place to find **effect stacks**, **transition sets**, and **looks** saved for your profile (MO-FX / CX-4 first slice). Open it from **Tools › Preset browser…** or Command Search (**Ctrl K** → “Preset browser”).

Presets live in the sealed profile store from FX-W1 (encrypted when the profile is protected). Favourites and tags are remembered on this computer for browsing only — they do not change the preset file itself.

![Preset browser — Mirage](images/fx-preset-browser-mirage-1366x768.png)

## What you can do

| Action | Notes |
|---|---|
| Search | Filter by name, kind, tags, or preview text |
| Categories | All · Effects · Transitions · Looks · Favourites |
| Preview | Text summary of the stack, transitions, or look parts (no separate disk cache) |
| Apply to selection | One undo step — uses the same clip paths as Effects and Colour (filter stack, transition rule, or look apply). Never a second pipeline |
| Favourite / tags | Star a preset; add short tags for search |
| Import / Export | Share a single preset file. Import is untrusted (size-capped, schema-checked; executables refused). Conflicts ask before replace |
| Delete | Removes the preset from your profile store after confirm |

## Themes

The dialog is readable in every theme (Mirage, Light, High contrast, Studio, Hardware, Gray, Pink) at 1366×768.

![Preset browser — Light](images/fx-preset-browser-light-1366x768.png)

![Preset browser — High contrast](images/fx-preset-browser-hc-1366x768.png)

## Not in this browser yet

- **Image** and **Live** studio presets — hooks are registered; they appear when those cores ship (no fake studios).
- **Particles** and **brand kit** — not listed as available.
- Music insert / track presets and Colour inspector look lists keep their own stores; they are not re-owned here. Music or colour providers may register later without moving those stores.

## Related

- [Film look](film-look.md) — Grain, Soft glow, Vignette
- [Copy and paste look](copy-paste-look.md) — Paste Attributes
- [Colour correction](colour-correction.md) — grade parts used by look presets
