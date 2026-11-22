# What's new and Help replay
Help > What's new lists features that are built in this app build. You can dismiss the dialog any time. Help > Replay intro shows the short existing-user introduction again without changing Setup or your projects. The optional demo project shows the music items that shipped with the list; nothing is downloaded and no outside recordings are used.

## Use it — What's new
1. Choose **Help > What's new…** (also in Command Search).
2. Read the list. Each item says what it is and whether it needs the audio service.
3. Choose **Close** to dismiss the dialog. Nothing is saved to your projects.
4. Optional: select **Open demo project**. You get a new, unsaved project in Music Studio with two instrument tracks, Keys and Bass, each with a MIDI clip of eight bars at 110 BPM.
5. Press play to hear it if the audio service is running. Save only if you want to keep the copy; your own projects are never changed.

After an update, a short What's new notice may appear once while your profile is unlocked (Preferences → Updates → **Show What's New after updating**). Closing that notice records that you have seen this version so it does not keep returning.

## Use it — Replay intro
1. Choose **Help > Replay intro** (or find it with Command Search).
2. Read the short introduction. It does not re-run Setup and does not change folders, protection or projects.
3. Dismiss it when you are done. Setup remains available from the Settings menu (**Setup…**) if you need it.

More on first start and Setup: [First start, intro and installer](settings/first-run-and-installer.md).

## Release 1.7.3: Image Studio for creators
- **Masks and local adjustments**: shape, brush, eraser, lasso and gradient masks with local edits; all stored as additive data, originals untouched.
- **Brushes and retouch**: a brush engine (opacity, flow, spacing, smoothing, pen pressure, presets) and eight retouch tools (clone, heal, spot heal, dodge, burn, blur, sharpen, smudge).
- **Filters**: ten still filters as editable, removable entries in the edit stack.
- **Photo merges**: panorama, HDR and focus stack, run through the Jobs list.
- **Thumbnail maker and social templates**: platform sizes from dated tables in the app, A/B export. No posting to platforms and no network calls.
- **Safer exports**: Image Studio only writes to locations you chose in a save dialog; app data and protected folders are refused.

## Release 1.7.2: Image Studio first slice
- **Non-destructive edits**: your original pictures are never modified; edits are saved alongside and exported as new files.
- **Culling in the Library**: star ratings, flags, colour labels and 2-up / 4-up compare.
- **Metadata privacy**: stripping or keeping EXIF/GPS on export is an explicit choice. Edited exports that keep metadata carry EXIF, colour profile and XMP over with Orientation reset to 1.
- **Copy and sync edits** across a checklist of images through the Jobs list.
- **Large images** use named memory and time budgets, fail with a clear message instead of freezing, and graded export no longer blocks the window.
- **Keymap presets** for pixel editing and for layout and vector work, plus rotate and reset commands in Ctrl K.
- No network calls; no RAW lens-correction database is included.

## Release 1.7.1: Live Studio broadcasting (off by default)
- **Still switched off in installed apps.** Live Studio stays behind its development flag, so you will not see Go Live yet. The notes below describe what is built and tested for later.
- **Go Live**: stream to a destination you type yourself, only after you choose Go Live. There are no default endpoints and nothing is sent before that. A visible on-air indicator and one-click Stop are always shown, and the privacy curtain also covers the broadcast.
- **Stream keys** are kept in secure operating-system storage. They are never written to project files or logs.
- **Chat and alerts** use your own account, and only after you start the sign-in. Moderation actions such as block and revoke are included.
- **Scheduled Go Live** needs Live Studio switched on and an acknowledgement in the editor before it starts.
- Real streaming to a platform has not been tested with a live service yet; tests use a local loopback server only.

## Release 1.7.0: Live Studio core (first slice, off by default)
- **Live Studio is not switched on in this release.** It sits behind a development flag that cannot be turned on in an installed app, so you will not see a Live workspace yet. The notes below describe what is built and tested for later.
- **Scenes and sources**: a scene model with sources, a local program record through the shared capture engine, and OBS scene-collection import that only reads the file.
- **Browser sources**: only web addresses you add yourself, in a sandbox that keeps nothing between sessions. Protected profiles and protected media refuse them.
- **Filters and templates**: live-safe filters, and scene templates with a title and colours.
- **Privacy curtain**: one action puts a safe slate in place of the picture. It is enforced again in the main process, so hidden content never leaves, and Stop always works.
- **Auto-framing and blur**: face tracking uses an optional face model you download yourself with a button. Nothing is fetched on its own. Blur and background removal use a simple method; no segmentation model is included.
- **Virtual camera**: a test sink only. No driver is installed, and Windows, macOS and Linux report the virtual camera as **unavailable**.
- Everything starts from your action, with a visible indicator and one-click Stop.
- Not in this release: broadcasting or streaming to any service (1.7.1, also off), a virtual camera for other apps (needs a signed driver and an owner decision), and background-removal models. Real camera and device checks have not been done yet.

