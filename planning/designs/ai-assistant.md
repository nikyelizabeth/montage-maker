# Design notes: AI assistant and media indexing (later phase, not started)

Status: product owner's requirements, 2026-11-01. To become a full design + senior review before building. Order: after Phase D and user profiles; media indexing may come first because it's useful on its own.

## Principles
- **Local first:** models run on the user's PC (llama.cpp-class runtime for language, a small vision model for media) in a separate process; downloaded on demand with integrity checks; GPU when available, CPU fallback. Optional cloud models only with the user's own key or paid credits, off by default, asking before anything is sent; media never sent without explicit permission.
- **Operation layer:** the assistant only acts through typed, validated operations with a preview of changes and one undo step each; it has no file-system or privileged IPC access. Protected/locked content is invisible unless unlocked and allowed.
- Modes: **Ask** (help and project Q&A), **Suggest** (plan to approve item by item), **Edit** (apply approved changes).

## Media indexing (product owner: important)
- Every item added to the Library or a project is **indexed automatically in the background** (the existing preparation queue): content tags (scene, objects, setting, time of day, colours, people present without identifying anyone by default), quality signals (blur, exposure, resolution, duration, motion), near-duplicates, and a semantic embedding for search. New items are indexed as they arrive; existing Libraries are indexed gradually.
- **Search by meaning:** "sunset at the beach", "dark clips", "group photos", combined with existing filters.
- **Automatic sorting:** smart collections that update themselves (e.g. "Beach", "Night", "Portraits", "Best quality"), plus suggestions to file items into folders, applied only when the user accepts (or a per-Library "sort new items automatically" option).
- Optional face grouping is a separate, off-by-default choice with its own explanation (sensitive).
- Protected media: indexed only into the encrypted index of its area; nothing about it appears while locked.

## Display names (titles)
- Users can add or change display names of files at any time (Library titles exist since A6/C2), one at a time or in bulk.
- The assistant can **suggest titles** from the index ("Beach sunset, Oct 2024"), applied after review, never silently. File names on disk are not changed unless the user explicitly asks to rename files.

## Guided creation
- "Here's my media, make it about 10 minutes" (+ optional style, music, panels, pacing, intro/outro): the assistant builds a plan (scenes, layouts, panel sources, durations, transitions, texts, backgrounds), shows it, and generates the montage through the operation layer.
- Iterate in conversation: "make the intro longer", "more fast cuts in the middle", "use only the best-quality beach shots in panel 2", "add a title at 1:30"; each change previewed and undoable.
- Help with the final creation: checks before export (missing media, pacing, loudness, text overlapping faces), export settings for the target (YouTube, phone, TV), and estimates.

## Rough scale
Operation layer 6–9k lines; local runtime + model manager 3–4k; Ask 2–3k; Suggest/Edit + guided creation 6–9k; media indexing, search, smart collections, title suggestions 5–8k; cloud/consent 2–3k. Total ~25–35k lines.
