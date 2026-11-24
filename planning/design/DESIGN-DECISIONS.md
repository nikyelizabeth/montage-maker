# Design decisions log (UX philosophy, owner 2026-11-08)

Every meaningful deviation from an approved board, and every Flexible-tier UX change, gets one entry. Newest first. Protected-tier items are never changed here; Approval-required items go to planning/design/OWNER-PROPOSALS.md instead.

## 2026-11-23 Music — Owner lower-panel tab fixes (OWNER-ui-fixes-music-lower-panel)
- Task: OWNER-ui-fixes-music-lower-panel (owner feedback 2026-11-23 screenshots 9–14)
- Decision (Clip vs Song): Clip and Song are separate lower-panel tab bodies. Clip shows the selected audio clip (or MIDI notes) or a shared EmptyState (“Select a clip”); Song shows SongBody only. The InspectorShell General overview that only linked to Song is not used on either tab.
- Decision (padding): one `LowerPanelBody` wrapper (`padding: var(--space-3) var(--space-4)`, min 12px type) wraps every lower-panel tab so content never sits flush on the left edge.
- Decision (empty states): Session / Drum (no pattern) / Clip (no selection) / MIDI Editor (no notes) use the shared `EmptyState` component with title + one line (+ primary action where it maps to an existing control).
- Decision (MIDI Editor): long help and controller explanations move into (i) Popovers; note list and controller `<details>` stay closed by default so the piano roll keeps height.
- Decision (Keyboard): Keys/Pads/Chords and related mode groups use SegmentedControl with small labels; Hold / Computer keys / Latch use Switch (tool vs toggle).
- Decision (Drum Rack): step rows are a width-filling CSS grid (`--drum-steps`); keyboard help in an (i) popover; pattern playback is a neutral Notice (not clickable unfinished UI).
- Evidence: test/ownerUiFixesMusicLowerPanel.test.tsx; harness paused (NO-APP-HARNESS).

## 2026-11-23 Music — Owner Mixer / Music Video UI fixes (OWNER-ui-fixes-mixer-studio)
- Task: OWNER-ui-fixes-mixer-studio (owner feedback 2026-11-23 Mixer + Music Video screenshots)
- Decision (View overflow): replace the bare `⋯` next to Narrow/wide with a labelled **View ▾** DetailsMenu summary (≥12px type, ≥24px hit, marker hidden). Items stay fader height / fader top / strip width or channel list — not folded into More (More already holds Customize / clipboard).
- Decision (Snapshots / More): keep labelled menu buttons; hide the native `<details>` marker so only one caret shows (owner shot had triangle + ▾ stacked). Stereo field with no reading reads **Field: none** (not the placeholder-looking "Field —").
- Decision (CONSOLE): Mixing / Recording / Mastering / Live use shared **SegmentedControl** (borders + selected state); Vocal and later consoles stay under More ▾ (later ones disabled with reason).
- Decision (Advanced tools): Advanced Music Video mounts the same **HeaderToolRow** (Save / Import / Text / Effects / Mixer…) as Quick on the studio bar; tools that do not fit go into the bar’s More (same overflow path as Quick). Same place, shared component — no alternate spot.
- Decision (Tools layout, shot 8): Monitoring / Mastering tools cards use `grid-column: 1 / -1` so they start at the left and never float mid-row with empty space; Loudness history and Master chain get honest empty-state copy. Reference comparison vs Reference match stay separate (merge = DESIGN 2170b31).
- Decision (status colour): Music studio `Audio: ready…` uses `--ok` instead of `--accent-2` so ready does not read as a warning.
- Not done here (manager follow-ups): Tools module undock/resize redesign (2170b31); FPS/GPU/CPU/LAT OSD is external (not in-app); timeline control-row 12px grouping and track group header size (Music Video timeline, larger than this patch); preview GIF letterbox confirm.
- Evidence: test/ownerUiFixesMixerStudio.test.tsx; planning/reports/OWNER-ui-fixes-mixer-studio.md (harness paused)

