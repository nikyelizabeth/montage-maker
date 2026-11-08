# Interchangeable studios, one show file, and modes (owner request 2026-11-07 19:23 PT)

Owner: "convert and split/trim should be combined ... studios should be interchangeable ... lighting cues should be able to be added to the show file with music ... jump between studios, or concert mode, or just photo edit, or live stream mode combined with DJ ... help me plan this."
Builds on ARCHITECTURE-TARGET-2026-11-06.md (data engine part 1, PL-2 lazy loading, PL-3 open project format, EN-1 module boundaries, EN-3 versioning) and the studio registry from 3435f3. No production data migration without its own owner gate (G-DATA / G-MIGRATE).

## Part A - Media tools: Convert + Split/Trim in one place (1.6.10, task 3554i)
Today: ConvertView (732 lines) and SplitView (838 lines) are two separate windows that both open a file, pick a range or parts, and write files.
Target: one "Media tools" window with one drop zone and one queue.
- Steps on one screen: 1) drop files (or Send-to from Library/Player/Video), 2) optional cut (trim in/out, split points by marker / every N min / by size / by silence-chapters), 3) output (keep format = lossless stream copy when cuts land on keyframes, else convert with presets: MP4 H.264, H.265, ProRes, WebM, MP3/WAV/FLAC, GIF, extract audio, platform presets 9:16 / 1:1 / 16:9), 4) one queue with progress, retry, open folder.
- Smart default: if the user only trims, it says "No quality loss (fast)" or "Needs re-encode (cut is not on a keyframe) - snap to keyframe?".
- Batch: same trim/convert recipe over many files; save recipes as presets.
- Keep every existing feature and entry point: the Home "Convert" and "Split/Trim" cards and menu items open the same window on the right step (reachability test must pass; no feature removed). Click-count goal: trim+convert one file in <= 5 clicks.
- Boards: designs/concept/MediaToolsV1.png (Media tools) and ModesV1.png (mode picker + Concert show file).

## Part B - One project = the show file (long term)
Principle: a project ("show file") holds everything; studios are editors/views over the same data, not separate documents.
Show file contains (each part versioned, EN-3):
1. Media pool + library links (shared by all studios).
2. Song structure + tempo map: sections (intro/verse/chorus), BPM, key, time signature, setlist for multi-song shows.
3. Show timeline: one master timeline with typed cue tracks: Music, Video, Visuals (VJ), Lighting cues, Stage cues (sound/video/text), Camera/Live scene changes, Markers/notes. Any studio can add a cue to it; cues reference objects by stable ID (data engine part 1).
4. Per-studio documents inside the same file: DAW arrangement + mix, video edits, image documents, docs/sheets, lighting patch + programs, stage cue lists, DJ sets, Live scene collections.
5. Outputs: export presets, stream destinations, DMX universes, screens.
Rules: open/portable format (PL-3); encryption and hidden-profile rules apply to the whole file; an older Mirage opening a newer show keeps unknown sections untouched.

## Part C - Studios are interchangeable modules
- Studio contract (one interface every studio implements): id, accent, panels it registers, tools, Inspector content, Ctrl K commands, cue types it can create/play, what it reads/writes in the show file, capabilities it needs (GPU, audio device, DMX, network), and suspend/resume hooks.
- Studio host: switching studio keeps project, playhead, selection, undo history and transport running; a studio loads only when first opened (PL-2: photo-only never starts the DAW/plugins/Live engine).
- Shared transport + clock: one master clock (time + bar/beat) that every studio follows; sync in/out later (MIDI clock, MTC/LTC timecode, Ableton Link only if licence-compatible).
- Cross-studio actions: Send-to and drag (Ctrl K), linked edits (open a video frame in Image, edit, it updates in the timeline), "open this cue in its studio".

## Part D - Modes = saved combinations of studios (workspace presets on top of Part C)
A mode picks which studios are active, the layout, which clock is master and which outputs are on. Users can make their own. Built-in modes:
| Mode | Studios together | Typical use |
|---|---|---|
| Quick photo edit | Image only | fast edit, nothing else loads |
| Quick media fix | Media tools only | trim / convert / split |
| Music production | Music (+ Documents for lyrics) | write, record, mix, master |
| Music video | Combined (Music + Video) | edit to the song |
| Live stream | Live (+ Browser chat, Replay) | stream / record show |
| DJ stream | DJ + Live (+ Visuals) | DJ set streamed with visuals and camera |
| Concert | Music/DJ + Lighting + Visuals + Live | band or DJ show: song sections drive lights and visuals, stream/record |
| Theatre | Stage + Lighting + Music + Video projection | GO-driven show control |
| Podcast | Music (voice chain) + Video + Live | record, edit, publish |
| Writing & planning | Documents + Sheets | scripts, lyrics, budgets, schedules |
- Home keeps its current look and layout (HomeV2 -> HomeV6): greeting, Continue, Create cards (Music, Combined, Video, Live, Image, Document), recent projects, sidebar. Modes are ADDED, not a replacement: a "Start in a mode" chip row next to Create, and "All modes" opens the Modes sheet (ModesV1.png). Documents stays a Create card and also gets a "Writing & planning" mode (Documents + Sheets). Owner 2026-11-07 19:30 PT: "make sure home ui also still looks similar to previous ui home page and documents still there".
- Recent projects reopen in their last mode.
- Concert example: tempo/sections come from Music or DJ; lighting looks and VJ columns are assigned per section; Stage-style GO list optional; Live switches cameras on cues; everything is saved in one show file.

## Phasing (fits existing releases; no big-bang rewrite)
1. 1.6.10: Media tools merge (3554i). Studio contract + show file spec as PLANNING ONLY (3554j, docs + interface types, no behaviour change).
2. 1.6.12: song structure + tempo map at project level (already part of Combined), cue track v1 (typed markers on the shared timeline), Send-to foundation (already planned), studio contract adopted by Video/Music/Combined/Documents/Browser/Player.
3. 1.6.13: data engine - show file sections inside the operation-based model; migration only through gate G-MIGRATE with recovery tests.
4. 1.7.0: Live studio built on the contract; modes v1 (Live stream, DJ stream once DJ exists); shared clock v1.
5. 1.8.x: Image, Sheets, Stage, Lighting, DJ each plug into the show file and cue tracks; Concert and Theatre modes when Lighting + Stage land; timecode sync.

## Decisions for the owner (defaults used unless changed)
- Name: "Project" in the UI, "show file" as the concept (default) - or call it "Show" everywhere.
- One file extension for everything (default: yes, .mirage) vs separate files per studio linked together.
- Home: DECIDED by owner 19:30 PT - Home keeps its layout; modes are an added chip row + "All modes" sheet, not a new start page.
