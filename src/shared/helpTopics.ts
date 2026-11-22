/**
 * The Tutorial's topics: plain-language help for every part of the app, written against the
 * labels the app shows today. Tours (the "Show me" buttons) are defined in `tours.ts`.
 */

import type { TourId } from './tours'

export type { TourId }

export type HelpTopicId =
  | 'getting-started' | 'quick-montage' | 'advanced-editing' | 'layouts' | 'music-mixer' | 'effects' | 'backgrounds'
  | 'scenes' | 'overlays-titles' | 'export' | 'convert' | 'split-trim' | 'library' | 'conform' | 'protection' | 'troubleshooting' | 'browser' | 'profiles' | 'media-search' | 'assistant'


export interface HelpSection {
  heading?: string
  /** Plain paragraphs. */
  text?: string[]
  /** Numbered steps (actions in order). */
  steps?: string[]
  /** Short bullet points (tips, limits, what is/isn't affected). */
  points?: string[]
}

export interface HelpTopic {
  id: HelpTopicId
  title: string
  /** One sentence shown in the topic list and search results. */
  summary: string
  /** Extra search words (synonyms users might type). */
  keywords: string[]
  /** Workspace the topic is about, so the panel can offer it first there. */
  view?: 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'
  /** The page tour that demonstrates it, if any. */
  tour?: TourId
  sections: HelpSection[]
  related?: HelpTopicId[]
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    summary: 'The five workspaces, Quick and Advanced Mode, projects, settings and where to find help.',
    keywords: ['start', 'begin', 'overview', 'tabs', 'workspace', 'project', 'save', 'open', 'autosave', 'recover', 'demo', 'settings', 'tooltips', 'help', 'shortcuts', 'new', 'home', 'name', 'profile'],
    view: 'montage',
    tour: 'quick',
    sections: [
      {
        heading: 'The workspaces',
        text: ['The tabs at the top switch between five workspaces. Switching never stops running jobs.'],
        points: [
          'Montage: build the video. Quick shows guided steps with the essentials; Advanced shows the media, preview, properties and timeline side by side. Both edit the same project.',
          'Library: media kept for reuse in any project, with folders, collections, favourites and finished exports. Resting the pointer on a video or GIF card (here, in Media and in Convert) plays a short muted preview.',
          'Convert: turn files into other formats or sizes.',
          'Split / Trim: cut any video or sound file into parts or extracts.',
          'Jobs: exports, conversions and splits run here in the background, one after another, and are remembered if the app closes.'
        ]
      },
      {
        heading: 'Projects',
        points: [
          'Project ▾ has New project (Ctrl+N), Open… (Ctrl+O), Open recent, Save (Ctrl+S), Save as… (Ctrl+Shift+S) and Rename….',
          'The project name and Saved / Unsaved show at the top. Undo (Ctrl+Z) and Redo (Ctrl+Y) are next to them.',
          'Click the project name (or press F2 in the top bar) to rename the project: Enter keeps the new name, Esc cancels. A saved project is saved and its file renamed in the same folder; rename it again to undo. A name already used in that folder is refused, with a free one such as “Name (2)” offered.',
          'Your work is autosaved. If the app closes unexpectedly, the next start offers the recovered changes: Keep changes, or Discard and open saved file.'
        ]
      },
      {
        heading: 'Home page',
        points: [
          'The app opens on a home page with your name. Click your tile (or press Enter on it) to go in. With an app lock it leads to the unlock screen; without one the app opens straight away.',
          'Without an app lock, tick "Open automatically next time" to skip the home page. Your name and this choice are in Settings → Profile….',
          'Your name stays on this computer and is never put into exports. It is shown before unlocking, so it is stored unencrypted.'
        ]
      },
      {
        heading: 'Settings',
        text: [
          'Settings ▾ holds Performance… (hardware and how much of the computer jobs may use), Security… (app lock, recovery and encryption), Storage and cache… (disk space used by caches), Profile… (your name on the home page, and whether the app opens without it), Preferences… (start-up mode, tooltips, workspace layout, recent list) and Setup… (the step-by-step setup again; nothing changes until you apply it).'
        ]
      },
      {
        heading: 'Help while you work',
        points: [
          'Point at a control, or reach it with Tab, for a short tooltip. Change the wait or turn them off in Settings → Preferences → Tooltips.',
          'The ⓘ buttons explain a section in more detail. They and the Tutorial work even with tooltips off.',
          'The Tutorial button opens these topics. "Tour this page" points at the real controls one at a time; nothing in your project changes.',
          'Open the demo project (in the Tutorial) opens a separate, untitled practice project with generated sample clips and music. You are asked about unsaved changes first, and your project file is never overwritten.'
        ]
      }
    ],
    related: ['quick-montage', 'advanced-editing', 'troubleshooting']
  },
  {
    id: 'quick-montage',
    title: 'Making a montage in Quick Mode',
    summary: 'Five guided steps: Media, Layout and timing, Music, Preview and Export.',
    keywords: ['quick', 'easy', 'simple', 'steps', 'add', 'import', 'media', 'photos', 'videos', 'drag', 'drop', 'randomize', 'shuffle', 'length', 'duration', 'music', 'export'],
    view: 'montage',
    tour: 'quick',
    sections: [
      {
        heading: 'The five steps',
        text: ['Choose Quick at the top of the Montage workspace. The numbered steps jump to their sections; a ⚠ means a step has something to check.'],
        steps: [
          'Media: Add files, Add folder (tick "subfolders" to include them), From Library…, or drop photos, GIFs, videos or folders onto the list. Sound files dropped here go to the music.',
          'Layout and timing: pick a layout and set Item length, how long each photo, GIF and video stays on screen.',
          'Music: Add music or From Library…. Songs play one after another. Under Video length, choose whether the video follows the media or the music.',
          'Preview: play the montage as it will be exported (at a lower resolution), with the lengths of the media, music and video below.',
          'Export: check the Export settings (size, frame rate, quality), then press Export video….'
        ]
      },
      {
        heading: 'Useful while building',
        points: [
          '🔀 Randomize shuffles the order of the media.',
          'Click, Ctrl+click or Shift+click to select items; Remove takes them out of the project (the files stay on disk).',
          'Titles adds a title over the montage, an intro or outro (Add intro, Add outro), or another scene of its own (Add scene…).',
          'More options holds overlays, filters and transitions, sound levels, and exporting several videos at once.',
          '"Est. export" next to Export shows how long the export will take on this computer.'
        ]
      },
      {
        text: ['Everything set in Quick Mode is kept when you switch to Advanced for finer control.']
      }
    ],
    related: ['advanced-editing', 'layouts', 'export']
  },
  {
    id: 'advanced-editing',
    title: 'Advanced Mode and the timeline',
    summary: 'The four regions, selecting and editing clips on the timeline, the clip inspector and titles.',
    keywords: ['advanced', 'timeline', 'clip', 'edit', 'select', 'split', 'cut', 'duplicate', 'remove', 'delete', 'inspector', 'properties', 'undo', 'redo', 'title', 'rename', 'crop', 'flip', 'zoom', 'snap', 'trim', 'drop', 'replace', 'insert'],
    view: 'montage',
    tour: 'advanced',
    sections: [
      {
        heading: 'The regions',
        text: [
          'Advanced shows Library (your Media and Music) on the left, Preview in the middle, Properties on the right and the Timeline at the bottom. Drag the dividers to resize them; ⇤ ⇥ ⤓ hide a region and clicking its folded edge brings it back.',
          'Properties holds Clips, Overlays, Titles & text, Layout and panels, Effects, Sound, Item length and an Export summary. Size, frame rate, quality and Several videos are in the Export step (Quick) and the export dialog.'
        ]
      },
      {
        heading: 'Editing on the timeline',
        points: [
          'Click a clip to select it, Ctrl+click to add, Shift+click for a range, or drag across clips. Ctrl+A selects all; Esc clears.',
          'Split (S) cuts at the playhead, Duplicate (Ctrl+D) copies, Remove (Delete) takes clips off the timeline (the media stays in the project).',
          'Select matching ▾ finds clips with the same file, type or filter.',
          'Drag clip edges to trim. With Snap ticked, trims line up with the playhead and clip and scene edges; hold Alt to bypass. Use − ↔ + (or the -, 0 and + keys) to zoom.',
          'Once edited by hand, later media or setting changes show "Library or settings changed · Rebuild…". Rebuilding discards hand edits; Undo brings them back.'
        ]
      },
      {
        heading: 'Clips and titles',
        points: [
          'Clips (in Properties) changes length, filter, "Transition in", overlays, flip, crop, volume and EQ for the selected clips. "Apply to all occurrences of this source" copies them to every use of the same file.',
          'Right-click a clip for "Title this clip…", "Rename … in this project…" and "Select every use of this file". Titles replace the file name on screen; the file itself is never renamed.',
          'After adding files, "Give them titles…" names them all at once.',
          'Drag items from Media (or Library items) onto a panel of the preview: the panel lights up and a note says what the drop will do. Dropping replaces the clip shown there, keeping its place, length and settings (a shorter video loops; with several items, the first is used). Hold Shift to insert them before that clip instead, in order: later clips of that panel move later and the note shows the time added. A panel that has run out of clips is filled to its end. Locked items are refused; Library items are never changed. One Undo takes a drop back.',
          'Framing a clip: double-click a panel of the preview (where no text or overlay is drawn), or click it and choose "Frame this clip". Drag to move the picture inside the panel (it never goes past the picture\'s edges), use the mouse wheel or + and - to zoom about the pointer, and the arrow keys to nudge (Shift: 10 pixels). Enter, Done or a click outside the panel keeps it; Esc or Cancel puts it back. Reset framing goes back to the panel\'s own Fit or Fill. It changes this clip only (its crop) and is one Undo step. Under Fit the whole picture shows, so there is nothing to pan until you zoom in (or choose Fill for the panel). Locked media can\'t be framed.'
        ]
      },
      {
        heading: 'View ▾',
        text: ['Focus preview, Expand all sections, Collapse all sections and Restore workspace (resets this mode\'s sections and region sizes).']
      }
    ],
    related: ['effects', 'layouts', 'overlays-titles']
  },
  {
    id: 'layouts',
    title: 'Layouts, scenes and panels',
    summary: 'Fixed and automatic layouts, the layout designer, panels, mirrors, gaps and framing.',
    keywords: ['layout', 'grid', 'panels', 'split screen', 'scenes', 'automatic', 'fixed', 'designer', 'mirror', 'gap', 'background', 'framing', 'fit', 'fill', 'adaptive', 'bars', 'blur', 'switching', 'add files to panel', 'assign', 'rebuild panel', 'own files'],
    view: 'montage',
    sections: [
      {
        heading: 'Fixed or Automatic',
        points: [
          'Fixed layout: one layout for the whole video. Choose a template, an Original grid, a Custom grid (columns × rows, then Use) or Design… to draw your own by dragging dividers and merging cells. Saved layouts appear with the templates. A layout can have up to 64 panels.',
          'Automatic: the video becomes a sequence of scenes, each using one of the layouts you allow. Set Panels (fewest to most), Scene length, Panel shape and Geometry (a new layout every scene, or one layout with new media).',
          'In Advanced Mode, select scenes in the timeline\'s Scenes row and press New layout to pick a different layout for them.'
        ]
      },
      {
        heading: 'Panels',
        points: [
          'Switching sets how panels change items: Independent, Synced, Cascade or Random.',
          'Runs out early: Loop its media, Freeze on last item, Go black or Stretch its items to fit.',
          'Select a panel to set what it plays: Auto (assigned + shared media), Only media assigned to this panel, or Mirror another panel. Use "Assign … to panels…" in Media to give items to panels.',
          'Add files to one panel at any time: "Add files to panel N…" in the preview panel card or in Panel settings, or right-click items in Media or the Library → Add to panel. Pick project media, files from disk or Library items (locked items can\'t be added). For an Auto panel, choose "Only its own files" (it switches to assigned media) or "Prefer them" (it stays Auto: the files always play there, plus its share of the shared media). Mirror panels and automatic layouts can\'t take files of their own.',
          'Adding files never reshuffles what is already placed: they join the panel for clips made from now on (a lengthened scene, a rebuild, a setting change that rebuilds the montage). Choose "Rebuild this panel now" to remake that panel\'s clips from its files at once; other panels keep theirs, and it is one undo step.',
          'Panel settings lists a panel\'s own files: take one out (✕) or move it up or down (the order it plays in, unless the panel is randomized), and Rebuild this panel now to apply the changes.',
          'Each panel can have its own flip, framing and "Randomize this panel\'s order".',
          'Hide a panel in one scene, or set its Opacity (0–100%, Advanced) in the panel card, in layout editing or in Panel settings: the background shows through, the timing stays. Its texts, overlays and sound don\'t change (Hide can also mute its sound in the mixer). Linked panels change together. Panel files exported on their own show the panel fully.',
          'Delete panel… takes a panel out of this scene (or every scene that uses the same layout): its place shows the background and the other panels stay where they are. Its clips and the texts and overlays on it go too; media files and Library items are not touched, and Undo brings it back.',
          'Panel assignments and mirrors apply to fixed layouts only.'
        ]
      },
      {
        heading: 'Spacing and framing',
        points: [
          'Gap: space between panels. Background: the colour of gaps, bars and empty panels.',
          'Framing: Fit shows the whole picture with bars; Fill crops to fill the panel; Adaptive fills unless too much would be cropped.',
          'Bars (with Fit or Adaptive): Background colour or Blurred copy of the picture.'
        ]
      }
    ],
    related: ['quick-montage', 'advanced-editing', 'effects']
  },
  {
    id: 'music-mixer',
    title: 'Music, mixer and EQ',
    summary: 'The music list, levels, mute and solo, EQ, loudness, the limiter and audio quality.',
    keywords: [
      'music',
      'audio',
      'sound',
      'song',
      'mixer',
      'volume',
      'level',
      'mute',
      'solo',
      'eq',
      'equaliser',
      'equalizer',
      'bass',
      'treble',
      'loudness',
      'normalize',
      'lufs',
      'limiter',
      'narration',
      'bitrate',
      'aac',
      'strip silence',
      'silence',
      'labs',
      'threshold',
      'arrangement',
      'track import',
      'track export',
      'import tracks',
      'export tracks',
      'mmtracks',
      'clip gain',
      'gain envelope',
      'clip gain lane',
      'envelope'
    ],
    view: 'montage',
    sections: [
      {
        heading: 'Music',
        text: [
          'Add songs in the Music section with Add music or From Library…; reorder with ▲ ▼. They play one after another. Video length chooses whether the video follows the media or the music, and how the music ends. In Advanced Mode, music pieces can be split, removed and given titles on the timeline.'
        ]
      },
      {
        heading: 'The Mixer',
        text: ['Mixer at the top opens a side panel without stopping playback.'],
        points: [
          'Listening volume: how loud the preview plays on this computer only. It is not saved in the project and never changes an export.',
          'Master: level, EQ, Limiter (keeps peaks below -1 dBFS) and Normalize loudness (-14, -16 or -23 LUFS, off by default). The preview is normalized only after Measure now; the export always measures.',
          'Music, Narration, Video sound (each panel and its clips) and Overlay sound have their own levels, M (mute) and S (solo) where offered.',
          'Narration is only a label that groups tracks; it does not lower the music automatically.'
        ]
      },
      {
        heading: 'EQ',
        points: [
          'The basic view has Bass, Mid and Treble. "All bands" edits up to 8 bands with Output gain.',
          'Presets: Flat, Voice clarity, Bass boost and Music. Bypass lets you hear it without the EQ while keeping the settings.',
          'Clip EQ is in Clips; a music piece\'s EQ is in its fields.'
        ]
      },
      {
        heading: 'Sample pencil (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Sample pencil (off by default). Zoom the arrangement to maximum, select an audio clip, and use Sample pencil in the Clip Inspector (or Ctrl K).',
          'Draw samples to remove a click, then Apply stroke. Edits are a non-destructive offline process; one undo per Apply. Clear pencil removes sample-pencil steps only.',
          'Full detail: docs/help/music/sample-pencil.md.'
        ]
      },
      {
        heading: 'Record-safe and record-on-signal (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Record-safe and record-on-signal (off by default). Select an audio track and open Record-safe in the Track Inspector (or Ctrl K).',
          'Record-safe blocks arming. Record on signal waits for a threshold and keeps a pre-roll before the attack. Each change is one undo step.',
          'Full detail: docs/help/music/record-safe.md.'
        ]
      },
      {
        heading: 'Synced sample preview (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Synced sample preview (off by default). Open the Loop browser (Tools or Ctrl K) and use Sync tempo / Sync key on the audition bar.',
          'When sync is on, preview uses the same stretch engine as Apply stretch; the project is not changed. Sync tempo needs loop BPM; Sync key needs loop and project keys.',
          'Full detail: docs/help/music/sample-preview.md.'
        ]
      },
      {
        heading: 'Note repeat and 16 levels (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Note repeat and 16 levels (off by default). Open the Keyboard tab (or Ctrl K → Note repeat…) to set rate, swing, gate and velocity follow.',
          'While a pad or key is held, notes retrigger at the project tempo. 16 levels spreads one sound across pads by velocity, pitch or filter.',
          'Full detail: docs/help/music/note-repeat.md.'
        ]
      },
      {
        heading: 'Detect tempo and Key & chords',
        points: [
          'In Music Studio, pick a sample in the Sample library (MIDI Editor → More → Sampler) and press Analyse, or use Ctrl K → Detect tempo and Key & chords. It runs only when you ask.',
          'Tempo, key and chords each show a confidence; below 50 % the chip reads "uncertain". Halve / Double, a typed tempo, another key or "No key", and a chord over one segment correct it; Reset to detected undoes your corrections.',
          'Protected items: results and corrections are encrypted with the folder key and only shown while it is unlocked. Full detail: docs/help/music/detect-tempo-key-chords.md.'
        ]
      },
      {
        heading: 'Automation follows clips and write to selection (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Automation follows clips and Write automation to selection (both off by default). Open the Track Inspector (or Ctrl K).',
          'Follow (default on once Labs is enabled): move or duplicate a clip and the automation under it moves or copies with it as one undo step.',
          'Write to selection: write current values, snapshot parameters, or relative-write volume across the loop (or selected clip). One undo per action.',
          'Full detail: docs/help/music/automation-follow-and-selection.md.'
        ]
      },
      {
        heading: 'Strip silence (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Strip silence (off by default). Right-click an audio clip in the Arrangement, or search Strip silence… in Ctrl K.',
          'The dialog splits selected clips at quiet gaps using waveform peaks (or analysis RMS). Apply is one undo step; source files are not rewritten. Entirely silent clips are removed in the same step.',
          'Full detail: docs/help/music/strip-silence.md.'
        ]
      },
      {
        heading: 'Crossfade editor (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Crossfade editor (off by default). Select two abutting or overlapping audio clips on the same track, then right-click → Crossfade… or search Crossfade… in Ctrl K.',
          'Choose equal gain or equal power, symmetric or asymmetric lengths, and optionally snap cuts to zero crossings when decoded PCM is available. Apply is one undo step; source files are not rewritten.',
          'Full detail: docs/help/music/crossfade-editor.md.'
        ]
      },
      {
        heading: 'Track import and export (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Track import/export (off by default). File → Import → Import tracks… or Ctrl K opens a Mirage project picker; File → Export → Export tracks… writes a .mmtracks.json package of the selected tracks.',
          'Import remaps clips, inserts, plugins, sends and automation as one undo step. Encrypted media is copied as sealed bytes only — never as plaintext.',
          'Full detail: docs/help/music/track-import-export.md.'
        ]
      },
      {
        heading: 'Clip gain lane (Labs)',
        points: [
          'In Music Studio, Settings → Labs can enable Clip gain lane (off by default). Select an audio clip in Arrangement to show a dedicated gain envelope lane under that clip.',
          'Alt+click creates a flat envelope; click the line to add points; drag to move; Clear or double-click removes it. Each gesture is one undo step. The always-on waveform overlay still works the same way.',
          'Full detail: docs/help/music/clip-gain.md.'
        ]
      },
      {
        heading: 'Audio quality',
        text: [
          'Encoding quality is separate from the mixer: set it in the Export dialog\'s Sound section. Quick Mode offers presets (Small, Standard, High, Highest); Advanced adds codec, bitrate, bit depth, sample rate and channels.'
        ]
      },
      {
        heading: 'Controller mapping',
        text: [
          'Map a MIDI controller to mixer faders, pan and transport from Mixer › Tools › Controller mapping…, or Ctrl K › Controller mapping…. Learn binds the next CC or note-on; Unbind and Clear all manage your profile map (not the project). Full detail: docs/help/music/controllers.md.'
        ]
      }
    ],
    related: ['export', 'effects', 'troubleshooting']
  },
  {
    id: 'effects',
    title: 'Effects and local overrides',
    summary: 'Filters and transitions for the whole montage, a scene, a panel or single clips, with random and cycling rules.',
    keywords: ['effects', 'filter', 'look', 'transition', 'dissolve', 'fade', 'sepia', 'vignette', 'random', 'cycle', 'stack', 'reshuffle', 'inherit', 'override', 'flashing', 'scope', 'scene', 'panel'],
    view: 'montage',
    sections: [
      {
        heading: 'What there is',
        points: [
          'Filters: None, Contrast + sharpen, Color boost, Sepia, Inverted colors, Vignette, B&W high contrast, Warm grade, Cool grade and Chromatic aberration, each with a strength.',
          'Transitions: Hard cut, Cross-dissolve, Fade through colour, Spiral, Pulse zoom, Radial wipe, Breathe, Tunnel, Luma wipe and Inverse luma wipe. Some have direction, intensity and softness.',
          'A transition longer than its clips allow plays as a cut.'
        ]
      },
      {
        heading: 'Where each effect applies',
        text: [
          'In Advanced Mode, Effects has a scope bar: Whole montage, Scene and Panel in a scene. Single clips are set in Clips. The narrowest setting wins.',
          'Each card shows where its value comes from (Set here, From …, or Mixed) and offers Inherit, Override or Off, plus Reset. Switching to Inherit or Off keeps your rule, so Override brings it back.'
        ]
      },
      {
        heading: 'Rules and picks',
        points: [
          'Filter rules: One filter, Several filters in order (one look), Random pick among looks, or Looks in turn (cycle). Built-in looks and Save look keep favourite combinations.',
          'Transition rules: One transition, Random pick among transitions, or Transitions in turn (cycle), with weights, every Nth, chance and no repeats.',
          'Random and cycling picks are saved with the project; playing, saving and exporting never change them. Reshuffle makes new picks; Undo brings the old ones back.',
          'Rapid flashing is off by default and carries a warning. The preview shows it only after "Show flashing in the preview".'
        ]
      },
      {
        heading: 'In Quick Mode',
        text: ['More options → Background, filters and transitions has compact cards for the whole montage. Scenes, panels and single clips can override them in Advanced Mode.']
      }
    ],
    related: ['backgrounds', 'overlays-titles', 'layouts', 'advanced-editing']
  },
  {
    id: 'backgrounds',
    title: 'Backgrounds',
    summary: 'A colour, picture, video or set of backgrounds behind the panels, for the whole montage or one scene.',
    keywords: ['background', 'backdrop', 'behind', 'colour', 'color', 'picture', 'image', 'video', 'gif', 'set', 'random', 'in order', 'gaps', 'letterbox', 'bars', 'show through', 'fit', 'fill', 'focus', 'loop', 'sound', 'locked', 'strict'],
    view: 'montage',
    sections: [
      {
        heading: 'Choosing a background',
        steps: [
          'Open Effects (in Quick Mode: More options → Background, filters and transitions). The Background card is at the top.',
          'Choose On, then Colour, Picture or video, or Set. None shows the base colour (Export settings).',
          'For a picture or video, pick one of the project’s extra media files or use Choose file…. For a set, add colours and files and choose Random or In order.'
        ]
      },
      {
        heading: 'Scenes and single backgrounds',
        text: [
          'In Advanced Mode, the Scene scope gives one scene its own background (Override), none (Off), or the montage’s (Inherit). A set that runs over several scenes continues where it left off.',
          'Single backgrounds lists each background the rule picked: skip one, give it its own colour, file or filter, or move the start of an every-few-seconds background a little.'
        ]
      },
      {
        heading: 'Layers and opacity',
        text: [
          'A background can have several layers stacked on each other, like an editor’s layer list: a video with a colour at 40 % over it tints the video, a picture can show through a layer above it. In the Timeline, the Backgrounds group shows one row per layer, the top layer first. Its ⋯ menu adds a colour, a picture or video, or a set as a new layer, expands or collapses the rows, or resets the backgrounds.',
          'Each layer has an eye (hide it without losing it), a lock (nothing can change, move or delete it until unlocked), a name (Background 1, 2… unless you rename it), an opacity and a blend (normal, screen, multiply, overlay, add). Click a layer to edit it in Properties; drag its label to another row or use Move up / Move down to reorder; Delete asks first. Every change is one Undo step. Fold the group to see one strip of all layers together.',
          'The Properties Background card has the same layer list with an opacity slider per layer, and below it the colour, file or set of the selected layer. In Quick Mode only the bottom layer is edited.'
        ]
      },
      {
        heading: 'Advanced settings',
        points: [
          'New background: each scene (default), every few seconds, or whenever a panel changes clip. Weights, No repeats in a row, every Nth and chance work as in filter rules.',
          'Fit: Fill the frame (with a focus point), Show whole, or Whole over a blurred copy. A video shorter than its time can loop, hold its last frame, or stop.',
          'Show in gaps and bars: gaps between panels and letterbox bars around photos show the background. Blurred bars stay blurred.',
          'Pause while covered: the preview stops decoding a video background while the panels hide it completely. The picture is the same.',
          'Play its sound: mixes the video’s sound in; the Sound section then shows a Backgrounds strip. Off by default.',
          'Filters, transitions between backgrounds and animated presets can be set on the background alone.',
          'Random picks are saved with the project. Changing fit, sound or filters never reshuffles a set; Reshuffle does.'
        ]
      },
      {
        heading: 'Backgrounds in the timeline',
        points: [
          'The Bgs row under the scenes shows each background: colours as swatches, files with a thumbnail, hatched where the base colour shows. Darker parts are hidden by the panels.',
          'Click a background to open its settings (the montage’s or the scene’s). Click the row’s label to fold it.',
          'Right-click a background to give just that one its own colour, file or filter, skip it, reshuffle it or its scene, or switch its sound.',
          'With a new background every few seconds, drag the start of one to move that change (less than half the interval either way). Per-scene and per-clip backgrounds follow their scene or clip.'
        ]
      },
      {
        heading: 'Files, protection and older versions',
        points: [
          'Background files are kept with the overlay files of the project and relinked like them.',
          'A protected Library file works while its folder is unlocked. Locked: the card says so, the preview shows the base colour and the export is refused until you unlock.',
          'In strict mode protected videos and GIFs get no preview copies, so the preview shows the base colour; the export still works while unlocked.',
          'Montage Maker 1.2 shows the base colour (or an inserted scene’s colour) instead of picture and video backgrounds. A project made by a newer version opens read-only: save it under another name.'
        ]
      }
    ],
    related: ['effects', 'overlays-titles', 'protection']
  },
  {
    id: 'scenes',
    title: 'Intros, outros and scenes',
    summary: 'Scenes of your own between the generated ones: intros, outros, breaks, title cards and empty scenes with panels.',
    keywords: ['intro', 'outro', 'break', 'title card', 'card', 'insert scene', 'add scene', 'empty scene', 'opening', 'ending', 'credits'],
    view: 'montage',
    sections: [
      {
        heading: 'Adding a scene',
        steps: [
          'In Titles, Add intro puts a title at the start (after any intros already there) and Add outro a closing text at the end. Each adds 3 seconds.',
          'Add scene… chooses the kind (Title card, Intro, Outro, Break or Empty scene), where it goes, its length, colour, text and panels.',
          'In Advanced Mode, right-click a scene in the timeline’s Scenes row for Add scene before or after.'
        ]
      },
      {
        heading: 'Editing inserted scenes',
        points: [
          'Titles (Advanced: Titles & text) → Inserted scenes lists them: change the colour or length (what comes after moves), give the scene panels, Arrange them in the preview, or Remove it with its texts.',
          'Panels of an inserted scene start empty: drop media from Media on a panel in the preview, or use the panel’s card. They are never reshuffled or regenerated.',
          'Intros, outros, breaks and empty scenes show the montage background (Effects → Background); without one they show their colour. Title cards keep their own colour. A scene can have a background of its own in Advanced Mode.',
          'Intros and outros fade in through black from the scene before them; change it under Scene transitions for that scene.',
          'Texts that repeat "every N scenes" count only the generated scenes, not inserted ones.',
          'Montage Maker 1.2 shows inserted scenes with their colour.'
        ]
      }
    ],
    related: ['overlays-titles', 'backgrounds', 'advanced-editing']
  },
  {
    id: 'overlays-titles',
    title: 'Overlays, titles and scripts',
    summary: 'Animated presets, pictures and shapes over the video, titles, title cards, scripts and subtitles.',
    keywords: ['overlay', 'layer', 'preset', 'hearts', 'vhs', 'lens flare', 'blend', 'shape', 'text', 'title', 'caption', 'title card', 'script', 'subtitles', 'srt', 'font', 'display title', 'transcript', 'edit by transcript', 'filler words', 'cut words'],
    view: 'montage',
    sections: [
      {
        heading: 'Overlays',
        points: [
          'In Overlays: Add picture or video…, Add a shape… or Add an animated preset…. Drag the selected layer on the preview to move it; drag its corner to resize. It stays inside its panel or the whole frame and snaps to the centre lines and edges, the safe areas and other overlays (hold Alt to place it freely; Esc during a drag puts it back). With the overlay selected and the preview focused, the arrow keys nudge it by 1 pixel (Shift: 10). Reset position on the preview\'s card puts it back where its kind starts. Locked overlays don\'t move.',
          'The 11 animated presets are drawn by the app: Hearts, Spirals, Colors, Hypnotique, 5D, Rainbow, Twist, Circles, Color Rain, Old VHS and Subtle Lens Flares, with colour, intensity and speed.',
          'Shows on: Whole frame, one panel, or one clip (it follows the clip when moved or trimmed).',
          'Blend: normal, screen, multiply, add or overlay.',
          '"Repeated inside panels" puts presets inside panels by rule. To keep whole-frame overlays off one clip, select it and tick "Mask whole-frame overlays over this clip" in Clips.'
        ]
      },
      {
        heading: 'Titles & text',
        points: [
          'Add title puts a title over the montage, starting at the playhead.',
          'On the preview: T+ (Add text), then click for a text box there or drag to draw one, in the panel clicked or over the whole picture; or "Add text here" on the card after clicking the picture. Double-click a selected text (or press Enter) to type its words in place: Enter adds a line, Ctrl+Enter or clicking elsewhere keeps them, Esc cancels.',
          'Dragging a text on the preview snaps it to the centre lines and edges of the picture or its panel, the safe areas and other texts (thin lines show where); hold Alt to place it freely. With the text selected and the preview focused: arrow keys nudge it by 1 pixel (Shift: 10), Delete removes it, Ctrl+] / Ctrl+[ bring it forward or send it backward (with Shift: to the front or back). The Text panel has Left, Top, Width and Height, Reset position, and the same order buttons.',
          'Add scene… adds a title card, an intro, an outro, a break or an empty scene of its own; the montage gets longer by its length (see Intros, outros and scenes).',
          'Add script… (Advanced Mode) pastes or opens a text file and splits it into blocks: each line, each paragraph, each sentence or every few words. Import subtitles… reads an .srt file with its own times.',
          'Fonts can be installed ones or imported files. A warning shows when text doesn\'t fit its box or a font is missing.'
        ]
      },
      {
        heading: 'Edit by transcript (Advanced)',
        steps: [
          'Open Titles & text and expand "Edit by transcript". It lists the words of a Library video in the project that has a transcript (Automatic captions).',
          'Click a word to jump the preview there. Shift+click, or Shift+Left/Right in the word list, selects a run of words.',
          'Press Delete, click "Cut selection", or run "Cut selected words" in Ctrl K. The words leave the timeline and the gap closes, in one undo step; the video file is never changed.',
          'Under Fillers and pauses, tick the "um"s and long pauses to remove, then "Cut ticked". Nothing is cut until you apply.'
        ],
        points: ['Word times are estimated within each sentence, so a cut can be a little early or late; check it in the preview. Undo puts everything back.']
      },
      {
        heading: 'Display titles',
        text: [
          'Titles on files, clips and music pieces replace file names in the timeline, mixer and lists. They never rename the file and never change the export.'
        ]
      }
    ],
    related: ['scenes', 'effects', 'advanced-editing', 'export']
  },
  {
    id: 'export',
    title: 'Export, estimates and equal parts',
    summary: 'Exporting the montage, what the estimate means, equal parts, where files go and the Jobs tab.',
    keywords: ['export', 'hdr', 'hlg', 'hdr10', 'render', 'save video', 'mp4', 'mov', 'mkv', 'webm', 'format', 'quality', 'resolution', 'fps', 'frame rate', 'estimate', 'parts', 'split', 'destination', 'output', 'jobs', 'pause', 'resume', 'cancel', 'archive', 'recycle bin', 'delete output files', 'clean up', 'hdr', 'hlg', 'hdr10', 'pq', '10-bit', 'bt.2020', 'high dynamic range'],
    view: 'montage',
    tour: 'jobs',
    sections: [
      {
        heading: 'Exporting',
        steps: [
          'Press Export (or Export video… in Quick Mode) to open the Export video dialog.',
          'Pick a Format (MP4, MOV, MKV, WebM), Picture size, frame rate, Quality and Sound. Save as preset… keeps these for later.',
          'Under What to export choose Whole montage, Part, or Each panel as its own file.',
          'Under Save to, set the folder (Change…), Name, and what happens if the name is taken: add a number, or replace that file.',
          'Optionally tick "Add to the Library". The Result line says what you will end up with.',
          'Press Export (Export N files for parts or panel files). The job runs in the Jobs tab.'
        ]
      },
      {
        heading: 'HDR export (Advanced)',
        points: [
          'Tick "HDR (HLG / HDR10)" in the export dialog to make an HDR file. It is off by default. HLG is the safe choice (no extra data, and it still looks right on ordinary screens); PQ is HDR10.',
          'Use MP4/MKV HEVC or Edit master (MOV) (AV1 only as HLG). H.264 and WebM cannot carry HDR here, and the dialog says so.',
          'HDR clips stay HDR. Standard clips, photos, text and overlays are placed at the Reference white (203 nits by default). HDR clips that have effects or coloured bars are tone-mapped to standard range first.',
          'The preview stays standard range. "Export an HDR sample (5 s)" under the preview exports five seconds from the playhead with your settings; open it from Jobs. Changing the type or the white re-renders every clip.',
          'HDR needs an HDR display and player to look right; on other screens an HLG file looks close to normal and a PQ file looks dull.'
        ]
      },
      {
        heading: 'Equal parts',
        text: [
          'Part → Split into equal parts cuts the whole montage or a From/To range into any number of parts (2, 3, 4 and 10 are shortcuts). Parts differ by at most one frame, and "Show the parts" lists them. Files are named like Name_part_001_of_010.mp4.'
        ]
      },
      {
        heading: 'The estimate',
        points: [
          '"Est. export" next to Export updates shortly after you stop editing. Click it to open the dialog at the estimate details.',
          '"—" means there isn\'t enough data from this computer yet; the dialog offers Measure a short sample.',
          'Estimates are a range and get better after each export on this computer. A coloured dot means disk space is low or unknown.'
        ]
      },
      {
        heading: 'Jobs',
        text: [
          'Jobs shows progress with Pause, Resume, Cancel, Retry, Open folder, Play, Add to project and Open in Split / Trim. Unfinished jobs come back after a restart.'
        ]
      },
      {
        heading: 'Archive and cleanup',
        points: [
          'Archive moves a finished, failed or cancelled job out of the list into the Archive view (search, sort by date, Restore to list). Archive all finished does it for every ended job; running, waiting and paused jobs stay. Beyond 50 finished jobs in the list the oldest move to the Archive by themselves; the Archive keeps the latest 500.',
          'Tick jobs to Archive, Remove from list or Delete output files of selected… together. Remove from list and Clear archive remove records only; files stay where they were saved.',
          'Delete output files… lists the files and their total size, then moves them to the Recycle Bin. Files added to the Library are removed from the Library first, as Remove there does. Missing files are skipped. If the Recycle Bin isn’t available you are asked before anything is deleted for good.',
          'Exports of a locked project with its own password keep their neutral title; unlock the project before deleting their output files.'
        ]
      }
    ],
    related: ['split-trim', 'music-mixer', 'troubleshooting']
  },
  {
    id: 'convert',
    title: 'Converting files',
    summary: 'Convert photos, videos and sound to other formats or sizes, try a sample, and choose where results go.',
    keywords: ['convert', 'conversion', 'heic', 'jpeg', 'webp', 'gif', 'mp4', 'resize', 'audio', 'mp3', 'wav', 'flac', 'extract audio', 'preset', 'sample', 'format'],
    view: 'convert',
    tour: 'convert',
    sections: [
      {
        heading: 'Converting',
        steps: [
          'Open the Convert tab. It lists your project\'s media; Add files and Add folder add more.',
          'Choose a Conversion: HEIC/HEIF → JPEG, WebP/AVIF → JPEG or PNG, MOV/WebM/MKV/AVI → MP4, GIF → MP4, MP4/video → GIF, Resize photos, Resize videos, or Audio: extract or convert.',
          'Set its options (quality, size, or the audio format: M4A, MP3, WAV or FLAC).',
          'Select files on the left, or "select all matching".',
          'Under Save to, keep "Save normal files in …" and/or tick "Add to the Library".',
          'Press Try a sample to convert the first 5 files, or Convert to do them all. The job runs in Jobs.'
        ]
      },
      {
        heading: 'Good to know',
        points: [
          'Originals are never changed or deleted. Name clashes get " (2)", " (3)"… added.',
          '"Copy the sound unchanged" (on by default) skips re-encoding when the sound is already in the target format.',
          'Presets: type a name and Save current to reuse settings.',
          'When a conversion finishes, Jobs offers Add to project (adds the files as new items) and Use in montage (points matching items at the converted files, keeping their panels and timing).'
        ]
      }
    ],
    related: ['split-trim', 'library', 'export']
  },
  {
    id: 'split-trim',
    title: 'Split / Trim',
    summary: 'Cut any video or sound file into equal parts, regular pieces, at markers, or save From/To extracts.',
    keywords: ['split', 'trim', 'cut', 'parts', 'pieces', 'extract', 'markers', 'clip', 'fast', 'precise', 'keyframe', 're-encode', 'subtitles', 'shorten'],
    view: 'split',
    tour: 'split',
    sections: [
      {
        heading: 'Splitting a file',
        steps: [
          'Open the Split / Trim tab and use Open a file…, From Library…, or drop a file. Finished exports can also be opened from Jobs or the export dialog.',
          'Pick a mode: Equal parts, Every… (a duration), Markers (use "Add marker here" under the preview, or type times) or Extract From/To (several ranges, each its own file).',
          'Choose the Method, Output, Streams kept and optional Fades.',
          'Check Planned files and the Estimate, then press Split into N files, Extract N files or Save the trimmed file. The job runs in Jobs.'
        ]
      },
      {
        heading: 'Fast or Precise',
        points: [
          'Fast · original quality copies the streams without re-encoding. Each cut moves to the keyframe at or before it; the table shows asked-for and planned times.',
          'Precise · re-encode cuts on the exact frame, at very high quality, but takes longer. Fades need Precise.',
          'The toolbar shows "Est. split" (Fast) or "Est. process" (Precise).'
        ]
      },
      {
        heading: 'Good to know',
        points: [
          'The original file is never changed. Pieces are named like Name_part_001_of_004.mp4 or Name_extract_001_of_002.mp4.',
          'Output can match the source, use any export format, or be MP3, M4A, WAV or FLAC.',
          'Text subtitles are cut and shifted to each piece.',
          'Nothing from the montage (mixer, effects) applies here.'
        ]
      }
    ],
    related: ['export', 'convert', 'troubleshooting']
  },
  {
    id: 'library',
    title: 'Organising the Library',
    summary: 'Import media, organise it with folders, collections and favourites, find duplicates, and back the Library up.',
    keywords: ['library', 'import', 'folder', 'collection', 'favourite', 'favorite', 'tag', 'search', 'sort', 'duplicates', 'relink', 'missing', 'remove', 'backup', 'restore', 'move', 'prepare', 'thumbnails', 'reference', 'copy', 'hover', 'preview'],
    view: 'library',
    tour: 'library',
    sections: [
      {
        heading: 'Importing',
        text: [
          'The first time, the Library tab shows its folder: press "Create the Library here" or "Choose another folder…". Then use Import files, Import folder, Favourite folders…, or drop files on the tab.',
          'Each import asks whether to "Leave them where they are" (the Library remembers the path) or "Copy them into the Library" (a checked copy is kept inside it). By default, files whose exact content is already in the Library are skipped.'
        ]
      },
      {
        heading: 'Organising and finding',
        points: [
          'Places: All media, Favourites, Recently used, Finished exports (every finished export is listed automatically) and Not in a folder.',
          'Folders can be nested; collections group items without moving them. Drag items onto folders, Favourites or collections.',
          'Selected ▾ sets favourites, tags, the Library title, folder and collections. Library titles show in projects unless a project gives its own.',
          'Search titles, file names and tags; filter by type, state or favourites; sort, group by month, and switch between grid, table and list.',
          'Add to project puts the selected items into the open project. Media and Music also have From Library….',
          'Rest the pointer on a video or GIF thumbnail, or press its ▶ button, for a short muted preview; ⤢ opens a larger one with controls. Previews use existing preview copies (none is made just for hovering), and items in locked folders don’t play. Preferences → Hover previews turns hover playback off.',
          'Move the pointer across a video thumbnail to scrub it: the picture follows the pointer through frames spread over the clip (the same cached strip the timeline uses, nothing is decoded while you move). With the ▶ button focused, ← and → step through the frames. On the timeline, pointing at a video clip shows the frame under the pointer in a small box beside the hover line (Preferences → Hover previews turns it off). Audio cards can play a few seconds when you point at them (Preferences → Audio hover snippet, off by default); it never plays while the transport is playing or recording.'
        ]
      },
      {
        heading: 'Upkeep',
        points: [
          'Items are prepared in the background: Basic, Balanced (default), Prepare for editing (also preview copies) or Pause. Work waits while jobs run or the preview plays.',
          'Find duplicates… lists files with exactly the same content: Keep all, or Keep one….',
          'Remove from Library… leaves listed-only files where they are; Library copies move to removed items until you "empty removed items".',
          'Relink … missing… looks for moved files in a folder.',
          'The storage line has change…, move…, back up… and restore…. Each copy is checked; the current folder is never replaced.'
        ]
      }
    ],
    related: ['protection', 'quick-montage', 'convert']
  },
  {
    id: 'conform',
    title: 'Conform to originals',
    summary: 'Point offline Library items at their original files in a folder you choose: preview what matches and why, conform, then undo.',
    keywords: ['conform', 'originals', 'offline', 'missing', 'relink', 'match', 'reel', 'timecode', 'name', 'undo', 'proxy', 'moved', 'original files'],
    view: 'library',
    sections: [
      {
        heading: 'What it does',
        text: ['Conform to originals finds the original files for offline Library items. You see every match, ambiguous or refused row and its reason before anything changes, then conform the matched items in one step.'],
        points: [
          'Only the saved location of each item changes. No files are moved, copied or deleted.',
          'Matching uses the same content, then reel and start timecode, then clip name. A name alone is accepted only when no fingerprint or length is stored for the item.',
          'Ambiguous items (two or more originals fit) and mismatched items are never picked; they are reported.',
          'Undo conform, in the Library bar right after a conform, puts the items back at their previous locations.',
          'Project timelines are not changed. Slow-motion conform is a different feature.'
        ]
      },
      {
        heading: 'Using it',
        steps: [
          'Select the items to conform, or select nothing to check every missing linked item.',
          'Click "Conform to originals…" in the Library bar, or press Ctrl K and run "Library: Conform to originals...".',
          'Choose the folder with the original files and read the preview.',
          'Click "Conform N items". Use "Undo conform" to put them back.'
        ]
      }
    ],
    related: ['library', 'protection']
  },
  {
    id: 'browser',
    title: 'Browser',
    summary: 'Browse websites in a walled-off tab: bookmarks, homepage, popup blocking and a lock.',
    keywords: ['browser', 'web', 'website', 'internet', 'bookmark', 'homepage', 'popup', 'cookies', 'sign in', 'history', 'downloads', 'lock browser', 'search', 'download', 'extract', 'save video', 'media on this page'],
    view: 'browser',
    tour: 'browser',
    sections: [
      {
        heading: 'What it is',
        text: ['The Browser tab shows websites in a separate, isolated session. Pages cannot see your projects, media, Library, keys or this app, and they get no access to your files, camera or microphone.']
      },
      {
        heading: 'Everyday use',
        points: [
          'Type an address or a search in the bar. Home (next to Reload) goes to your homepage. The star bookmarks the page and puts it on the bookmarks bar.',
          'The bookmarks bar shows whenever you have bookmarks; "All bookmarks" at its end lists the ones not on the bar. Show or hide it with Ctrl+Shift+B or "Show bookmarks bar" in the ⋯ menu.',
          'Bookmarks, History (Ctrl+H) and Media are buttons in the toolbar; each opens its own box. Browser settings is in the ⋯ menu.',
          'Browser settings sets the homepage ("Use current page", "Use blank page"), the search engine, what opens at start (the homepage, a blank tab, or your previous tabs), the bookmarks bar and popups.',
          'Popups a page opens by itself are blocked; a strip offers Allow once or Always allow for that site. This is not an ad blocker and does not make a site safe.',
          'Some sites refuse sign-in in an embedded browser. Use Open externally for those.'
        ]
      },
      {
        heading: 'Saving media from a page',
        points: [
          'Only download media you have the right to save. Montage Mirage saves files and standard streams (HLS) that the page itself offers; it does not bypass copy protection (DRM), paywalls or "no download" protections, and refuses such media with an explanation.',
          'Click Media in the toolbar (the number is how many items were found), tick items, and choose Download selected or Extract & Convert selected. Every item shows a small preview or an icon for its kind; hover the icon to see why there is no preview (for example a streamed video, audio, or a picture format that is not previewed).',
          '"Where the files go" picks a normal file in the Downloads folder, a Library folder, or both; an encrypted Library folder stores an encrypted copy.',
          'Downloads use your Browser session (so pages you signed in to work), but the session itself never leaves the Browser. Progress, Pause, Resume and Cancel are in the Browser Downloads box (toolbar Downloads, Tools › Browser › Browser downloads, or Ctrl+K) and also in the Jobs tab. Locking the Browser pauses downloads; they carry on when you unlock.',
          'While a result is converted or added to an encrypted folder, the downloaded original is an ordinary file in a private temporary folder until the job ends.'
        ]
      },
      {
        heading: 'Sign-ins, history and clearing (Settings › Security › Browser)',
        points: [
          'These are with the other security settings: Settings › Security › Browser ("Security settings…" in Browser settings opens it).',
          'Clearing history and clearing cookies and site data (usually signs you out) are separate buttons there. Deleting all bookmarks is in Browser settings.',
          'With "Stay signed in" off, a temporary session is used and wiped when the app closes. Websites and your PC may still keep traces elsewhere.'
        ]
      },
      {
        heading: 'Passwords and staying signed in',
        text: [
          'Staying signed in (cookies) and saving a password are separate. Settings › Security › Browser lists the websites that remember you and lets you sign out of one, or clear all cookies and site data.',
          'When you sign in, the Browser can ask "Save password?" (Save, Never for this site, Not now). Saved passwords are filled only after you click the suggestion above the page, only on the exact website, and are kept sealed with your Windows account and your app lock. Reveal and Copy ask for your PIN or password. Delete them in Settings › Security › Browser; clearing cookies or history does not delete them.'
        ]
      },
      {
        heading: 'Locking the Browser',
        text: [
          'With a PIN or password lock set, the Lock button in the Browser toolbar closes every page and hides addresses, titles, bookmarks and history. Opening the Browser then shows the usual unlock card (the PIN pad, or a password field) and nothing else until you unlock; your pages open again afterwards.',
          '"Browser starts locked" is in Settings › Security › Browser. It is an access lock; it does not encrypt the browser data, and it keeps your sign-ins and bookmarks.'
        ]
      }
    ],
    related: ['protection']
  },
  {
    id: 'protection',
    title: 'Encryption, locks and recovery',
    summary: 'The app lock, protected Library folders, whole-Library encryption, project passwords and recovery keys.',
    keywords: ['password', 'pin', 'lock', 'unlock', 'encrypt', 'encryption', 'protected', 'security', 'recovery key', 'forgot', 'private', 'auto-lock', 'idle', 'sleep', 'strict', 'sign in', 'master password', 'home page'],
    view: 'library',
    sections: [
      {
        heading: 'Three kinds of protection',
        points: [
          'App lock: Settings → Security… → Lock sets a PIN or password. Lock it with 🔒 Lock or Ctrl+L. The Encryption tab can also encrypt the app\'s own files (settings, projects, thumbnails).',
          'When the app starts you see the profile tiles only; click your profile and the unlock screen shows your picture and name with the PIN dots and a round keypad (you can also type the digits; Backspace removes one). A password profile shows a password box instead. After a lock inside a running session the tiles come first again. "Sign in a different way" lists the other ways you set up: master password, recovery key or security questions. After any of these you choose a new PIN or password. "Switch user / Home" goes back to the home page; the app stays locked.',
          'Protected folders: in the Library\'s "Protected folders" section, set up a shared password, then "+ New protected folder". A folder can have its own password instead, which no other password opens. "Encrypt the whole Library…" moves everything into the encrypted area.',
          'Project password: Project ▾ → Protect with password… encrypts that project, its autosave and its export jobs. It opens on any installation with its password.'
        ]
      },
      {
        heading: 'Recovery keys',
        text: [
          'Each password can have a recovery key, shown once when you set it up: use Copy or Save to file and keep it somewhere safe. A recovery key opens only its own folder, project or app lock. Without the password or its recovery key, encrypted items cannot be opened.'
        ]
      },
      {
        heading: 'What locking does',
        points: [
          'A locked folder shows only 🔒 and a neutral name such as "Protected folder"; its items stop playing and can\'t be opened.',
          'Jobs reading a locked folder or project pause. Unlock it, then press Resume in Jobs.',
          'Protected folders can lock when idle (Lock when idle for, 15 minutes by default) and when the computer sleeps or is locked. The app lock has its own Auto-lock in Settings → Security…. Project passwords don\'t lock by themselves: use Project ▾ → Lock project, or the app\'s Lock.'
        ]
      },
      {
        heading: 'Limits',
        points: [
          'Importing into a protected folder makes encrypted copies; the originals stay unencrypted and untouched.',
          'Exports, conversions and splits are written unencrypted unless saved only to an encrypted Library folder.',
          'Some work uses temporary decrypted copies, deleted afterwards. Deletion is not secure erasure. Strict mode avoids them but blocks video and sound work.',
          'Retry limits and erasing data are in Settings → Security… → Protection and are off by default.'
        ]
      }
    ],
    related: ['library', 'troubleshooting', 'getting-started', 'profiles']
  },
  {
    id: 'profiles',
    title: 'Profiles on one computer',
    summary: 'Separate profiles for different people on the same Windows login: what they keep apart, hidden profiles and what they cannot protect against.',
    keywords: ['profile', 'profiles', 'user', 'users', 'switch user', 'sign out', 'administrator', 'admin', 'hidden profile', 'username', 'picker', 'family', 'share', 'sharing'],
    view: 'library',
    sections: [
      {
        heading: 'What a profile is',
        text: [
          'Each profile has its own settings, projects, Library, locks and keys, in its own data folder. Nothing is set up until you choose Settings → Profile… → Set up profiles…; before that, Montage Mirage works exactly as it did. Setting up first makes a small backup of your existing profile\'s critical files and keeps them in a folder you are shown.'
        ]
      },
      {
        heading: 'Using profiles',
        points: [
          'Once profiles exist, Montage Mirage opens a picker that lists the visible profiles, last used first. Choosing one opens it; that profile asks for its own PIN or password.',
          'Settings → Profile… → Sign out… returns to the picker. If jobs are running you choose to keep them running or pause them and lock. Jobs on protected items pause by default; keeping them running is a warned choice.',
          'Settings → Profile… → Manage profiles… creates, renames and deletes profiles, sets names, pictures and usernames, and grants or removes administrators. An administrator can delete another profile but cannot open or decrypt it. A profile needs a PIN or password before it can add, grant or remove anything.',
          'Heavy jobs (export, conversion, split) run one at a time across all profiles, so a second profile\'s export waits and says so in the estimate. At most 4 profiles run at once.'
        ]
      },
      {
        heading: 'Hidden and unlisted profiles',
        points: [
          '"Unlisted" keeps a profile out of the picker; you reach it with the "Sign in with username and password" button under the profile tiles. A hidden profile is not stored in the visible list at all: it is found only by its username and password together, and a wrong entry gives the same answer as no profile. A hidden profile needs a password (8 or more characters) and app-file encryption, and is never an administrator.',
          'Your first (existing) profile can be unlisted but not hidden.',
          'Hidden does not mean undetectable. Someone who looks at the folders, Task Manager or the registry files with Windows administrator rights can tell that something is there.'
        ]
      },
      {
        heading: 'What profiles do not protect against',
        points: [
          'Profiles separate people who share the computer. They do not stop another program or person running as your Windows account while your profile is unlocked, or a Windows administrator. Use separate Windows logins when you need real separation.',
          'Windows itself keeps traces outside the app: recent-file lists in file dialogs, thumbnail caches, the page file, hibernation and crash dumps.',
          'A 4-digit PIN can be guessed offline by a program on your account; use a password for anything sensitive.',
          'Sharing between profiles is not available in the app yet. The groundwork exists in the code but there is nothing to use.'
        ]
      }
    ],
    related: ['protection', 'library', 'getting-started']
  },
  {
    id: 'media-search',
    title: 'Media analysis and search',
    summary: 'What the Library learns about your media on this computer, how to search by meaning, and how suggestions and smart collections work.',
    keywords: ['analysis', 'analyse', 'search by meaning', 'semantic', 'similar', 'similar items', 'smart', 'smart collection', 'suggestions', 'suggest', 'sort', 'sort automatically', 'tags', 'model', 'search model', 'ai', 'clip', 'dark', 'blurry', 'duplicates', 'near duplicates'],
    view: 'library',
    sections: [
      {
        heading: 'Two levels of analysis',
        text: [
          'Basic analysis (Settings → Storage and cache…) reads each video, photo and sound file once on this computer, in the background and only while no export is running. It finds where the picture changes, how bright, sharp and loud it is and where it is silent, so you can search for words like "dark", "blurry" or "silent".',
          'Search by meaning goes further: a small search model looks at each item and lets you search for what is in it ("beach", "snowy mountains", "dog"). Everything runs on this computer; nothing about your media is sent anywhere.'
        ]
      },
      {
        heading: 'Turning on search by meaning',
        steps: [
          'Open Settings → Storage and cache… and choose "Search model…".',
          'Download the search model (about 166 MB with its helper files). It is a one-time download from a fixed list of addresses, checked against fixed fingerprints before use, and shared by every profile on this PC.',
          'Tick "Search by meaning (smart analysis, uses the search model)". The Library then reads each item with the model in the background. The first item takes longer while the model warms up.'
        ],
        points: [
          'This is slower than basic analysis and uses more memory while it works. It pauses for exports, conversions and splits, and stops when the app is locked.',
          'Untick the box or use "Remove model" to stop. Items already read keep their results until you clear the analysis.'
        ]
      },
      {
        heading: 'Searching',
        points: [
          'Type words in the Library search box. Items whose title, file name or tags match come first, as before. Items that match by meaning follow under "Similar items".',
          'The model is a rough guide, not a guarantee: it reads big, clear subjects and large text in a picture well, and can miss small details or rank unrelated items low but not absent. Judge by the first few results.',
          'The search words are turned into numbers on this computer; the last few are kept in memory only and forgotten when you lock.'
        ]
      },
      {
        heading: 'Suggestions, smart collections and automatic sorting',
        points: [
          'Suggestions… proposes folders for unfiled items (only folders that already hold at least 3 analysed items) and titles for untitled items. Nothing changes until you accept; accepted batches can be undone from the bar that appears.',
          'Smart collections are saved searches (words, tags or quality such as Best quality, Dark or Near-duplicates). They list items live and never move or change them.',
          '"Sort new items into matching folders automatically" (Storage and cache…) files items imported after you switched it on into the folder that matches best, and tells you how many it moved, with Undo.',
          'Suggestions are rough on purpose: check them before accepting, especially when folders hold very different pictures.'
        ]
      },
      {
        heading: 'Protected folders',
        points: [
          'Items in protected folders are analysed only while their folder is unlocked, and what is learned is stored encrypted in that folder\'s own files. Untick "Also analyse items in protected folders" to skip them.',
          'A locked folder gives no search results, no suggestions and no counts, and nothing is ever suggested across a protected boundary: an item is only offered folders in its own protected area.'
        ]
      }
    ],
    related: ['library', 'protection']
  },
  {
    id: 'assistant',
    title: 'AI and its chats',
    summary: 'AI that answers questions and proposes changes you approve, and how its chats are kept.',
    keywords: ['assistant', 'chat', 'chats', 'ai', 'ask', 'question', 'change', 'approve', 'undo', 'new chat', 'rename chat', 'delete chat', 'automatically', 'safe changes', 'language model'],
    view: 'montage',
    sections: [
      {
        heading: 'One AI',
        text: [
          'Open AI with the AI button. There is one conversation and no modes: ask about your project ("How long is scene 2?") or about how the app works, or describe a change ("make scene 1 longer"). AI decides for itself whether to answer or to answer and propose changes.',
          'It runs on this computer with a language model you download once (Settings → Storage and cache…). It cannot open files or change anything by itself.'
        ]
      },
      {
        heading: 'Changes',
        points: [
          'A proposed change appears in the chat as a card that lists each step with a Low risk or Review badge. Untick steps you do not want, then choose Apply, or Reject. Nothing changes until you apply.',
          'After applying, the card has Undo, which takes the whole change back in one step.',
          '"Apply small, safe changes automatically" (off by default) applies small, low-risk changes without asking, with Undo on the card. Removing or merging things always waits for your approval.'
        ]
      },
      {
        heading: 'Chats',
        points: [
          'Chats lists your earlier chats, newest first. Search finds them by title. Each chat gets a title from its first message; rename it with the pencil, delete it with the bin (you are asked first). New chat starts a fresh one; the old one stays in the list.',
          'A chat remembers which project it was about and says so when you open it with a different project open. AI always looks at the project that is open now.',
          'Chats belong to your profile and are kept on this computer, encrypted when the app is encrypted, so they cannot be read while it is locked. Guest sessions keep chats only until the guest session ends. Turns written while protected content was visible to AI are hidden again when that is switched off.'
        ]
      }
    ],
    related: ['media-search', 'protection']
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    summary: 'Fixes for missing files, slow or paused jobs, encoder problems, preview differences and where files go.',
    keywords: ['problem', 'error', 'help', 'missing', 'relink', 'slow', 'performance', 'benchmark', 'disk', 'space', 'paused', 'stuck', 'encoder', 'gpu', 'cpu', 'preview', 'different', 'where', 'files', 'cache', 'locked'],
    tour: 'jobs',
    sections: [
      {
        heading: 'Common problems',
        points: [
          'Files missing: use "Relink … missing…" in Media (or in the Library) and choose the folder they moved to.',
          'Exports are slow: open Settings → Performance…, try Auto (recommended) or Maximum performance, and Run benchmark. Clips prepared once are reused by later exports.',
          'A job paused for low disk space: free some space or use Choose another output folder…, then Resume.',
          'A job paused because a protected folder or project was locked: unlock it, then Resume in Jobs.',
          'A hardware encoder fails: the piece is redone on the CPU (slower). If the planned encoder is unavailable before a job starts, it waits for Continue on CPU.',
          'A protected item shows 🔒 or can\'t be read: unlock its folder in the Library.',
          'The estimate shows "—": open the export dialog and use Measure a short sample.'
        ]
      },
      {
        heading: 'Updating Montage Mirage',
        points: [
          'Settings → About and updates… shows your version and checks the public release page. When a newer version is published, Download update fetches it; nothing installs until you choose Restart to install and confirm.',
          'Each download is checked against the checksum published with the release, and a file that doesn’t match is discarded. Builds aren’t code-signed yet, so that check plus the HTTPS release source is what protects the download.',
          'Restarting waits while a job is running, the Library is importing or moving files, or the open project has unsaved changes: finish, pause or cancel the job, or save the project, then try again. Your projects, Library, keys and settings are kept.',
          '“Also install it when I next close Montage Mirage” is off unless you tick it, and applies to that downloaded update only.'
        ]
      },
      {
        heading: 'Preview and export differ slightly',
        points: [
          'The preview plays at a lower resolution, and a few effects, blend modes and the limiter are close approximations.',
          'Flashing shows only after "Show flashing in the preview"; loudness normalization only after Measure now.',
          'The preview mixes at most 16 panels\' sound; the export mixes them all.'
        ]
      },
      {
        heading: 'Where files go',
        points: [
          'Exports go to a “Montage Maker” folder in Videos unless you choose another; conversions and splits go to its Converted and Split folders. Settings → Setup… can change these.',
          'Settings → Storage and cache… shows and clears caches. The work folder can\'t be moved in this version.'
        ]
      },
      {
        heading: 'Getting more help',
        text: ['Use the ⓘ buttons next to sections, point at controls for tooltips (Settings → Preferences → Tooltips), or open the Tutorial and choose Tour this page.']
      }
    ],
    related: ['export', 'protection', 'getting-started']
  }
]

