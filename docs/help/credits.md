# Credits and attribution

Some factory sounds and optional packs need a public credit under their licence (Creative Commons Attribution). This page is the credits list for that content. The in-app Credits screen will show the same rows when it ships.

## Use it

1. Open **Help** and open this **Credits** page (or About → Credits when the in-app list is available).
2. Read each row: author, title, licence link, and any changes we made (trim, resample, convert).
3. Keep this list with redistributed builds; do not strip attribution from packs that require it.

## Fixture examples (CC BY)

These rows are **examples for the credits format**. They are not a claim that the packs are installed in this build.

### Salamander Grand Piano (CC BY 3.0)

| | |
|---|---|
| Author | Alexander Holm — Salamander Grand Piano |
| Title | Salamander Grand Piano — C4v8.wav |
| Licence | [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/) |
| Credit | Salamander Grand Piano by Alexander Holm (CC BY 3.0) |
| Modifications | Trimmed · Resampled · Converted to FLAC |

### Meta Oculus Audio Pack (CC BY 4.0)

| | |
|---|---|
| Author | Meta — Meta Oculus Audio Pack |
| Title | Meta Oculus Audio Pack — whoosh_01.wav |
| Licence | [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Credit | Whoosh from Meta Oculus Audio Pack (CC BY 4.0) |
| Modifications | Trimmed · Resampled |

## Shortcuts

None dedicated yet. Command search will list **Credits** when the in-app screen is registered.

## Limits and troubleshooting

- Attribution-required content (CC BY) is blocked from packaging until the credits capability flag is on and this list can show author, title, licence link, and modifications.
- Own / CC0 / public-domain factory items do not need a credit row.
- This Markdown page is the credits surface until the in-app list lands; offline Help viewer integration is separate work.

## Interface levels

Same credits in every mode. Quick / Standard / Pro do not hide attribution.

## Evidence

FIL-ATTRIB-1: `docs/spec/ATTRIBUTION.md` mapping + fixture JSON; unit `test/attributionCredits.test.ts`; gate `npm run content:manifest-check -- --require-credits-capability` (fail without capability, pass with `creditsCapability: true`). No harness screenshot yet (no in-app Credits window).
