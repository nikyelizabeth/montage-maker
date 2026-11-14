# Arrangement edit groups

Link several audio tracks so move, trim, split, fade and delete apply to phase-aligned clips across the group in one undo step. This is experimental: turn on **Arrangement edit groups** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Arrangement edit groups** in Settings → Labs.
2. Select one clip on each track you want linked (for example kick, snare and overheads that share the same timeline start and length).
3. Open Music Studio → Arrangement → **More ▾** → **Link selected tracks**.
4. Edit any linked clip: drag to move or trim, press **S** to split at the playhead, or Delete to remove. Matching clips on the other linked tracks update together.
5. **Clear edit groups** removes the session links (membership is not saved with the project yet).

Music Inspector fade-in and fade-out fields (and Arrangement fade edits) apply the same lengths to every phase-aligned mate in one undo step when the tracks are linked.

## Shortcuts

No dedicated global shortcut. Linking is under Arrangement → More. Split remains **S** with the playhead inside the clip; Delete / Backspace removes the selection and its group mates.

## Limits

Only audio clips that share the same timeline start and length are treated as mates (typical multi-mic takes). Moving a clip to another track stays a single-clip edit. Phase-locked group quantize (shared transient slicing) is not in this Labs build. Membership is session-only until a later project-field task.