export const helpTopic = (id: HelpTopicId): HelpTopic => HELP_TOPICS.find((t) => t.id === id)!

/** All of a topic's section text, lower-cased, for searching. */
const bodyText = (t: HelpTopic): string =>
  t.sections
    .flatMap((s) => [s.heading ?? '', ...(s.text ?? []), ...(s.steps ?? []), ...(s.points ?? [])])
    .join('\n')
    .toLowerCase()

const INDEX = HELP_TOPICS.map((t) => ({
  topic: t,
  title: t.title.toLowerCase(),
  keywords: t.keywords.join('\n').toLowerCase(),
  summary: t.summary.toLowerCase(),
  body: bodyText(t)
}))

/** Case-insensitive search over title, summary, keywords and all text; best matches first (title > keywords > summary > body). */
export function searchHelp(query: string): HelpTopic[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return [...HELP_TOPICS]
  const scored: { topic: HelpTopic; score: number; order: number }[] = []
  INDEX.forEach((e, order) => {
    let score = 0
    for (const w of words) {
      const s = e.title.includes(w) ? 8 : e.keywords.includes(w) ? 4 : e.summary.includes(w) ? 2 : e.body.includes(w) ? 1 : 0
      if (!s) return
      score += s
    }
    scored.push({ topic: e.topic, score, order })
  })
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((s) => s.topic)
}
