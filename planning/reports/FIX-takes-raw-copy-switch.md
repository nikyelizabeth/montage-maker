Task: FIX-takes-raw-copy-switch
Result: done

Changes: Finished inherited partial edits: bounded raw MMREC record encryption, SHA-256 verification and encrypted pending/encrypted/verified/switched migration journal; mapped take journals and protected recovery; scoped project take selection and profile-wide raw/managed-WAV migration; raw originals in encrypted notice/removal audit; per-job failures and pending-project notice. Encrypted mixes/recovery outputs retain a domain ownership manifest. Password/app-lock removal refuses to destroy an audio key. Project locks drain recording and close playback before dropping keys. Profile conversion preserves independently protected envelopes. Updated docs/SECURITY.md.

Commits: a2fce8b - 1.6.6 fix: FIX-takes-protection-copy-switch raw capture migration (Codex).

Checks: typecheck passed; full npm test 2167 passed, 1 skipped; build passed (existing dynamic import warnings). Focused migration/copy/recovery tests passed, including every durable state, the journal-switch/checkpoint crash gap, changed-original rejection, protected recovery after original removal, raw+exported WAV+derived migration and recursive isolated data/temp plaintext scan. Native 38/39: intermittent restart-position assertion (0 vs 5000); isolated engine rerun 5/5. Follow-up 3391j is queued immediately next, release gate remains closed pending that fix and QA.

In-app checks: codex-audio-profile-unlock.mjs 19/19 at 1280x800: locked independently protected envelope unchanged during profile encryption, encrypted pending list, unlock resumes migration, pending clears, keys retained, real protected mix decrypted to exact source samples, no plaintext WAV/partial, locked source refused and originals intact. Screenshot planning/app/shots/codex-audio-profile-unlock.png viewed. A repeated copy-switch UI harness hit initial startup timeout; retry in progress. The prior production task passed that UI flow 8/8 at 1280x800; no new claim is made for this rerun.

Codex decision: Keep domain passwords/locks while encrypted audio still exists rather than losing the only wrapped key; show the reason in UI. Register output ownership before opening encrypted sinks. Preserve all originals unless explicit verified removal succeeds. Retry same-domain raw migrations even when the take journal already switched, covering a crash before the final checkpoint. No feature flags were widened.

Deviations / open questions: Original protection implementation is complete across the three checkpoints; release remains gated by native follow-up and release QA. Damaged/unreadable originals remain intact with a migration failure notice rather than being guessed/rebuilt or deleted.

Follow-up: The copy-switch UI harness retry passed 8/8 at 1280x800; startup timeout was transient. Screenshot planning/app/shots/codex-audio-copy-switch-originals.png.

Manual checks needed: Physical recording feel and additional hardware remain release QA items.