## Release 1.6.24: Documents core (first slice)
- **Documents workspace** inside a project: documents open, edit and recover with the project; in a protected project they stay inside the encrypted project data.
- **Script, mind maps and math**: script writing, mind maps and LaTeX math rendered with KaTeX (MIT).
- **Timecode, lyrics and outline**: timed notes with timecode, line-level lyrics, and an outline view.
- **Backlinks, tasks and versions**: links between documents, a task list per document, and document versions.
- **Chord track** for songs, as a document.
- **PDF annotate and visual stamp**: create a blank PDF, add highlight, note and ink marks, and apply them to a working copy; the original bytes are kept. A **visual stamp** is a picture only: it is not a legal electronic signature or certificate. Form fill works only where a PDF already has form fields; otherwise the app says it is not available.
- Not in this release: cryptographic or certificate PDF signing, syllable-level lyrics, a page-image PDF viewer, deep version compare, and a project-wide task inbox (tasks are per document). Documents on macOS and Linux are not verified.

## Release 1.6.23: Capture engine core (first slice)
- **Capture engine** behind the capture setting: recording core with a visible indicator and Stop, separate audio tracks, markers and save-last, capture profiles (stored encrypted), scheduled recording with a visible countdown and Cancel, and quick trim that saves a new clip and never changes the original.
- Recording only ever starts from your action or a schedule you armed, and stops keep what was recorded.
- **Game capture** uses Windows operating-system capture APIs only (no injection, no overlay, no anti-cheat workaround). The adapter and its honest "unsupported" notices are in; the native Windows capture binding is **not in this release**, so game capture does not record yet. macOS and Linux capture are not verified and are labelled that way.
- A 4K60 budget and preview/export parity notes are documented; the figures are estimates, not a measured soak.
- Not in this release: advanced time-lapse, Capture depth (panel polish), Documents, and live streaming. Real-device recording evidence is still pending.

## Release 1.6.22: Shared layers (first slice)
- **Layers** on the timeline with **blend modes**; preview and export use the same blend maths.
- **Masks and garbage mattes**: rectangle, polygon and Bezier masks with feather, on clips, overlays, adjustment layers and scene panels. Export draws the mask into the picture. Keyframed masks export frame by frame on clips and panels. Keyframed masks on layers are **not animated in the preview** yet (the Inspector says so); export is not affected.
- **Luma key**: key out light or dark areas, with preview and export sharing one key.
- **Adjustment layers**: a colour grade that affects only what is below it.
- **Picture-in-picture and split templates**: small, medium and large PiP placements and split-screen templates, with an Inspector section and a Ctrl K command to add a bottom-right PiP.
- **Match others to this**: reuses the Match colour tool to match other shots to the selected one, as editable adjustments in one undo.
- Not in this release: depth, relight, noise reduction, rolling-shutter, hyperlapse, chroma key, Capture, Documents, and a GPU compositor.

## Release 1.6.21: Shared effects (first slice)
- **Value and speed graph** for animated properties: the keyframe diamond in the Inspector opens a graph of the selected property. Keyframes are the same ones saved in your project.
- **Panel motion**: fade, slide, zoom and stagger recipes for scene panels, plus a layout morph between panel rectangles. Preview and export sample the same keyframes. Text letter-by-letter motion is **not in this release**.
- **Film looks**: **Grain** and **Soft glow** join Vignette in the Effects filter palette.
- **Effect presets**: named effect stacks, transition sets and looks are kept in a profile-local store (sealed on protected profiles) with file import and export. Open **Tools › Preset browser…** (or Ctrl K) to search, favourite and tag them, then **Apply to selection** in one undo.
- Not in this release: brand kit, particles, shared layers, capture, and lens-database (Lensfun) profiles.

## Release 1.6.20: Curves, wheels, scopes, scenes
- **Curves and colour wheels** in Selection → Colour: RGB and per-channel tone curves plus lift/gamma/gain wheels with master sliders. Preview and export use the same bake. Hue-vs-saturation is not available yet.
- **Video scopes**: a floating Scopes panel next to Preview with Waveform (luma and RGB parade), Vectorscope with a skin-tone line, and Histogram, sampled from the graded picture. **Pause on play** freezes it during playback. It does not change export pixels.
- **Match colour** (auto): pick a reference and a strength; the result is written as ordinary editable grade adjustments, one undo. No model or network is used.
- **Copy and paste a look**: Edit → Copy Attributes / Paste Attributes can carry colour correction, curves, wheels, LUT and filters to other clips in one undo. Selection → Colour → **Look presets** saves and applies named looks (grade, LUT choice and filters; never media paths).
- **Scene detect and apply** (opt-in): detect cuts in a clip with progress and cancel, then apply them as subclips and timeline markers in one undo. The Library **Shots** filter lists them. Originals are never re-encoded.
- **Optional enhance model packs** (Real-ESRGAN x4, RIFE): download, resume, verify and remove from the local models panel. Only the model files are downloaded, and only when you choose. Still-image and video enhance jobs are **not in this release**.

