# Help writing guide

Write to the creator in plain language. Lead with what they can finish, then short actual steps. Use labels and shortcuts from the current command registry. State source-vs-copy/live-link outcomes, save/undo scope and protection limits before a risky action. Never say an unfinished feature works, promise secure SSD erasure, legal compliance or untested platform support.

Each page uses: what it does; how to use it; shortcuts; limits; troubleshooting; Quick/Standard/Pro notes; evidence/release and real screenshot. Link related tasks/help and describe unsupported states. Three-level UI is still planned: do not invent controls for a level that is not implemented. Avoid machine/build details unless they help a user solve the problem. User-facing labels say Private Browsing / Private window.

Screenshots come from the isolated app-check harness with fixture content only, never mock-ups or real user media/names. Caption current app version/state, including error/refusal examples. A screenshot of a backend/model is not UI evidence. Update images when behavior changes and keep paths relative. A page without current evidence is partial coverage and must be reported.

Use translatable short sentences/headings and stable link ids; follow PQ-3 catalogue rules when help is integrated. Keyboard actions must have an accessible equivalent. Explain errors and safe recovery before suggesting deletion; retain originals and recovered takes by default.

Template:

```markdown
# Feature name
What it does in the current app.

## Use it
1. Exact working action.
2. Verify outcome and save.

## Shortcuts
Current registered actions only; say none if no dedicated shortcut.

## Limits and troubleshooting
Known unavailable behavior, protection/platform limits and safe next steps.

## Interface levels
Describe current modes honestly; hidden advanced data is never discarded.

## Evidence
Release/check name/date and real harness image with caption.
```