## 2026-11-23 Music — Mixer V3 reference comparison + sidechain entry (MIX-v3-ref-sidechain)
- Task: MIX-v3-ref-sidechain (MixerV3-mastering.png REFERENCE COMPARISON card, MixerV3-inspector.png ROUTING "Sidechain…"; Top-30 items 23, 29)
- Decision: REFERENCE COMPARISON card on the Mastering console after LOUDNESS HISTORY: Ref A pill + Match LUFS / Width / Tone, from what Reference match really measured (profiles lifted to a memory-only store tied to the open document, shared with the Tools panel). Buttons are disabled with the missing step until reference AND mix are measured; enabled ones open Reference match (moves apply there as one undo step). The board's spec line "layout only in concept" is not built (help text rule); a short measured readout line replaces it.
- Decision (honest A/B): reference playback is not built, so the console's former **Mix / Reference** button (it toggled a compare state that changes no audio) is now **A/B**, disabled with the reason. The Tools panel's existing Mix/Reference level-match control is unchanged.
- Decision: the board's channel inspector (Effects / EQ / Dynamics / Sends / Routing tabs) does not exist yet; the sidechain entry goes into the existing Music **Inspector** track section (always available beside the arrangement, works without the mixer mounted) as an inline **Sidechain · Compressor** key picker driving the existing `keyFrom` (same data and undo label as the effect editor's Key source). Disabled with the reason when the track has no compressor/gate. Several keys / key buses stay in the effect editor (Phase 2 routing).
- Evidence: test/mixerV3RefSidechain.test.tsx; planning/reports/MIX-v3-ref-sidechain.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 stereo field chip, Bass mono, fullscreen mixer (MIX-v3-stereo-focus)
- Task: MIX-v3-stereo-focus (MixerV3.png mon-bar, MixerV3-live.png focus banner; Top-30 items 20, 21 = owner 281/291/294, 311/312)
- Decision: **Field** chip at the right end of the monitoring bar = master phase correlation + balance from the engine's `loudness.scopes` (read only; "Field —" without a reading; red out of phase, amber wide). Click opens Tools (full scopes). The board's right-end readout area is used; LUFS/TP stays in the LUFS card (not duplicated).
- Decision (honest UI): **Bass mono** is on the mon-bar after Mono but **disabled with the reason**: the engine has no crossover/low-mono DSP (none in native/ or shared/music). No fake toggle, no project field. Real DSP = Phase 2 / engine task.
- Decision: **Fullscreen mixer** = the Mix page fills the window below the header row with the menus (`position: fixed`, view state, memory only). Never OS fullscreen (taskbar-safe rule: the window stays in the work area; menu row rule kept). On the focus banner's right end (board) + held Ctrl K `music.mixerFullscreen` (any workspace). Outside Live the banner shows "Fullscreen" so there is always a visible exit. Esc order: fullscreen → mix focus. Leaving the Mix page ends it.
- Decision: banner text now "… · Esc exits · audio unchanged" (board wording), still naming what is actually hidden (Add row / studio bars) rather than the board's generic "Unrelated chrome hidden".
- Not undoable by design: nothing here changes the project (chip read-only, Bass mono disabled, fullscreen view-only).
- Evidence: test/mixerV3StereoFocus.test.tsx; planning/reports/MIX-v3-stereo-focus.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 folders + folder meter, group badges + Groups overview (MIX-v3-folders-groups)
- Task: MIX-v3-folders-groups (MixerV3.png, MixerV3-live.png; Top-30 items 18, 19 = owner 266/270, 297/310)
- Decision: folders already existed in the model (`folder` track, `parent`; folder mute / solo reach members in the engine) but showed as a "saved track" placeholder. Now a real **folder strip**: name, FOLDER · n tracks, Collapse / Expand, a tall **combined meter** = the loudest member peak from the engine's per-track reports (a folder has no audio path; never an invented sum), M / S, menu (Hide, Ungroup folder).
- Decision (honest UI): the board's folder dB (-6.0 dB) is drawn as the meter's **peak hold readout**, not a volume: folder-level volume (owner 268) has no engine path, so no folder fader is drawn.
- Decision: **Folder from selected** (Add row + Ctrl K) = one `batch` (addTrack folder at the first picked track's place, folder keeps the picks' common parent, picks parented). Picks with different parents are refused rather than pulled out of a group. **Ungroup** = members move up one level + folder removed, one batch; refused while the folder is muted or soloed (would change what plays). Instrument/MIDI tracks cannot be parented by the model yet: refused with that reason.
- Decision: **group badges** (board D / V / M) = the group bus the strip's output goes to (outlined in the bus colour) + every VCA controlling it incl. parent VCAs (dashed; VCA colour when set), max 2 + "+n", full names on hover. Folders are not badges (their strip sits next to the members).
- Decision: **Groups overview** = a read-only panel in the Tools dock after Routing (no dock tab row yet, same as Routing): group buses with routed tracks, VCAs with controlled tracks (nested VCAs indented = hierarchy), folders with members. Actions are view-only: **Select** (mixer selection → move faders together), **Highlight** (buses / folders; the existing routing highlight). Group-level insert bypass, sends, pan linking, nested-VCA editing (Phase 2) are not drawn at all.
- Decision: commands `music.mixerFolderFromSelection`, `music.mixerUngroupFolder`, `music.mixerGroupOverview` held (Tools, no shortcut, not exposed). Help: docs/help/music/mixer-views.md (+ basics.md wording).
- Evidence: test/mixerV3FoldersGroups.test.tsx; planning/reports/MIX-v3-folders-groups.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 Routing overview graph + bus highlight (MIX-v3-routing-dock)
- Task: MIX-v3-routing-dock (MixerV3-ultrawide.png, MixerV3-inspector.png, MixerV3.png; Top-30 item 16)
- Decision: the board's dock **Routing** tab becomes a **Routing overview** panel inside the existing Tools dock (there is no dock tab row yet; Tools already holds Monitoring / Meters / Mastering / Metronome / Tuner). Docked, undocked and closed modes all keep it mounted so its Ctrl K commands work.
- Decision: the graph is per-track, not the board's 4 summary boxes (Tracks / Buses / FX / Master / Out): every node and line is a real route from the project (output targets, sends to returns); a dangling output/send draws nothing. Out (hardware output) is not drawn — the mixer has no hardware-output node to read. Read-only: routes are still changed on each strip, so the graph has no drag-to-route (board item 58 stays MIX-v3.1-routing).
- Decision: highlight targets = groups, returns and folders (board "HIGHLIGHT · FOLDERS": Reverb bus / Drums folder). Feeders = every track whose signal reaches the bus (outputs + sends, through other buses); folder = nested members. Glow uses --accent / --accent-2 box-shadow on strips; view state in memory only (no project, no undo). "Group overview" chip not built (no group-overview feature).
- Decision: ultrawide (≥ 2560 px) = wide dock: the routing panel spans 3 Tools columns, the graph draws 1.5× (larger labels), the docked Tools body may grow to min(36vh, 520px). A true right-side 520 px dock column (board) is a larger layout change kept for MIX-v3.1 (dock IA).
- Decision: commands `music.routingOverview`, `music.routingHighlightClear` held (Tools, no shortcut, not exposed to automation). Help added to docs/help/music/mixer-views.md (mixer page; Owns says "only when named" — a feature is not done without help, safest is to document it).
- Evidence: test/mixerV3RoutingDock.test.tsx; planning/reports/MIX-v3-routing-dock.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 Pk/RMS row + master loudness history (MIX-v3-meters-loudness)
- Task: MIX-v3-meters-loudness (MixerV3.png, MixerV3-mastering.png; Top-30 items 13, 14)
- Decision: peak L/R bars, peak hold, RMS bar and the clip latch (click = reset clip, count, max, hold) already existed on strips; this task adds the board's visible **Pk / RMS** text row under the meters (wide strips; docked/narrow strips keep only the spoken readouts). Clip stays the existing red bar above the readouts (board "clip LED").
- Decision: Master shows **Pk** (output peak hold) and **RMS —**: the engine reports no master RMS, so nothing is invented (board shows a number). Master clip latch stays a ghost slot for the same reason.
- Decision: loudness history = the engine's short-term LUFS, one point per second, last 2 minutes, memory only (never in the project). Drawn as a small line in the LUFS card beside Master (board: "Master strip + Mastering dock") and as the **Loudness history** card (sparkline + Integrated / Short / TP, Measure, Clear history) in the Mastering console panel. A new measurement clears it; Clear history clears only the drawing.
- Deviation (Flexible): board puts Master chain | Loudness history | Reference comparison in three columns of the bottom dock; the Mastering console panel stacks the chain row and the history card (the dock tab row does not exist yet). Reference comparison (Match LUFS / Width / Tone) is not built here (Phase 2 / MIX-v3.1-master-loud).
- Evidence: test/mixerV3MetersLoudness.test.tsx; planning/reports/MIX-v3-meters-loudness.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 strip sends (dest, dB, Pre/Post) + insert BYP / reorder (MIX-v3-sends-inserts)
- Task: MIX-v3-sends-inserts (MixerV3.png, MixerV3-inspector.png; Top-30 items 11, 12)
- Decision: standard-width (wide) Mix strips show each send as two lines: destination + dB number, then a Pre/Post toggle beside the level bar (board: "Reverb -18.0 / Post-fader · → Reverb / bar"). The "→ Reverb" echo is dropped (the name is on the line above; 92 px strip). Pre is drawn in the warn colour so a cue-safe send stands out. Narrow (64 px) and docked strips keep the plain bars (the board's compact layout collapses sends anyway). All wide strips reserve the same send height (70 px) so faders still line up.
- Decision: Pre/Post on the strip is the same `setSend` the effects dialog sends (one undo step); the level stays in the dialog's slider (one editor for send levels; one gesture = one undo step). Locked strips: toggle disabled with the lock reason.
- Decision: insert chips (built-in effects only) get a ⋮ grip (drag onto another chip of the same strip = move there), Alt+Up / Alt+Down on the focused chip, and a small BYP toggle (always visible when bypassed, else on hover / focus — board shows BYP only on the bypassed chip). Plugin chips get neither: plugin slots have their own dialog and model. No cross-strip effect drag (board item 50 belongs to MIX-v3.1-inserts).
- Decision: board "Channel · Vox" inspector column is not built (no channel inspector yet); its Effects list (bypass, ↑ ↓ reorder, remove) and Sends list (level, Pre/Post) already exist in **Effects on <track>**, which the chips and send rows open. Slot search / favourites / chain preset in the inspector stay MIX-v3.1-inserts.
- Decision: Ctrl K `music.fxMoveEarlier` / `music.fxMoveLater` in the Tools category (held from automation by category); not added to Edit › Mixer (src/shared/menuModel.ts is outside Owns).
- Tier: Primary (send dest/dB/Pre-Post, BYP on bypassed chips) / Secondary (grip, hover BYP, Alt+arrows) / Rare (Ctrl K move commands)
- Evidence: test/mixerV3SendsInserts.test.tsx; planning/reports/MIX-v3-sends-inserts.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 Customize panel + strip settings clipboard (MIX-v3-customize-clipboard)
- Task: MIX-v3-customize-clipboard (MixerV3-inspector.png right column, MixerV3.png More ▾; Top-30 items 10, 22; owner items 100, 322-323)
- Decision: header **More ▾** (after the snapshot pills) holds Customize…, Copy settings, Paste settings, Paste special… (NOTES: Customize / Paste special live under More so the header never overflows). Narrow/wide stays a header button (existing tests and muscle memory); it is also in Customize.
- Decision: the Customize panel is a 280 px card at the right of the strip board (after the loudness card), not a second inspector column: the product has no channel inspector yet. Each control writes an EXISTING per-profile store (mixerView wide, strip sections, channel list, meter bridge, console workspace), so the panel adds no new preference format and no project data.
- Decision: board "Standard / Compact / Wide" → the two widths the product has ("Wide strips" / "Narrow strips"); a third width is not built. Meter modes: Peak / RMS / Peak + RMS on the panel (VU and K in Tools › Meters); per-strip LUFS/TP ("Advanced meters") and Spectrum are disabled checkboxes with "not built yet". Board "Accent · Mirage pink" not drawn as a control (NOTES #84 NR: arbitrary accents vs brand); the card says colours follow the app theme and UI scale. Board "Save as template…" → pointer to the existing Views ▾ menu (saved mixer views).
- Decision: clipboard is session memory only (holds project settings; never localStorage/disk). Copy needs exactly one selected strip; paste targets the other selected strips. Parts: Volume, Pan, Input trim & polarity, Built-in effects (new ids), Sends (replace), Output, Colour & icon. The note is never copied. Plug-ins and Automation are disabled rows in Paste special ("not built yet").
- Decision: every part is validated against the real music model first; a refused part (strip lock, loop, type) is skipped for that strip only and listed in the status line beside More. The model's lock allows effects and colour/icon, so a locked strip still receives those; level/pan/trim/sends/output stay.
- Decision: commands in the Tools category so they are held from automation by category (commandMeta HELD list is outside Owns), like MIX-v3-workspaces.
- Tier: Secondary (More ▾) / Advanced (Customize panel, Paste special) / Rare (Ctrl K: Customize mixer…, Copy / Paste mixer strip settings, Paste special — held)
- Evidence: test/mixerV3Clipboard.test.tsx; planning/reports/MIX-v3-customize-clipboard.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 console workspaces (MIX-v3-workspaces)
- Task: MIX-v3-workspaces (MixerV3.png, -recording, -mastering, -live, -vocal; Top-30 items 9, 24, 25)
- Decision: a workspace is per-profile VIEW state (`mm.mixerConsole`, like the channel-list flag), not project state: switching adds no undo step and never touches the project. "Undo-friendly" = one UI value; the previous workspace is kept so Esc / Exit focus goes back.
- Decision: CONSOLE switcher in the existing Mix header row after Filter channels: Mixing · Recording · Mastering · Live · More ▾ (Vocal). Board order "Recording · Production · Mixing…" changed to start at the default (Mixing) per the task text; Production, Drum and Video Audio are disabled labels under More with "not built yet" tooltips (Production would only equal Mixing today — no fake destination).
- Decision: the boards emphasise a dock tab per workspace; the product has no tabbed dock yet (Tools is one scrolling panel). Each workspace adds a small panel under the strips instead, whose buttons run existing commands only (punch, record source, talkback, mastering Mix/Reference, snapshot recall/save, inserts dialog, effect preset save). Moving these into a tabbed dock is a later dock-IA slice.
- Decision: Live scenes = saved mix snapshots (same `recallSnapshotCommand`, one undo each; "+ Scene" = `music.mixSnapshotSave`). Banks of 8 jump to the first strip of the bank (select + scroll), they never re-map faders. "MCU · opt-in LAN only" drawn as a disabled "Control surface" button (controllers are Phase 3, off by default).
- Decision: Live mix focus hides only the Add row and the overview navigator (board "unrelated chrome hidden"); the header, monitoring bar, strips and Tools stay. Fullscreen mixer (board) not built: window fullscreen is outside Owns and the taskbar-safe rule.
- Decision: Live/Vocal open the channel list; Mixing/Recording/Mastering close it on switch (notes: "nav sidebar off on beginner Mixing default"). The user can still toggle it inside any workspace.
- Decision: Vocal "chain presets": there is no insert-chain preset store yet; "Vocal chain…" opens the inserts of the selected (or first vocal) channel and "Save effect preset…" runs the existing built-in effect preset save. Vocal channels are found by name only (Vox, Vocal, Double, Harmony, BV…).
- Decision: Mastering reference comparison: only the existing Mix/Reference switch (`music.masteringReferenceAB`, reference playback unfinished, said in the tooltip); "Match LUFS / Width / Tone" not drawn (no such features).
- Decision: commands in the Tools category so they are held from automation by category (commandMeta HELD list is outside Owns), like MIX-v3-snapshots.
- Tier: Primary (CONSOLE switcher) / Secondary (workspace panel) / Rare (Ctrl K: Console: Mixing … Vocal — held)
- Evidence: test/mixerV3Workspaces.test.tsx; planning/reports/MIX-v3-workspaces.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 named mix snapshot pills (MIX-v3-snapshots)
- Task: MIX-v3-snapshots (MixerV3.png header "Verse A / Chorus B", Top-30 item 8)
- Decision: named snapshots, Save, Compare, Update, Rename, Remove already exist (MX-8 Snapshots ▾, project-saved, one undo each). The V3 slice adds header pills for the first 4 saved mixes (instant recall via the same `recallSnapshotCommand`), the matching mix's pill selected, "+N" when more exist. No new store, no format change.
- Decision: pills sit right after Snapshots ▾ in the existing header row, not right-aligned beside Inspector (board): the header has no right-side group / More ▾ yet; moving them is a header-layout change for the workspaces slice.
- Decision: Compare stays in Snapshots ▾ (board: "Snapshots Compare" under More ▾); there is no More ▾ header menu yet, and Snapshots ▾ already is the overflow for snapshot actions. No second Compare control.
- Decision: no pills are drawn without saved mixes (no empty placeholder "Verse A"); Save lives in Snapshots ▾ and Ctrl K "Save mix snapshot" (names "Mix N").
- Decision: status-strip "Verse A" readout (board footer) not built: the status strip is shared chrome outside this task's Owns; `data-current` on the pill group carries the name for a later status slice.
- Tier: Primary (header pills) / Secondary (Snapshots ▾) / Rare (Ctrl K: Save mix snapshot, Recall next mix snapshot — held, Tools category)
- Evidence: test/mixerV3Snapshots.test.tsx; planning/reports/MIX-v3-snapshots.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 always-on monitoring bar, Cue 1–4, talkback (MIX-v3-monitor-cues)
- Task: MIX-v3-monitor-cues (MixerV3.png / -recording, Top-30 items 6, 7)
- Decision: the Monitor bar sits between the Mix sub-bar and the overview navigator (board: same row order). Main window Mix page only; not in the docked mixer (row-label alignment) nor the pop-out mixer window (audio IPC stays in the main window). Shown only when monitoring is available (musicStudio flag, same gate as Tools › Monitoring); otherwise nothing is drawn (honest UI).
- Decision: speaker set labels "A · Main / B · Alt" (board "A · Studio"): the app's speaker sets are named Main/Alt everywhere else; renaming is a monitor-section change, not chrome.
- Decision: "Bass mono" (board) is not drawn: the monitor section has no bass-mono switch (speaker setup has bass management to a Sub, which is different). MISSING-with-reason, no fake control.
- Decision: the device chip shows only what the `audio:state` broadcast says (driver name for ASIO, driver type for WASAPI whose ids are opaque; pair; rate), so the bar never starts the engine. Click = existing `music.deviceSetup`.
- Decision: Cue 1–4 pills select which cue the level slider edits (board: pills + one slider). Talkback = click toggle via the existing `toggleTalkback` path ("Talkback · ON" while on); disabled with the reason until a talkback mic is chosen; momentary mode is released on window blur (same rule as the panel). Cue sends, talkback mic/cues, trims stay in Tools › Monitoring ("Set up…" opens it) so no setup control is duplicated.
- Decision: console workspaces (Recording etc., Top-30 item 9) do not exist yet, so the Recording board's Cue 1–4 + Talkback chrome is surfaced on the always-on bar (both boards show it there); the Recording dock "Headphone mixes · Talkback" box waits for the workspace slice.
- Tier: Primary (bar) / Secondary (Tools › Monitoring) / Rare (Ctrl K: Speakers A/B (Main/Alt) — held from automation)
- Evidence: test/mixerV3MonitorBar.test.tsx; planning/reports/MIX-v3-monitor-cues.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 channel search, overview navigator, channel list (MIX-v3-pin-search-nav)
- Task: MIX-v3-pin-search-nav (MixerV3.png / -vocal / -inspector, Top-30 items 4, 5, 17)
- Decision: "Filter channels…" search sits in the Mix page sub-bar right after the All/Tracks/Buses/FX pills (board position); it matches every word of the name (any order, case-insensitive) or a track number ("6" / "#6"), and combines with the type pills. Empty result says "No channel matches". The docked mixer has no search, overview or list (row-label column would misalign).
- Decision: the overview navigator is one colour chip per strip ON SCREEN (follows search/filter/spill, so every chip can scroll somewhere); pinned chips get the amber (--warn) ring, the selected chip the accent outline; a click = existing `revealStrip` (select + scroll). Pin itself is unchanged (session only, existing strip-menu Pin); Ctrl K "Pin or unpin selected mixer strips" added.
- Decision: console workspaces (Mixing/Vocal/Inspector) do not exist in the app yet (Top-30 item 9, separate slice), so the channel list is a profile preference (`mm.mixerChannelNav`), OFF by default (clean beginner Mixing), turned on from Mixer view options › "Channel list" or Ctrl K. When workspaces land, Vocal/Inspector can switch it on.
- Decision (safest): bookmarks and history are session-only like pins (track ids are per project; no project-format change); bookmark toggle is a ☆/★ button on each list row. History = the last 4 single-strip picks. A list row whose strip is hidden by the search/type filter/spill brings it back first (clears them) then selects it; a strip hidden by the user (Hide / collapsed folder) is listed disabled with the reason.
- Tier: Primary (search, overview) / Secondary (channel list, bookmarks, history) / Rare (Ctrl K: Find mixer channel…, Show or hide mixer channel list, Pin or unpin selected mixer strips — held from automation)
- Evidence: test/mixerV3Nav.test.tsx; planning/reports/MIX-v3-pin-search-nav.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 trim chip label + compact input row (FIX-MIX-v3-names-fader-trim-review)
- Task: FIX-MIX-v3-names-fader-trim-review (UIREVIEW-MIX-v3-names-fader-trim M1, M2; MixerV3.png / -light / -compact)
- Decision (M1): the face trim chip reads "Trim -6.0" (board dock style, no "dB") so it cannot be taken for the fader volume. The type-in box holds the number only; "-6", "+3", "-6 dB" and "Trim -6" are accepted. aria-label/title unchanged.
- Decision (M2): narrow (1366 compact) strips draw no trim/Ø face row: a 64 px strip cannot fit a readable chip plus Ø. Trim stays on the strip menu's drag knob; Ø moves into the strip menu's routing block (narrow only), so each strip still has exactly one Ø at any width. A set trim (T) or inverted polarity (Ø) is marked in the meta row, titled "Input trim -6.0 dB" / "Polarity inverted", so the state is never hidden. Wide strips unchanged.
- Decision (Claude): the docked mixer (MainV3) is treated like narrow: it already drew no face row, which left it with no Ø at all; it now gets the strip-menu Ø and the meta marks too (safest: no control lost).
- Tier: Primary (wide: trim chip, Ø; narrow: meta marks) / Secondary (narrow: Ø and trim knob in the strip menu)
- Evidence: test/mixerV3Strip.test.tsx; planning/reports/FIX-MIX-v3-names-fader-trim-review.md (harness paused: no app shots)

## 2026-11-23 Music — Mixer V3 strip sections, mini EQ + BYP, GATE row (MIX-v3-sections-eq-gate)
- Task: MIX-v3-sections-eq-gate (MixerV3.png / -inspector / -compact, Top-30 items 2, 3, 28)
- Decision: section open/closed is ONE state for the whole console (not per strip) so every strip and Master keep the same rows and the faders line up; kept per profile in localStorage (`mm.mixerStripSections`), never project data. The compact board's Master shows inserts/EQ open while the other strips are closed — not reproduced (would break the fader row alignment).
- Decision: defaults — compact (narrow) strips start with all three sections closed (MixerV3-compact). Standard strips start with inserts and sends OPEN and EQ closed: the standard board draws them all closed, but closing inserts/sends by default would hide working controls from existing users; any choice the user makes is remembered and wins over the default.
- Decision: a closed section's cap shows a count (inserts or sends it holds) so nothing is silently hidden.
- Decision: mini EQ draws the first EQ insert (4-band or parametric) from its parameters with the engine's band shapes; markers only on bands that boost/cut (or notch), colours = track palette tokens. Clicking it opens the existing insert editor. BYP toggles every EQ insert of the strip in one `setInserts` (one undo); disabled with the reason when there is no EQ or the strip is locked. No "add EQ" shortcut on the strip (inserts already do that).
- Decision: GATE row reads the first gate insert's live gain reduction from the engine meters (per-insert `gr`); "—" without a gate or without a reading. Master GATE stays "—" (no master per-insert reading wired). Docked mixer (MainV3) unchanged: no section caps, no GATE row (its row-label column would misalign).
- Tier: Primary (section caps, BYP, mini EQ, GATE) / Secondary (Ctrl K: Expand / Collapse mixer strip sections, Bypass EQ on selected strips — held from automation)
- Evidence: test/mixerStripSections.test.ts, test/mixerV3Sections.test.tsx; planning/reports/MIX-v3-sections-eq-gate.md (harness paused: no app shots)

## 2026-11-23 Music — Rack panel Advanced zones + macro target names (FIX-MX-effects-racks-review)
- Task: FIX-MX-effects-racks-review (from UIREVIEW-MX-effects-racks M1/M2)
- Decision: per-layer key/velocity/fade/gain sliders live under a shared `Section` titled "Advanced" with `defaultOpen={false}`; plugin Select, Bypass, Add/Remove layer, voice cap/policy and Macros stay outside so they stay reachable in a narrow inspector.
- Decision: macro "Moves the gain of" options show the layer's plugin slot name, falling back to the layer id when the slot is missing.
- Tier: Primary = Add rack / plugin / bypass / macros / voice policy; Advanced = zone/fade/gain
- Evidence: test/music-racks-ui.test.tsx; planning/reports/FIX-MX-effects-racks-review.md (harness paused)

## 2026-11-23 Music — Mixer V3 strip head, fader entry, input row (MIX-v3-names-fader-trim)
- Task: MIX-v3-names-fader-trim (MixerV3.png / -light / -compact, Top-30 items 1, 15, 26, 27)
- Decision: strip head = slim meta row (track # = position in the song, icon, one-letter type tag G/R/M/D, ❄ when frozen, pin mark) + name clamped to two lines (no 14-character "K…" cut). Board's drag handle "⠿" not drawn: strips cannot be reordered by drag yet (honest UI). Board's note line under the name (item 8) is out of this slice.
- Decision: fine mode stays Ctrl/Cmd (drag, wheel, arrows) — the board's status hint says "Alt-drag", but Alt already means "apply to all selected strips" (MX-1b); the selected strip shows a "fine" tag next to its dB value as on the board.
- Decision: input trim (audio strips, value chip, click to type) and polarity Ø (audio/group/return strips) moved onto the strip face above the inserts; Ø removed from the strip menu (one control per command). Trim drag knob stays in the strip menu. Instrument strips keep an empty row so faders line up.
- Decision: a mouse press on the fader thumb grabs without jumping, so a double-click on the thumb is one reset = one undo step.
- Tier: Primary (head, fader value, Ø, trim chip) / Secondary (Ctrl K: Reset selected faders, Invert polarity of selected strips, held from automation)
- Evidence: test/mixerV3Strip.test.tsx; planning/reports/MIX-v3-names-fader-trim.md (harness paused: no app shots)

## FIX-instrument-discoverability: Instrument button on instrument/MIDI/drum track headers
- Task: FIX-instrument-discoverability
- Decision: Arrange track headers and the track inspector show an "Instrument" button (preset name, "Sampler" when zones exist, "Drum Rack" for drum tracks). It opens the existing InstrumentPicker + SamplerEditor in a dialog (same setInstrument command); drum tracks open the Drum Rack tab. Piano-roll menu entries stay. Hidden on compact lanes so names are not truncated further.
- Tier: Secondary
- Evidence: test/trackInstrumentButton.test.tsx; planning/reports/FIX-instrument-discoverability.md

Format:
## 2026-11-22 Documents + Video — owner pass repro2 (FIX-ui-owner-pass-studios-repro2)
- Documents: "Created <kind> document." (and mind map, storyboard, math, PDF) now goes to the app notification toast (`pushToastNotification`) instead of the in-workspace status line; failures stay inline. Shot: owner-pass-documents-created-mirage-1366x768.png (bell badge 1, no `documents-status`).
- 1-item preview with a 2-panel layout: not reproduced in the harness (fixture had two media items, both panels filled); the preview keeps the layout's panels as drawn. KEEP, no change; revisit only with an owner project that shows it.
- Wide windows (2560x1440, 5120x1440): Video Quick/Advanced and Music Video keep their gutters; no padding change.

## 2026-11-22 Music — Mixer owner pass (FIX-mixer-layout-owner-pass; broken-things pass only, Mixer V3 redesign follows)
- Task: FIX-mixer-layout-owner-pass · Lane A · Agent: Claude. Tier: Flexible (placement, grouping, labels), brand/visual identity untouched.
- What: (1) Mix page strips (92-176 px) are followed directly by Master and the LUFS card (MixerV2), no isolated Master at the far edge. (2) Tools area is a grid of whole panels (auto-fit 280 px columns, Monitoring/Mastering two columns wide), panel headings left-aligned, no sideways scroll; docked Tools capped at 32vh/300 px and, on windows under 820 px high, the strip board keeps 340 px and the Mix page scrolls to the Tools. (3) The unfinished Master assistant (Warm/Balanced/Open/Create master) is removed from the UI until the DSP exists. (4) GR/WIDTH/PHASE label column widened (WIDTH no longer cut to "WIDTI"); values stay "—" until the engine reports them. (5) Strip and tool numbers use the UI font with tabular figures (segment font read 0.0 as 8.8). (6) Filter tabs never wrap. (7) Empty insert slots show "+" (not "–"); the pan ring carries a "Pan" caption.
- Why: owner photos 2026-11-22 (planning/reports/owner-shots-20261122/mixer-*.jpg) showed dead space, clipped tool panels and unfinished controls shown as clickable.
- Deferred to Mixer V3: insert slot chips, send redesign, real width/phase meters.

## 2026-11-19 Home + Video — editor entry points Quick / Story / Timeline (CE-entry-points-design, PROPOSAL: owner sign-off pending)
- Task: CE-entry-points-design · Lane A · Agent: claude-opus
- What (boards EntryHomeV1, EntryQuickV1, EntryStoryV1, EntryStoryTextV1, EntryTimelineV1, EntryHandoffV1): Home asks "What are you making?" (the existing Video / Music / Music Video create cards) then "How do you want to start?" (Quick / Story / Timeline cards) with "Start this way next time". In the studio bar, right of the studio pill + project name, one segmented "Edit as" control Quick | Story | Timeline (also View > Edit as and Ctrl K). Quick = existing QuickView steps + montage recipe; Story = existing Storyboard cards promoted to a full view (+ Text view only when a transcript exists); Timeline = existing Advanced view. A view-only timeline strip stays under Quick and Story. Going back to Quick after timeline edits asks: Keep my edits (default) / Rebuild a new cut as a new version (old cut kept).
- Why: owner ADDENDUM-SUITE-GAPS "Editor entry points" (one project, one timeline, three ways in). Every way in writes the same `Project.arrangement` through the same ops/undo, so nothing is hidden or converted (Quick/Standard/Pro rule). The page/studio selector stays the single left pill (owner 2026-11-08 23:09); Edit as is a view switch inside the studio, not a second page selector. No default shortcuts: Mod+1/Mod+2 already belong to Properties (commands.ts:390-391).
- Tier: Approval required (new navigation concept). Recorded here as a proposal; not built until the owner signs off (queue-hold/3799a21b-CE-entry-points-build.md).

## 2026-11-13 Music — built-in effect editors docked under the effect in "Effects on <track>" (UI-builtin-fx-editors-cp3)
- Task: UI-builtin-fx-editors-cp3 · Lane A · Agent: claude-opus
- What: a built-in effect's editor (fx/InsertEditor: Presets ▾, A/B, Reset, the effect's curve or meter, one knob/list/segmented control per parameter, Dry/wet) opens under its row in the Inserts section of the strip's effects dialog; one editor open at a time. The parametric EQ lays its parameters out four per row (shape, frequency, gain, Q = one band per row, then the high-/low-pass slope and frequency, then output and dry/wet) under the response curve; the other effects use the auto-fill grid. Ctrl K adds Open effect editor, Bypass effect, Save effect preset…, Compare A/B, acting on the editor that is open (else the selected track's first built-in effect).
- Why: no editor board exists; MixerV2 styling is kept (dark raised panel, accent knobs, mono value readouts, accent curve). Docking in the dialog avoids a new window type (manager decision) and keeps one surface per strip. The EQ's band-by-band table in an auto-fill grid split each band across rows and cut "Low shelf"/"High shelf" in their lists; four columns make each band one readable row. The commands are not in the Edit menu yet (menu model change = separate task).
- Tier: Flexible (placement/grouping).

## 2026-11-13 Music — strip insert and send slots open one "Effects on <track>" dialog (MX5c)
- Task: MX5c-strip-insert-send-slots-ui · Lane A · Agent: claude-opus
- What: each mixer chip is a button. A built-in insert chip opens the strip's effects dialog (shared Dialog, size M, portalled like "Plugins on <track>") with that insert's editor (InsertStrip / fx/InsertEditor) open; the first empty row (–) and "+n" open it to add. A plugin chip shows the plugin's own editor window through the DAW-E5 broker (`showEditor`); a crashed / missing / not-running plugin opens "Plugins on <track>" with the reason. A send bar opens the same dialog at that send's level (shared Slider, committed once per gesture), with Pre/Post, Remove and Add send. The "Sends" caption and ⋯ › "Sends…" open it too; Ctrl K "Effects and sends…" (`music.editEffects`) for the selected track. The Master strip's chips open its inserts (no sends).
- Why: the manager decision says the insert editor opens from the chip, not as a new panel. The InsertEditor with curves (EQ, dynamics) needs ~400 px, which the 60 px docked strip and its ⋯ popover cannot hold, so it uses the modal surface the strip already uses for plugins. Send rows moved from the ⋯ routing popover into this dialog so a send has one editor (no duplicate level controls); the old range input also wrote one undo step per input event. Strip width and every row stay as before (harness: 60 px wide, fader row at 143 px, at 1280x800 and 1366x768).
- Tier: Flexible (placement/grouping).

## 2026-11-13 Music — Monitoring panel (speakers, cue mixes, talkback) in the mixer Tools area (MX2i cp3b)
- Task: MX2i-monitoring-solo-feedback-ui · Lane A · Agent: claude-opus
- What: no board shows monitoring (MixerV2 has none). New `MonitorPanel` sits in the existing mixer "Tools" disclosure next to the recorder (Advanced tier): Speakers box (Main/Alt, trim, Dim, Mono check, Mute speakers, Mute on feedback), Cue mix box (1-4 segmented, Output pair, level, mute, Hearing limiter + ceiling, per-input sends with Pre), Talkback box (mic, hold-to-talk button, Latch, auto-dim, target cues). Only shared ui components (SegmentedControl, Select, Slider, Switch, Checkbox, Button) and tokens. Ctrl K: Speakers dim / Mono check / Mute speakers / Talkback (no default keys, avoiding new key conflicts).
- Why: monitoring is used while recording, the recorder already lives in Tools; a separate top-level control-room panel would be a new navigation surface (approval tier). Cue tabs use 1-4 with a visible "Cue mix" label because "Cue 1..Cue 4" clipped at the 389 px dock width (1366x768).
- Tier: Flexible (placement/grouping).

## 2026-11-12 Music — unapplied automation lane note, menu check mark, lane colour (FIX-DAW-E7d-review)
- Task: FIX-DAW-E7d-review · Lane A · Agent: claude-opus
- Change: an unapplied lane (plugin missing / slot gone) shows "⚠ Not played" in its sticky lane header (role=note; the full notice is the tooltip and accessible name) and draws its line grey + dashed; transient lane notes pin just right of the header. Lane header = indented sub-row with a track-colour edge; lane line in the track colour (MainV3). A strip in Off draws its lanes grey. Library `MenuList`: checkable items reserve a check column and the checked one shows ✓ + heavier label; a pure choice menu (every item checkable, exactly one checked) opens on the checked item, every other menu still opens on the first enabled item. Slot menu "Automate …" entries are checkable (checked once the lane exists).
- Why: the in-lane notice sat at the far end of a timeline-wide lane (off screen); the menu showed no current state and opened on "Off". Header note chosen over a sticky in-lane note: the header is always in view and has room at 176 px. MainV3's "automation" kind word is not added (header width; the tooltip says it). Ctrl K group stays "Edit": every music track command (mute/solo/arm/plugins) is in Edit and there is no mixer/track group.
- Tier: Flexible (presentation).

## 2026-11-12 Music — automation mode button on the mixer strip and the track header (DAW-E7d)
- Task: DAW-E7d · Lane A · Agent: claude-opus
- Change: one library `Menu` button per strip showing the mode word (Read / Touch / Latch / Write / Trim / Off). Mixer: its own compact row between the dB value and M/S (Master too). Arrangement header: on the name row (fixed 48 px, the name ellipsizes), because the M / S / R / dB / height row is full at 176 px; hidden in compact tracks and in the Music Video linked header (the mixer drawer and Ctrl K "Automation mode" still reach it).
- Why: MixerV1/MixerV2 predate automation modes (no control to match). The word is clearer than a code; record modes (Touch/Latch/Write) carry the accent, Off is muted.
- Tier: Flexible (placement). Secondary tier in commandOrganisation.
- Evidence: planning/app/checks/daw-e7d-automation.mjs 19/19; shots planning/app/shots/daw-e7d-automation-*-1366x768.png (7 themes + menu).

## 2026-11-10 — Login keypad review fixes: "Other profiles", message under the dots, keyboard-only dots ring
- Task: FIX-UX-login-keypad-iphone-style-review · Lane A · Agent: claude-opus
- Change: (1) The pad's "Wrong PIN." / other PIN messages sit between the dots and the keypad (line reserved, role="alert"); password forms keep it under Unlock. Shared SecretPad, so the Browser unlock card follows. (2) The focus ring around the PIN dots shows only after Tab (SecretPad `data-kbd-focus`, cleared on pointer press); the always-focused hidden input made `:focus-within` draw it on every pad state. (3) "Choose another profile" → **"Other profiles"** (same action: back to the tiles / picker); "Switch user / Home" unchanged. (4) Keypad hover darkens the disc only (no accent border); ✓ glyph at the digits' size.
- Why: UIREVIEW-UX-login-keypad-iphone-style (4 medium): look-alike labels for different outcomes, error far from the dots, ring read as a validation outline in Light.
- Decisions: "Other profiles" chosen over "Back": in the first-unlock case it closes this profile and opens the picker, which "Back" would not describe; both outcomes show the profile tiles.
- Tier: Flexible (labels, placement). Board says "Sign in a different way" · "Switch user / Home" (that pill still appears when a backup method exists).
- Evidence: test/a11yKeyboard.test.tsx; harness planning/app/checks/ux-login-keypad.mjs 25/25 (all 7 themes); report planning/reports/FIX-UX-login-keypad-iphone-style-review.md.

## 2026-11-10 — Timeline track purpose groups + collapsible headers
- Task: UX-timeline-track-groups-collapsible · Lane B · Agent: cursor
- Change: Music Arrangement tracks are grouped by purpose (Audio, MIDI/Instruments, Drums/Pads, Buses/FX returns, Master, Other); Music section + each group collapse like Preferences categories (chevron · name · count). Collapsed group/section shows a thin summary clip strip. Video timeline band labels use the owner taxonomy (Video, Overlays, Titles/Text, Audio (video sound), Other); Alt+click a video section header expands/collapses all bands. Collapse remembered per project in `mm.trackGroups.*` (view state only).
- Why: Owner request 2026-11-10 19:37 — tracks should collapse like panels and be separated by purpose.
- Decisions: (1) Grouping is view-only over `MusicTrack.type` — never rewrites the edit model or project order on disk. (2) On-screen order is purpose-group order; within a group, project order is kept. (3) Reused Preferences toggle look via shared `TrackGroupHeader` + `Button` ghost (not a new control primitive). (4) Video Effects/Adjustment group omitted until a distinct band exists.
- Tier: Flexible (grouping/labels/collapse). No board.
- Evidence: test/trackGroups.test.ts; harness ux-track-groups 6/6; report planning/reports/UX-timeline-track-groups-collapsible.md.

## 2026-11-10 — Studio bars: one action order; File "Export video…"; Library first-run switcher (3490z1, U1/U2/L3)
- Task: FIX-ux-audit-fix-batch (3490a-3490g)-review · Lane A · Agent: claude-opus
- Change: (U1) every studio bar draws its actions in one shared order `STUDIO_BAR_ACTION_ORDER` = Quick|Advanced, estimate, Export, More, AI (Video Quick, Video Advanced, Music Video, Music). Before: Advanced / Music Video drew the switch after Export. (U2) `file.export` label "Export…" → "Export video…" everywhere (shortLabel "Export video" unchanged; id/shortcut unchanged). (L3) Library first-run: the "Libraries ▾" switcher is centred above the create card.
- Why: UIREVIEW 3490 U1/U2 (medium): the switch jumped sides when clicked; Music File menu showed "Export…" (video) next to "Export ▸" (mix/MIDI).
- Decisions: (1) switch before the estimate in every mode (reviewer's manager decision: estimate right before Export, Export last primary). Give-way still moves it into More at narrow widths (Music Video 1366). (2) No context-specific menu labels exist, so the task's safe option was taken: "Export video…" in every studio (matches the bar button).
- Tier: Flexible (placement, labels). No board change.
- Evidence: test/headerLayout.test.ts (U1), test/uiReachability.test.ts (U2); harness ux-combined-bar-fit, arch-b2-slice, ux-audit-shots 1366x768; report planning/reports/FIX-ux-audit-fix-batch (3490a-3490g)-review.md.

## 2026-11-10 — Home customize: drag, hide tray, background, bookmark tiles
- Task: UX-home-customize-drag-hide-background · Lane B · Agent: cursor
- Change: Customize mode gains HTML5 drag reorder for sections and Create/Tools tiles, Ctrl+Arrow keyboard move, one-step Undo, per-box Hide + Hidden tray, Reset Home layout, custom background (From computer / From library folder picker → sealed `thumbs/home-bg-*` via sealThumbnail), and a Bookmarks section with tiles added from Customize → Add → From bookmarks (Remove from Home keeps the browser bookmark).
- Why: Owner request 2026-11-10 15:02 / 15:14.
- Decisions: (1) Layout stays in `mm.homeLayout.<profile>` (extended schema) like favourites — not migrated into UiPrefs this pass. (2) Bookmarks section defaults hidden until the user adds a tile or shows it. (3) Box moves stay within Create/Tools (cross-section moves not useful for fixed catalogues). (4) Favicon letter chip for now; sealed favicon fetch + Browser star/context “Add to Home” queued outside Home Owns. (5) Library background = file picker defaulting to libraryDir (not a full Library browser).
- Tier: Flexible (placement/grouping) + owner feature request. No board.
- Evidence: test/homeLayout.test.ts, homeCustomizeDragHide.test.ts; report planning/reports/UX-home-customize-drag-hide-background.md.

## 2026-11-10 — Login: keypad after a profile click, phone-style round keypad, pill buttons
- Task: UX-login-keypad-iphone-style · Lane A · Agent: claude-opus
- Change: Launch picker = tiles only + a "Sign in with username and password" pill (opens the existing username form; nothing about hidden profiles is shown). The unlock screen after a profile click shows the profile's avatar + name, PIN dots and an equal-circle 3×4 keypad on the login background (no card), keys semi-opaque (text colour at 14 %, press 38 %), phone letters under digits; "Sign in a different way", "Choose another profile" and "Switch user / Home" are pill `<Button>`s. An in-session lock opens on the tiles; the keypad appears after the own tile. A wrong PIN shakes the dots (not the whole pad). Picker window 820×620 (was 480 high, which hid the username link) and its page scrolls.
- Why: Owner request 2026-11-10 17:21.
- Decisions: (1) Keys tinted from `--text` so one rule works in Mirage, Light and every theme; high contrast gets a solid text-colour border. (2) The keypad style is shared (SecretPad): the Browser's unlock card gets the same round keys. (3) No username/password button on the in-session lock (needs a new picker-launch IPC); reached via Switch user / Home or Sign out → picker. (4) Picker "button" stays an `<a>` styled as a pill: the picker page has no script by design, navigation is the action. (5) Compact inline brand lockup on the keypad stage so 1366×768 fits.
- Tier: Flexible (layout/styling) + owner request; PIN keypad kept (owner rule 2026-11-08 14:44).
- Evidence: planning/mockups/login-keypad/*.png; planning/app/shots/ux-login-keypad-*.png; test/a11yKeyboard.test.tsx, test/loginPickerButton.test.ts; report planning/reports/UX-login-keypad-iphone-style.md.

## 2026-11-10 — Home project-card previews + Remove from Home
- Task: UX-home-project-card-previews · Lane B · Agent: cursor
- Change: Home cards resolve a side-cache preview by studio kind (Music: workspace still + short audio; Video: set cover else stable random clip frame; Music Video: still + low-res proxy). Hover play (~700 ms, Preferences → Home) for Music/Music Video only; locked projects stay plain black. Right-click / ⋯ → Remove from Home (confirm; hide list per profile); Customize → Projects → Add → From library / From computer.
- Why: Owner request 2026-11-10 14:57 / 15:00.
- Decisions: (1) Hide/pin lists in localStorage (`mm.homeHidden.` / `mm.homePinned.`) like favourites — not in the project file. (2) Music still captured via main-window `capturePage` on save while in Music (best-effort; keeps prior still otherwise) — true offscreen BrowserWindow deferred. (3) Music audio preview from first non-protected audio media (~15 s AAC); chorus/loudest detection deferred. (4) Music Video proxy = first video clip scaled 15 s (not a full timeline render). (5) Password-protected: still via `.pcover` while unlocked; no plaintext play file.
- Tier: Flexible (placement/grouping) + owner feature request. No board.
- Evidence: test/projectPreview.test.ts, homeProjects.test.ts, homeHoverPreview.test.ts, hubRecentActions.test.ts, homeProjectsPerf.test.ts; report planning/reports/UX-home-project-card-previews.md.

## 2026-11-10 — Account menu on username/avatar (Home + studio bars)
- Task: UX-username-account-menu · Lane B · Agent: cursor
- Change: The Home/studio avatar chip opens a shared `AccountMenu` (Preferences, Security, Save and exit, Switch profile). Items call existing commands (`prefs.open`, `security.open`, `account.saveAndExit` = dirty guard + `window.close`, `security.lockNow`). Locked click → lock/login; guest disables Security with a tooltip. Avatar + name header in the menu. No profile list in the menu (hidden profiles stay out).
- Why: Owner 2026-11-10 14:52 — click username for Preferences / Security / Save and exit / Switch profile.
- Tier: Flexible (placement/grouping). No board; no owner approval needed.
- Evidence: test/uxUsernameAccountMenu.test.ts; harness planning/app/checks/ux-username-account-menu.mjs; shots ux-account-menu-mirage/light-1440x900.png; report planning/reports/UX-username-account-menu.md.

## 2026-11-10 — Preferences: collapsible categories + label-left / switch-right rows
- Task: UX-preferences-cleanup-collapsible-switch-alignment · Lane B · Agent: cursor
- Change: Shared `PrefsBooleanRow` (CSS `prefs-bool-row`) puts label (+ optional hint) left and the design-system `Switch` right-aligned. Accessibility UI-scale flags move from Checkbox to that row. Each Preferences category is a collapsible header (chevron + title + one-line summary) with `aria-expanded` / `aria-controls`; open/closed remembered in `mm.prefsSection.<id>` (localStorage-safe). First visit: Appearance + Accessibility open (theme + UI-scale surface); others collapsed. Search expands matching categories. Visible assistant title/label: “Online AI (optional)” / “Use online AI” (keys unchanged). Finish-table `hideLabel` switches stay cell-only.
- Why: Owner 2026-11-10 14:47–14:48 — switches were on the wrong side; Preferences needed cleanup and collapsible categories.
- Tier: Flexible (placement/grouping). No board; no owner approval needed.
- localStorage: `mm.prefsSection.<id>` = `'1'`/`'0'` — Manager: add to `docs/ARCHITECTURE-UI.md` catalogue (not in lane B Owns).
- Evidence: test/uxPreferencesCleanup.test.ts; report planning/reports/UX-preferences-cleanup.md.

## 2026-11-10 — Edit master (MOV) display name (was “ProRes”)
- Task: LEGAL-rename-prores-and-vendor-tag · Lane B
- Change: User-facing export/split/help strings use **Edit master (MOV)**; quality profiles Light/Standard/High (maps LT/422/HQ). Internal ids `mov-prores` / `prores` unchanged. Encoder args omit `-vendor apl0`.
- Why: Owner 2026-11-09 13:39/13:44 — Apple trademark; display-name only; keep technical identity in inspection/diagnostics/legal docs.
- Verified (ffprobe, vendor ffmpeg): profiles 1–3 → apcs/apcn/apch, yuv422p10le, 10-bit, no alpha; `-vendor apl0` embeds `apl0` in frame headers; omit → FFMP, no apl0 bytes.
- Tier: Protected brand/trademark decision (owner). Evidence: test/editMasterRename.test.ts, editMasterEncodeSmoke.test.ts, harness shot legal-edit-master-export-picker.png.

## 2026-11-10 Music — transport buttons run registry commands (audit F15, step 2 partial)
- Change: new commands `music.toStart`, `music.record`, `music.loopIn`, `music.loopOut` (no default keys: shortcuts are G4). `music/TransportBar.tsx` binds them while mounted and its Back to start / Record / Loop in / Loop out buttons call `runCommand`. They appear in Ctrl K.
- Not done: track Mute/Solo/Arm, Add group/return, Library/Browser actions, step 3 (render buttons from registry labels/enabled state); Browser "Ctrl+N" text left as is, because BrowserView.tsx:815 really does open a new Browser window on Ctrl+N while the Browser has focus (text is correct in that context).
- Tier: Primary (Back to start, Record), Secondary (Loop in/out). Flexible tier, no owner approval.

## 2026-11-10 Video — Preview tools and zoom/capture cluster off the picture (audit F17)
- Change: in Advanced, T+ / Add panel / Draw panel and the zoom, 1:1, capture, save, focus and full-screen cluster now share one header row above the picture (the cluster right-aligned) instead of floating over it. Same components and registry commands; only placement changed.
- Why: contextual bars must not cover the work (REF P7). Costs one row of height; the picture is measured with the row (toolsInFlow is always true).
- Tier: Primary (always visible). Flexible tier, no owner approval.
- Known: at 1366x768 the Preview region is short, so the picture is small (142x80, Fit 7%); that comes from the region height, not this change. Candidate for the visual polish backlog.

## 2026-11-10 Music — MIDI editor collapsed for audio-only songs; Mix strips share width (F11 + F22)
- Task: UX-music-edit-layout-density · Commit: this task's commit
- Flexible choice (F11): the lower MIDI Editor tab stays collapsed to its tab row while the song has no MIDI/drum track, until the user opens it (tab click, Expand, double-click clip, Alt+L). Saved height and tab are kept. `lowerAutoCollapsed` in shared/music/lowerPanel.
- Flexible choice (F22): on the Mix page strips grow from 92px to 160px to share the free width; master stays at the right edge (CSS only).
- Why better: laptops get the arrangement back; big screens use the width (REF P5).
- Tier: Flexible (UX audit F11 + F22)
- Evidence: test/lowerPanel.test.ts. Harness shots at 1366/1920 not taken (not run in this session); UIREVIEW should shoot them.

## 2026-11-10 Preferences + timeline — one Theme control; shared panel row names (F21 + F23)
- Task: UX-prefs-theme-and-panel-names · Commit: 0172dc2f
- Flexible choice (F21): keep theme tiles as the only Theme control (drop the duplicate Theme dropdown); Accessibility booleans use shared `Checkbox` beside each label; Preferences search placeholder shortened to "Search settings".
- Flexible choice (F23): role names were intentional for Music Video (Main / B-roll / B-roll N). Promoted them into `timelinePanelLabel` in `montage/panelName` and use that for Video and Music Video timeline rows so the same project shows the same labels. Inspector/menus keep `panelLabel` ("Panel N").
- Why better: no duplicate Theme controls (NN/g #8); checkbox next to its words; full placeholder at laptop width; one timeline naming source (NN/g #4).
- Tier: Flexible (UX audit F21 + F23)
- Evidence: test/uxPrefsThemeAndPanelNames.test.ts + panelName; harness ux-prefs-theme-and-panel-names.mjs shots.

## 2026-11-10 Home — hide Templates placeholder until built (audit F18)
- Task: UX-home-templates-placeholder · Commit: ce09cb28
- Flexible choice: remove the Home sidebar "Templates: Project templates are not built yet (planned)" card until project templates exist. Keep Jobs / What's new / Library. Create row remains the way to start a project. Roadmap still tracks templates.
- Why better: honest UI (NN/g #1); no dead placeholder that advertises an unbuilt feature.
- Tier: Flexible (UX audit F18)
- Evidence: test/uxHomeTemplatesPlaceholder.test.ts; harness ux-home-templates-placeholder.mjs shots.

## 2026-11-10 Library — first-run create vs remembered missing (audit F13)
- Task: UX-library-first-run-state · Commit: 0162612a
- Flexible choice: `rootMissing` only when settings remember a Library folder that is gone; first-run default path with no Library yet is create-only (no “not found / reconnect”). Shared `libraryNonePhase` selects the NoLibrary copy. Closed-all placeholder stays create-only.
- Why better: honest UI (NN/g #1); new users are not told a drive is missing before they ever created a Library.
- Tier: Flexible (UX audit F13)
- Evidence: test/uxLibraryFirstRunState.test.ts; harness ux-library-first-run-state.mjs shots.

## 2026-11-10 Editing — Undo/Redo on studio bars only (audit F9)
- Task: UX-undo-in-studio-bars · Commit: e3426f50
- Flexible choice: show registry Undo/Redo next to the project name on Video (Quick + Advanced), Music and Music Video bars; remove from Library / Browser / Jobs / Split / Convert page bars. Menu + Ctrl+Z/Y stay everywhere.
- Why better: Undo is visible where people edit (NN/g #3/#7); page bars no longer offer project undo while looking at a different page.
- Tier: Flexible (UX audit F9)
- Evidence: test/uxUndoInStudioBars.test.ts + headerLayout; harness ux-undo-in-studio-bars.mjs shots.

## 2026-11-10 Commands — music studio-scoped needs (audit F8)
- Task: UX-music-commands-studio-scope · Commit: 2dca772f
- Flexible choice: keep `music-studio` as flag-only for navigation (`studio.music` / `studio.combined` / `file.newMusic`); add `studio:music+combined` for music editing + Mix as WAV so Video Ctrl K / menus no longer offer Clip gain / Pan law / Mix as audio; add `studio:not-music` so Music View loses Montage and Media drops Import files/folder/from Library in favour of Add audio… + Import MIDI….
- Why better: commands match the studio that owns them (NN/g #4); no dead music edits in Video; Music Media is music-first.
- Tier: Flexible (UX audit F8)
- Evidence: test/uiReachability.test.ts F8; harness ux-music-commands-studio-scope.mjs shots.

## 2026-11-10 Music — Add audio visible + Edit Music clip / Arrangement (audit F6+F7)
- Task: UX-music-add-audio-visible · Commit: see report
- Flexible choice: empty-song paragraph → primary “Add audio…” + “?” popover (help-text rule); empty audio lanes get the same button; audio track headers get a ⋯ with Add audio… (all via `runCommand('music.addAudio')`). Media menu gains Add audio… (video imports stay until F8 studio-scopes Media). Edit gets “Music clip” (not a second “Clip”) + “Arrangement” holding existing music.* commands so video Clip stays unambiguous until UX-music-commands-studio-scope.
- We did not: change shortcuts (G4), rename video Clip, or hide video Media items in Music (that is F8 / 3490e).
- Evidence: test/uxMusicAddAudioVisible.test.ts + commands.test.ts; harness ux-music-add-audio-visible.mjs shots.

## YYYY-MM-DD <studio/area> — <short title>
- Task: <queue id> · Commit: <hash>
- Board said: <...>
- We did: <...>
- Why better: <usability reason; cite REFERENCE-PATTERNS Pn / NN/g heuristic if relevant>
- Tier: Flexible
- Evidence: <shot paths read, interaction test, click count before/after>

## 2026-11-10 Video / Music Video — one edit toolbar (audit F5)
- Task: UX-one-edit-toolbar · Commit: 991e1e89
- Board said: toolbars are views of one action list (REAPER-style); edit tools belong where editing happens.
- We did: removed the Preview-header Edit tools strip (Split/Blade/Remove/Ripple). Kept Focus in the Preview view cluster. Timeline toolbar is the single edit group (Split, Blade all, Blade, Duplicate, Remove, Ripple) via `commandId` → `runCommand`; `timeline.split` uses `trySplitSelectedMusicAt` so music selection splits music.
- Why better: no duplicate Split/Blade/Remove implementations; one place to edit; registry labels/keys.
- Tier: Flexible (UX audit F5)

## 2026-11-10 Labels — shortLabel + settled names (F10/F14/F16/F19/F20)
- Task: UX-labels-shortlabel (3492e) · Commit: see planning/reports/UX-labels-shortlabel.md
- Board said: Music page tab "Edit"; Music bar Search Ctrl K; Video Quick without studio tabs below 1440; timeline "Click, Ctrl+click…" inline; Preferences "Montage workspace"; mixed Split/Jobs/Player names.
- We did: optional `CommandDef.shortLabel` with pills/tabs/toolbars using `shortLabel ?? label`; settled destination names Split / Trim, Jobs, Media Player; Music tab "Editor"; dropped Music studio-bar Search (top-bar Ctrl K only); Quick studio tabs at ≥700 px like Advanced; timeline selection help behind "?"; Preferences/setup "Open Video Studio in". Inventory "labels differ" 86→59 (intended shortLabels excluded).
- Why better: one name per destination (NN/g #4); no duplicate Search (NN/g #8); help-text rule; Quick matches Advanced navigation (NN/g #4).
- Tier: Flexible (UX audit F10/F14/F16/F19/F20)
- Evidence: planning/app/shots/ux-labels-*.png (Read); harness ux-labels-shortlabel.mjs ALL PASS; unit tests uxLabelsShortlabel + pageDestinations.

## 2026-11-10 Studio bars — one Export, Music Video fits at 1366 (F2+F3)
- Task: UX-combined-bar-fit-one-export (3490a) · Commit: see planning/reports/UX-combined-bar-fit-one-export.md
- Board said: VideoEditorV3 / MainV3 show Edit|Export page tabs plus (on Music Video) a pink Export video; transport and counters in the Music Video bar.
- We did: removed the duplicate Edit|Export page tabs (F10: Edit only meant "you are here"); one primary export per studio bar via the registry — "Export video" (`file.export`) on Video Quick/Advanced and Music Video, "Export mix" (`music.exportWav`) on Music; `studioBarLayout` in headerLayout sizes the combined transport (timecode yields, then Play+Stop) so AI and the full Export label stay on-screen at 1366×768; Quick|Advanced may sit in More when the transport is present.
- Why better: one primary export in every studio (REF P2); laptop Music Video bar no longer clips Export/AI (taskbar-safe / NN/g #8); no second Export control for the same action (NN/g #4).
- Tier: Flexible (UX audit F2/F3)
- Evidence: planning/app/shots/ux-combined-bar-fit-musicvideo-{mirage,light,hc}-1366.png (and video/music); harness ux-combined-bar-fit.mjs ALL PASS; headerLayout tests 12/12.

## 2026-11-09 Studio tabs: none active on a page; Music Video Studio shows them; pill dot in studio colour
- Task: FIX-UX-one-page-selector-review (UIREVIEW D1, D2, D4) · Commit: see planning/reports/FIX-UX-one-page-selector-review.md
- Board said: MainV3/VideoEditorV3 show Video | Music | Music Video (board: "Combined") tabs with the current studio active in every studio; the pill dot is the studio colour.
- We did: (D1) on a page bar (Library, Browser, Split, Convert, Jobs) no tab is checked (no `active`, aria-checked=false); the open project's studio keeps the roving tab stop and a small accent dot (`project-studio`), title "(studio of the open project)". Clicking a tab still opens that studio. (D2) Music Video Studio shows the same three tabs, Music Video checked, under the Video width rules: Advanced bar from 700 px, Quick bar from 1440 px (Quick at 1366 has no tabs, same as Video Quick; measured: Advanced 1366x768 and 1440x900, mirage + light, 0 clipped bar elements). (D4) the pill dot uses existing tokens via `pillDotColour`: Video `--track-5` (blue), Music `--mirage-pink`, Music Video `--mirage-violet`, pages `--muted`, Browser `--ok`. Logic lives in `studioTabStates`/`pillDotColour` (src/shared/pageDestinations.ts).
- Why better: the pill and the tabs give one answer to "where am I" (NN/g #1); all three studios behave the same (NN/g #4).
- Tier: Flexible (reviewer decision in the task's Manager decisions)
- Evidence: planning/app/shots/ops-library-mirage-1440x900.png, ops-musicvideo-advanced-mirage-1440x900.png, ops-musicvideo-advanced-light-1366x768.png; harness 124/124.

## 2026-11-08 All studio bars — ONE page selector, the left pill
- Task: UX-one-page-selector-left · Commit: see planning/reports/UX-one-page-selector-left.md
- Board said: studio boards (MainV3, VideoEditorV3) show a "● <Studio> ▾" pill at the left; BrowserV3/Library boards show a page title. The app had added a second, centred "<Page> ▾" page menu on Library/Browser/Split/Convert/Jobs and Video Quick (owner 2026-11-08 23:09: duplicate selector).
- We did: the centred page menu is removed; the centre shows only the project name + save status. Every studio bar except Home starts with one pill (`pagePill` in Header.tsx): "● Video studio ▾" / "● Music studio ▾" / "● Music Video studio ▾" on studios, "● Library ▾", "● Browser ▾", "● Player ▾" etc. on pages. Its menu: the three studios, a separator, then the seven pages of the shared list `src/shared/pageDestinations.ts` (Home, Library, Player, Browser, Split, Convert, Jobs), which Home's tab row now also reads; each item runs its registry command (studio.*, file.home, workspace.*, player.open), so Ctrl K lists the same destinations. The Video | Music | Music Video tabs stay beside the pill where they were, except Video Quick below 1440 px wide, where they give way (measured: the AI button was clipped by ~20 px at 1366x768); the pill lists the studios there. ~~Music Video Studio keeps no tabs (as before).~~ Superseded by the entry below. Home keeps its own tab row, no pill. The pill's aria-label starts "Page: <name>" (screen readers, and the qa:ui harness finds it by that name).
- Why better: one control for one job, always in one place (NN/g #4 consistency; UX philosophy duplication rule); the current page or studio is named at the left (NN/g #1).
- Tier: Flexible (owner decision 2026-11-08 23:09)
- Evidence: test/pageDestinations.test.ts; planning/app/checks/ux-one-page-selector-shots.mjs 92/92 at 1366x768 + 1440x900, mirage + light; shots planning/app/shots/ops-*.png (read).

## 2026-11-08 Browser — open-box state on the toolbar, one homepage button style, small lows
- Task: 3451yi1b1a FIX-browser-boxes-review3 · Commit: see report
- Board said: BrowserV3 right panel marks the active panel tab; card buttons share one bordered style.
- We did: (M2) the toolbar button of the open box is pressed: Bookmarks/History via a new opt-in shared Toolbar `pressedLook` (ui.css: selected-token background + accent border, Highlight outline in forced colours); the pink Media button keeps its fill and gets accent-2 + an inset ring; the ⋯ button (it opens Browser settings) gets the same selected tokens through a new optional `pressed` prop on the shared Menu (aria-pressed). Tooltips of an open box button end in "open. Click again to close it". Opt-in, not global, so no other studio toolbar (Video timeline density/snap, Player queue) changes look in this task. (M1) Settings homepage: field + "Save" + one "Use…" menu (Use current page / Use Google / Use blank page, none removed), both bordered secondary; the card gets a "Homepage" heading and the field is labelled "Homepage address" (L4). (L1) tab × is a 20 px muted glyph button. (L2) side-box media pictures use object-fit cover in their 40 px square (contain elsewhere, e.g. dialogs, keeps the earlier "shown whole" rule). (L3) Media "Select all"/"Clear" are bordered secondary buttons. (L5) "Delete all bookmarks" is danger-styled from the start; the click-again confirm stays. (L7) every box header is 32 px; the "Clear history…" header button is a compact secondary button. L6 (Private eye-slash glyph): kept, the tooltip names it and the toggle shows pressed while private; a mask glyph would need a new icon family decision. L8 (locked card title alignment): unchanged in this task (optional low; the card reuses the shared lock-card/SecretPad layout, and a Browser-only alignment would fork it).
- Why better: system status visible (NN/g #1): which box is open and that the button closes it; one visual weight per action group; destructive action recognisable.
- Tier: Flexible
- Evidence: test/browserBoxes.test.tsx (aria-pressed only on the open box button, presets still call useCurrent/prefs); shots in planning/reports/FIX-browser-boxes-review3.md.

## 2026-11-08 Browser — side boxes: card rows, rare actions behind menus/tips
- Task: 3451yi1a FIX-FIX-browser-bar-panels-lock-previews-review · Commit: d9d6cb4a
- Board said: BrowserV3 right panel (~324 px) with rounded bordered cards 12 px inside the edge; no History/Settings box on the board.
- We did: one side-box CSS block for Media/Bookmarks/History/Settings (12 px inset, stable scrollbar gutter, card rows, panel 324 px). Media: filters as one SegmentedControl + Scan again icon button; "Hide small images" (detail in tooltip); selection row only when items can be picked, bulk Download N / Extract & Convert… only when something is ticked (so no disabled primary block, review #12); row Download and Open as icon buttons (title gets the width); "Where the files go, range…" summary renamed "Download options". History: card rows (title; site · time; bin icon); the 4 Clear ranges moved into one "Clear history…" menu in the header with a confirm card (ranges and Security copy unchanged). Settings: single-column card groups; popups, custom search and media-extraction explanations behind "i" tips; Security link is a button. Bookmarks: list first; "New folder" icon reveals the name field; right-click hint behind "i"; edit/delete icons; duplicate "Show bookmarks bar" checkbox removed (kept in Settings, ⋯ menu, Ctrl+Shift+B, Tools menu).
- Why better: primary content first, rare/destructive actions one step away (priority tiers); no truncated values; owner help-text rule.
- Tier: Flexible
- Evidence: planning/app/shots/fix-browser-{media,media-selected,bookmarks,history,settings}-mirage{,-1366}.png; harness measures 13 px inset, 8 px clear of the scrollbar, one filter row, one-line titles, all Settings values fit at 1440 and 1366.

## 2026-11-08 Browser — Lock Browser vs app Lock
- Task: 3451yi1a · Commit: d9d6cb4a
- Board said: n/a (owner: visible Lock button in the Browser toolbar).
- We did: the Browser toolbar lock uses its own glyph (page frame + padlock) and shows the text "Lock Browser" at windows ≥1400 px wide; tooltip "Lock Browser: hides the Browser pages until you enter your PIN or password (the app stays open)". The menu-row "Lock" (app lock, Ctrl+L) is unchanged. Private gets an icon (eye with stroke) + tooltip with Ctrl+Shift+N. Star is a plain glyph, yellow/filled when set.
- Why better: same glyph for two scopes was confusing (review U1); icon-only toolbar now consistent (U4).
- Tier: Flexible
- Evidence: harness `locks` step (glyph paths differ; label shown at 1440, hidden at 1366), fix-browser-media-mirage.png / -1366.png.

## 2026-11-08 Music — one output meter (status-bar "Output" meter removed)
- Task: 3451yg1a FIX-UX-music-docked-mixer-and-meter-strip-review · Commit: see report
- Board said: MainV3 has one output meter strip under the transport; the status bar shows only text.
- We did: removed the status-bar "Output" level meter in the Music studio; the transport meter strip (12 bars + held peak dB) is the one output meter. The same output level stays in Audio setup (Output meter) and on the Master strip meter.
- Why better: two meters showing the same signal on one screen compete for attention (NN/g: aesthetic and minimalist design); nothing is lost.
- Tier: Flexible
- Evidence: planning/reports/fidelity/music-arrange-mirage-1440x900.png; ux-music-mix-shot "one output meter on screen".

## 2026-11-08 Music — playhead scrub track shares the meter row
- Task: 3451yg1a · Commit: see report
- Board said: one compact meter row under the transport, no extra bar.
- We did: the transport's playhead scrub control (click/drag/keyboard seek, loop range) is now a slim line in the meter row, to the right of the meter, instead of its own full-width bordered box.
- Why better: no empty-looking full-width box; the control keeps working and keeps its keyboard access.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "meter strip and scrub track are one compact row".

## 2026-11-08 Music — faders fill the mixer panel; "fader height" is now the minimum
- Task: 3451yg1a · Commit: see report
- Board said: MainV3 docked faders reach the bottom of the dock; MixerV2 faders fill the view.
- We did: in the docked mixer and the Mix view the fader + meter row grows to fill the panel height. The ⋯ menu "fader height" control (−, slider, +) keeps working and sets the smallest fader height (default 90 px = the minimum token); below it the panel scrolls instead of shrinking faders. The old "+70 px in the Mix view" rule is gone (filling replaces it).
- Why better: no unused space under short faders, and M/S + routing stay on screen at 1366x768.
- Tier: Flexible
- Evidence: music-arrange/mix shots at 1440x900 and 1366x768; ux-music-mix-shot checks.

## 2026-11-08 Music — insert-effects limitation notice is a dismissable banner
- Task: 3451yg1a · Commit: see report
- Board said: no raw sentences in the working UI; notices are shared banners.
- We did: same condition and text, shown with the new shared `Notice` (warning icon, tinted, padded, ✕). ✕ hides it for this app session (session storage, keyed by the text, so a different limitation shows again). Mix render still refuses on its own.
- Why better: readable, clearly a notice, and out of the way once read.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "insert notice uses the shared Notice".

## 2026-11-09 Video bar — estimate chip is Primary, tools give way to More first
- Task: FIX-video-bar-narrow-estimate-and-overflow · Commit: see report
- Board said: estimate chip before Export in every studio bar (owner 2026-11-08 14:53); More ▾ as in the Music bar.
- We did: row-2 give-way order is Quick/Advanced switch, then narrower tabs, then AI, and the estimate only below 1024 px; Quick bar chip uses the short form under 1440 px; the overflow is "More ▾" placed before AI and lists only what no longer fits (the Advanced bar no longer repeats "Export estimate…").
- Why better: export cost stays visible at small windows; no duplicated controls.
- Tier: Flexible
- Evidence: fix-video-bar-*-{1024x768,1280x800,1366x768}.png; check fix-video-bar-narrow.mjs.

## 2026-11-10 One transport per studio (audit F4)
- Task: UX-one-transport-per-studio · Commit: see report
- Board said: transport in the studio bar / Preview (single transport, Ableton/Pro Tools reference in the audit).
- We did: new `hideTransport` prop on TimelineView; App passes it for the Advanced timeline (Video and Music Video) whenever the Preview is docked. The detached timeline window (ViewApp) and a timeline in the main window while Preview is popped out keep the toolbar transport, so a visible transport always exists.
- Why better: no duplicate Play on one screen; shortcuts and registry commands unchanged.
- Tier: Flexible
- Evidence: typecheck + transportBarClass test only; harness DOM check not run (see report).

## FIX-TL-sequence-tabs-review: unreadable extra sequences are omitted from the tab strip
- Task: FIX-TL-sequence-tabs-review · Commit: see report
- Board said: none (no board for the strip).
- We did: kept `openableSequences` omitting a sequence whose arrangement this build cannot read (no notice). The data stays in the project file untouched; the strip only lists what can be opened and edited.
- Why better: a dead tab would offer an action that cannot work, and a toast on every project open is noise; nothing is deleted or rewritten, so a newer build still sees the sequence.
- Tier: Flexible
- Evidence: test/sequenceNav.test.ts ('openableSequences skips unreadable entries'); single-sequence and Light/High-contrast shots in planning/app/shots/tl-sequence-tabs-*.png.

## FIX-MC-switch-review: multicam bar shows angle gaps; no per-angle proxy label
- Task: FIX-MC-switch-review · Commit: see report
- Board said: none (no board for the switch bar).
- We did: an angle whose file is not found shows "· OFFLINE", one removed from the project "· MISSING" (dashed, error styling, tooltip reason); a cut to it (button, keys 1-9, next/prev) is refused with that reason. No proxy/degraded label on the bar: the preview proxy is a per-file engine detail with no per-angle state in the project, so a label would be a guess.
- Why better: a gap is visible before the user cuts to it; nothing silently plays black.
- Tier: Flexible
- Evidence: test/multicamGap.test.ts; planning/app/checks/mc-switch-ui.mjs (third angle with no source); planning/app/shots/mc-switch-bar-1366x768.png.

## UIREVIEW-mixer-owner-pass: docked tools must not starve strips
- Task: UIREVIEW-mixer-owner-pass
- Decision: strips (Primary) keep full height; docked tools (Secondary) get a capped, scrolling area; floating panel sizes to its content.
- Tier: Flexible
- Evidence: planning/reports/UIREVIEW-mixer-owner-pass.md

## UIREVIEW-FIX-mixer-owner-pass-review: strip output row is Primary, tools must not clip it
- Task: UIREVIEW-FIX-mixer-owner-pass-review
- Decision: the docked tools cap fixed the fader and M/S/R rows but still clips the strip output row and, at 1366x768, hides the tools below the fold. Parked in queue-hold (review-loop cap).
- Tier: Flexible
- Evidence: planning/reports/UIREVIEW-FIX-mixer-owner-pass-review.md

## UIREVIEW-NODE-comp-fix: Node view lock = selected layer; draft does not drive preview/export
- Task: UIREVIEW-NODE-comp-fix · Commit: see report
- Board said: none (honesty / Layers inspector Node view).
- We did (accepted from FIX-NODE-comp-review): pass `locked={!!layer?.locked}` into NodeCompPanel (project lock never reaches the panel — App shows the lock card); node-only Notice states preview and export still follow the layer stack until the graph maps again or Back to layers.
- Why better: Node view cannot bypass a locked layer; creators are not misled that a node-only draft is what they will export.
- Tier: Flexible
- Evidence: planning/reports/UIREVIEW-NODE-comp-fix.md; planning/app/shots/nodecomp-{locked,actions,unmapped,*}-*-1366x768.png

## NOTES-suite-docs: Documents writing chrome (SuiteUI-documents)
- Task: NOTES-suite-docs · Commit: see report
- Board said: tab bar with active tab, uppercase metadata line (DOCUMENT · LYRICS · … · PAGE WIDTH MEDIUM) above the text, right Inspector with collapse button (Backlinks / Outline / Stats cards), "Writing mode" button that collapses chrome.
- We did: metadata line + rule above the editor; active tab gets an accent underline + aria-current; page width Narrow/Medium/Wide/Full as a labelled SegmentedControl in the Documents bar (remembered locally); right Inspector (stats card + the existing Tools details for outline/lyrics/links/tasks/versions/chords) with an icon collapse and an "Inspector" reopen button; Writing mode toggle (aria-pressed, Esc leaves) hides list, create buttons, rename row, inspector and an unused find row; compact stats line under the text. Two Ctrl K commands (held, Ctrl K only).
- Kept, not board: the left document list (board has none; hiding it would remove a feature — writing mode hides it instead); the editor stays a plain text area (board's rich lyric rendering with chord colouring, playhead line highlight and empty-section card belongs to the ProjectNotes lyrics surfaces, not this slice); the board's tempo field is not added (tempo lives in the transport).
- Why better: same chrome serves every text/script document; nothing new is clickable unless it works; inspector panes stay mounted when collapsed so their Ctrl K toggles keep working (a toggle reopens the inspector).
- Tier: Flexible
- Evidence: planning/reports/NOTES-suite-docs.md; test/documentsWritingMode.test.tsx (harness paused: no app shots)