## Release 1.6.19: Colour grade, LUTs, lens, HEIC
Help pages live under Video in Offline reference (and Ctrl K help pages).
- **Colour correction** on a clip (Selection → Colour): exposure through vibrance, lift/gamma/gain wheels, RGB curves, match colour, Graded/Split/Before compare. Preview and export share one baked 3D LUT.
- **User LUTs**: import Iridas/Adobe `.cube` into the Library, intensity and order vs colour; Clear LUT leaves the grade alone.
- **Export grade as LUT**: bake the grade (optional active user LUT) to a `.cube` at 17³ / 33³ / 65³ with colour-space metadata.
- **Lens correction**: synthetic Mirage profiles or imported JSON; optical distortion / CA / vignette (not creative Look filters).
- **HEIC/HEIF** photos: Windows prefers the OS HEIF decoder, with bundled libheif as fallback; Convert shows a Decoder badge.
- **Camera RAW** stills are still unsupported — convert to JPEG/PNG/TIFF/HEIC first ([Camera RAW stills](video/raw-stills.md)).

## Release 1.6.18: AI foundation
Everything here is off until you switch it on, and nothing is sent anywhere in local-only mode.
- Online AI providers: in Settings, **Use online AI** (with a spend confirmation) reveals Provider, address, model and key fields, **Test connection**, **Refresh models** and **Remove this provider**. Keys are not sent to a different address.
- Local AI models and runtimes: a local-models panel in the same settings; downloads and removal need your opt-in, and restricted profiles cannot download or remove models.
- Analysis cache and search: clip analysis results and search vectors are cached; in protected profiles they are stored encrypted and cleared when you lock.
- Smart search: search everything by meaning across your library (also in Command Search, **Ctrl+K**).
- Colour scopes and grade curves/wheels now follow the theme (Light keeps a dark scope canvas).

## Release 1.6.17: Core editing workflow
Editing additions in this release. Each has its own help page; open it from Help or Command Search (**Ctrl+K**).
- Source monitor with in/out marks, three- and four-point edits, subclips, trim, and J/L cuts, all reachable from the keyboard (see Keyboard editing).
- Review-copy burn-in on export.
- Generators (for example colour, gradient, countdown) and a credits editor that inserts a credits roll; they follow the same preview and export result.
- Clip loudness: Normalize replaces any manual gain (Undo restores it), and a noise gate with Threshold, Attack and Release.
- Marker and chapter export.
- Cut to beat keeps locked clips and scene order.
Not covered here: the Home/Quick/Story entry-point redesign is a design proposal only and is not in this build.

## Shortcuts
No dedicated shortcut. Use the Help menu or Command Search (**Ctrl+K**).

## What is left out
- The demo is never written over a project file, and opening it asks about unsaved work first, as New does.
- No media from outside the app and no network use for the demo.
- Music-video tools planned for 1.6.15 (beat analysis, cut to beat, anchors, lyrics, and related pages under [Music Video tools](music-video/README.md)) are not listed in What's new until each feature ships and is reachable in the build.

## Limits
- Sound depends on the audio service on your computer. If it is not running, you can still see and edit the MIDI notes in the demo.
- The dialog lists only features that are finished in this build. Incomplete or flagged work is not presented as ready.
- Live transport meters may stay silent for a short play of the built-in Keys/Bass demo even when Audio is ready; File > Export > Mix as still renders the demo (non-silent WAV). Offline Mix as is the reliable check that the MIDI sounds.
- Replay intro never unlocks a locked profile and never opens a Private Browsing window before unlock.

## Evidence
Release 1.6.9 (PQ-7 + PQ-7b) for the demo list and Open demo project. Unit tests: `test/demoProject.test.ts`, `test/commands.test.ts`, `test/uiReachability.test.ts`. In-app check: `planning/app/checks/pq7b-whats-new-demo.mjs` **ALL 17 CHECKS PASSED**. Screenshots: `planning/app/shots/pq7b-whats-new-dialog.png`, `pq7b-music-demo.png`, `pq7b-demo-after-mix.png`. Report: `planning/reports/PQ-7b.md`.

1.6.15 (R14-whats-new-i18n): help scaffold for dismissible What's new + Help replay; PQ-3 catalogue keys for What's new item and dialog chrome strings (`whatsNew.*`); shared `whatsNewItems(locale)` / `whatsNewChrome(locale)` for English and `en-XA` pseudo-locale. Dialog chrome wiring in the renderer remains a follow-up (lane A). Report: `planning/reports/R14-whats-new-i18n.md`.
