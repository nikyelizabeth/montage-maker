# src/shared/documents — contract

## Purpose

SA4 document/link model plus the Documents workspace bridge (DOC-workspace + DOC-script-math-maps + DOC-pdf): `text-document` / `script-document` bodies, `mind-map` boards, `math-document` LaTeX bodies, `pdf-document` annotate/form/visual-stamp bodies, additive project block, pure ops/undo, autosave drafts, safe viewers, sealed attachment refs. Board model (`board.ts`) is the mind-map body and stays shared with storyboard.

## Public entry points

| Module | Role |
|---|---|
| `model.ts` | `DocumentKind` (text/script/mind-map/math/pdf + studio kinds), `DocumentSet`, link validators |
| `projectDocuments.ts` | `ProjectDocumentsBlock`, `DOCUMENTS_FEATURE`, load/validate |
| `textDocument.ts` | TXT/Markdown/script body, find/replace, attachment refs |
| `scriptDocument.ts` | DC-1 line classification, scene list (Fountain-style heuristics) |
| `mathDocument.ts` | LaTeX body clean/validate |
| `mathRender.ts` | KaTeX (MIT) HTML render — never MathJax |
| `pdfDocument.ts` | PDF body (original/working base64, annotations, form values, visual stamps) |
| `pdfBake.ts` | pdf-lib (MIT) blank/inspect/bake — no PKI crypto sign |
| `ops.ts` | `applyDocumentOp` — undo labels for project history |
| `workspace.ts` | Tree/tabs/find UI state (pure) |
| `recovery.ts` | In-project recovery drafts (encrypted with protected projects) |
| `viewers.ts` | Safe view vs edit; KaTeX output only for math; PDF edit/view modes |
| `board.ts` | Board cards/links/`SealedRef` (mind-map + storyboard) |
| `timing.ts` | Timecode links (`[[tc:…]]` + SA4 `LinkMode`), outline, line lyric cues, speaking-time estimate (DOC-timing-outline); no second clock; no syllable timing |
| `graph.ts` | Wiki backlinks (`[[doc]]` / `[[doc#heading]]`), task checkboxes, cycle-safe wiki→AssetLink sync (DOC-graph-versions); profile-local index only |
| `versions.ts` | Per-document version snapshots + save/restore (DC-9); additive `versionHistory` on the project block |
| `chords.ts` | Section/chord tokens (`[[sec:…]]` / `[[chord:…]]`) → SA4 link to `music-arrangement` + marker sync plan via existing pads/scale lock (DOC-chord / MU-1 thin); no second harmonic engine; no RT waits |

## Dependencies

Pure shared only (notes cleaner). No Electron, Node I/O, or React. Persistence: project save/session path and (for boards) `src/main/boardStorage.ts`. Never a second editor store (no localStorage/IndexedDB for document authority).

## Invariants

- Additive optional `Project.documents`; legacy projects load without write.
- Stamp `documents-workspace` into `requires` when text/script/mind-map/math/pdf documents exist.
- Protected docs: attachment refs / board thumbnails are sealed hashes only; bodies (incl. PDF bytes) ride project encryption.
- PDF: original bytes preserved; visual stamp ≠ legal e-sign; form fill honest when AcroForm absent; no GPL PDF libs.
- Undo never crosses documents (`undoOwner` / per-op undo).
- Compatible ops bridge ≠ I07 / G-DOCS production editor adoption.
- Video ScriptDialog / captions stay separate; Documents script may reuse `splitScript` helpers only.
- Timecode links seek the existing preview/timeline clock only; Music Video `LyricsPanel` stays separate (Documents uses LRC lines in the body).
- Chord/section tokens reuse `scales` diatonic pads and `MusicSection.markers` only; Documents never waits on the audio thread.

## Tests

`node --import ./test/ts-hooks.mjs --test test/documentLinks.test.ts test/documentWorkspace.test.ts test/documentScriptMathMaps.test.ts test/documentTiming.test.ts test/documentGraphVersions.test.ts test/documentChord.test.ts test/documentPdf.test.ts`
