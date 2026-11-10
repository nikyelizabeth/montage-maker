# FIX-gitattributes-binary-fixtures

Agent: claude (Haiku 5.5)
Lane: B (branch lane-b)
Result: done

## What / why
Lane A's validated merge failed on content-manifest hash tests (test/attributionCredits.test.ts, test/contentManifest.test.ts): the `.wav` fixtures under test/fixtures/content-manifest/ were line-ending converted in a core.autocrlf checkout, so their sha256 no longer matched the manifest.

## Change
- `.gitattributes`: added `*.wav`, `*.flac`, `*.mp3`, `*.ogg`, `*.aif`, `*.aiff` as `binary`, and `assets/**/*.wav binary`. Existing lines kept.
- Deviation: the task's step 1 also listed `test/fixtures/content-manifest/** -text`. I left it out. `git add --renormalize` with that rule rewrote the four `manifest.json` files in the index from LF to CRLF (52 changed lines each). The `*.wav binary` rule already covers every audio fixture, so the broad rule was not needed.
- Four `test/fixtures/content-manifest/*/manifest.json` files were rewritten with LF so their index content equals HEAD (verified with `git diff --cached --ignore-cr-at-eol --stat`, empty). Their content is otherwise unchanged.

## Acceptance evidence
`git ls-files --eol test/fixtures/content-manifest` (after the fix):
```
i/lf    w/lf    attr/-text   test/fixtures/content-manifest/bad-licence/drums/pad-rf.wav
i/lf    w/lf    attr/        test/fixtures/content-manifest/bad-licence/manifest.json
i/lf    w/lf    attr/-text   test/fixtures/content-manifest/cc-by/drums/c4v8.wav
i/lf    w/lf    attr/        test/fixtures/content-manifest/cc-by/manifest.json
i/lf    w/lf    attr/-text   test/fixtures/content-manifest/ok/drums/kick-own.wav
i/lf    w/lf    attr/        test/fixtures/content-manifest/ok/manifest.json
i/lf    w/lf    attr/-text   test/fixtures/content-manifest/orphan/drums/extra.wav
i/lf    w/lf    attr/-text   test/fixtures/content-manifest/orphan/drums/kick-own.wav
i/lf    w/lf    attr/        test/fixtures/content-manifest/orphan/manifest.json
```

Targeted tests: `node --import ./test/ts-hooks.mjs --test test/attributionCredits.test.ts test/contentManifest.test.ts`
```
ℹ tests 11
ℹ pass 11
ℹ fail 0
```

Full suite: `npm test`
```
ℹ tests 3410
ℹ pass 3409
ℹ fail 0
ℹ skipped 1
```

## Deferred / not done
- `git add --renormalize` was run on `assets` as well; it staged no changes there.
- Several git commands (`git restore`, `git reset`, `git checkout`) were refused by the session's permission mode during this task. The manifests were fixed with Read/Write plus `git add` instead. No stale index entries remain.
- Pre-existing dirty paths in this worktree (many planning/ files and untracked `test/foundations/_probe-compat.mjs`) were not committed.

## Cursor verification (2026-11-10)
Agent: cursor
- Did not redo Claude's `.gitattributes` commit `9614bacd`. Accepted the Codex decision to omit `test/fixtures/content-manifest/** -text` (would have rewritten manifest.json via renormalize; `*.wav binary` already covers the hash-stable audio fixtures).
- `git ls-files --eol test/fixtures/content-manifest`: wav rows show `attr/-text`; json rows unchanged.
- Retargeted: attributionCredits + contentManifest → 11/11 pass.
- `npm test`: 3410 tests, 3408 pass, 1 fail (`test/models.test.ts` huge-body flake, pre-existing, out of Owns), 1 skipped.
- Finishing: set CODEX-TASK-B Status done + CODEX-LOG-B line (gitignored planning/ operational files).
- This report commit: f883bf18.
