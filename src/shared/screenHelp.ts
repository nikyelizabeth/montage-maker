/**
 * Contextual help for the Help panel "For this screen" tab (NotifyHelpV1).
 * Pure facts; the panel and tours render them.
 */

import type { TourView } from './tours'

export type HelpScreen =
  | TourView
  | 'music-arrange'
  | 'music-mix'
  | 'music-edit'
  | 'home'
  | 'player'

export interface ScreenHelpItem {
  title: string
  body: string
  /** Optional tour step target hint (for "Show me" when wired). */
  showMe?: string
}

export interface ScreenHelp {
  heading: string
  items: ScreenHelpItem[]
  shortcuts: { keys: string; label: string }[]
}

const MONTAGE_QUICK: ScreenHelp = {
  heading: 'Montage · Quick',
  items: [
    { title: 'Add media', body: 'Add files, a folder, or From Library. Sound files dropped here go to Music.' },
    { title: 'Layout and timing', body: 'Pick a layout and set how long each item stays on screen.' },
    { title: 'Music', body: 'Add songs and choose whether the video follows the media or the music.' },
    { title: 'Export', body: 'Check size, frame rate and quality, then Export video….' }
  ],
  shortcuts: [
    { keys: 'Ctrl+S', label: 'Save' },
    { keys: 'Ctrl+Z', label: 'Undo' },
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const MONTAGE_ADV: ScreenHelp = {
  heading: 'Montage · Advanced',
  items: [
    { title: 'Select and edit clips', body: 'Click, Ctrl+click or drag on the timeline. S splits at the playhead; Delete removes from the timeline only.' },
    { title: 'Properties', body: 'Clips, overlays, titles, layout, effects and sound for the selection live on the right.' },
    { title: 'Rebuild', body: 'After hand edits, "Library or settings changed · Rebuild…" remakes clips; Undo brings hand edits back.' },
    { title: 'Tour this page', body: 'Use Show me to walk the real controls; nothing in your project changes.' }
  ],
  shortcuts: [
    { keys: 'S', label: 'Split' },
    { keys: 'Ctrl+D', label: 'Duplicate' },
    { keys: 'Delete', label: 'Remove' },
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'Space', label: 'Play/stop' }
  ]
}

const LIBRARY: ScreenHelp = {
  heading: 'Library',
  items: [
    { title: 'Import', body: 'Import files or a folder; leave them where they are or copy into the Library.' },
    { title: 'Organise', body: 'Folders, collections and favourites. Drag items onto a folder or Favourites.' },
    { title: 'Search', body: 'Titles, tags and (with the model) search by meaning. Protected folders stay out of results while locked.' },
    { title: 'Add to project', body: 'Selected items go into the open project; Media and Music also have From Library….' }
  ],
  shortcuts: [
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const CONVERT: ScreenHelp = {
  heading: 'Convert',
  items: [
    { title: 'Pick a conversion', body: 'HEIC → JPEG, resize, extract audio, and more. Originals are never changed.' },
    { title: 'Try a sample', body: 'Convert the first few files before running the whole batch in Jobs.' }
  ],
  shortcuts: [
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const SPLIT: ScreenHelp = {
  heading: 'Split / Trim',
  items: [
    { title: 'Modes', body: 'Equal parts, every N seconds, markers, or From/To extracts.' },
    { title: 'Fast or Precise', body: 'Fast copies streams; Precise re-encodes for exact frames and fades.' }
  ],
  shortcuts: [
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const JOBS: ScreenHelp = {
  heading: 'Jobs',
  items: [
    { title: 'Background work', body: 'Exports, conversions and splits run here one after another and resume after a restart.' },
    { title: 'Pause and retry', body: 'Pause, Resume, Cancel, Retry, Open folder and Play are on each row.' }
  ],
  shortcuts: [
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const BROWSER: ScreenHelp = {
  heading: 'Browser',
  items: [
    { title: 'Walled-off pages', body: 'Pages cannot see projects, the Library or keys. Home, Media and Lock live in the toolbar.' },
    { title: 'Save media', body: 'Only download media you have the right to save. Progress is in Jobs.' }
  ],
  shortcuts: [
    { keys: 'Ctrl+Shift+B', label: 'Bookmarks bar' },
    { keys: 'Ctrl+H', label: 'History' },
    { keys: 'Ctrl+K', label: 'Commands' }
  ]
}

const MUSIC_ARRANGE: ScreenHelp = {
  heading: 'Music Studio · Arrange',
  items: [
    { title: 'Record a take', body: 'Arm the track (R), press Space. Takes stack into lanes.', showMe: 'music-arm' },
    { title: 'Comp the best parts', body: 'Drag across a take lane to pick that part.', showMe: 'music-comp' },
    { title: 'Loop a section', body: 'Drag on the ruler or press L with a selection.' },
    { title: 'Freeze a heavy track', body: 'Right-click → Freeze to save CPU.' }
  ],
  shortcuts: [
    { keys: 'Space', label: 'Play/stop' },
    { keys: 'L', label: 'Loop' },
    { keys: 'S', label: 'Split' },
    { keys: 'R', label: 'Arm' },
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'M', label: 'Mute' }
  ]
}

const MUSIC_MIX: ScreenHelp = {
  heading: 'Music Studio · Mix',
  items: [
    { title: 'Levels', body: 'Faders, mute and solo affect the mix you hear and export.' },
    { title: 'Inserts', body: 'Plug-in slots on tracks and the master; bypass keeps the slot without processing.' }
  ],
  shortcuts: [
    { keys: 'Space', label: 'Play/stop' },
    { keys: 'M', label: 'Mute' },
    { keys: 'Ctrl+K', label: 'Commands' }
  ]
}

const MUSIC_EDIT: ScreenHelp = {
  heading: 'Music Studio · Edit',
  items: [
    { title: 'Piano roll', body: 'Edit MIDI notes and velocities for the selected clip.' },
    { title: 'Audio clips', body: 'Trim and move audio on the arrangement; Split cuts at the playhead.' }
  ],
  shortcuts: [
    { keys: 'Space', label: 'Play/stop' },
    { keys: 'S', label: 'Split' },
    { keys: 'Ctrl+K', label: 'Commands' }
  ]
}

const HOME: ScreenHelp = {
  heading: 'Home',
  items: [
    { title: 'Continue', body: 'Open your last project, or pick one from Recent.' },
    { title: 'Create', body: 'Start a Video, Music or Music Video project from the cards.' }
  ],
  shortcuts: [
    { keys: 'Ctrl+K', label: 'Commands' },
    { keys: 'F1', label: 'Help' }
  ]
}

const PLAYER: ScreenHelp = {
  heading: 'Player',
  items: [
    { title: 'Play media', body: 'Open a file or queue items to play without editing a project.' }
  ],
  shortcuts: [
    { keys: 'Space', label: 'Play/stop' },
    { keys: 'Ctrl+K', label: 'Commands' }
  ]
}

export function screenHelpFor(screen: HelpScreen, mode: 'quick' | 'advanced' = 'advanced'): ScreenHelp {
  switch (screen) {
    case 'montage':
      return mode === 'quick' ? MONTAGE_QUICK : MONTAGE_ADV
    case 'library':
      return LIBRARY
    case 'convert':
      return CONVERT
    case 'split':
      return SPLIT
    case 'jobs':
      return JOBS
    case 'browser':
      return BROWSER
    case 'music-arrange':
      return MUSIC_ARRANGE
    case 'music-mix':
      return MUSIC_MIX
    case 'music-edit':
      return MUSIC_EDIT
    case 'home':
      return HOME
    case 'player':
      return PLAYER
    default:
      return MONTAGE_ADV
  }
}

/** Resolve HelpScreen from app navigation facts. */
export function helpScreenOf(opts: {
  view: string
  studio?: 'video' | 'music' | 'combined'
  musicView?: 'arrange' | 'mix' | 'edit'
  mode?: 'quick' | 'advanced'
}): HelpScreen {
  if (opts.view === 'home') return 'home'
  if (opts.view === 'player') return 'player'
  if (opts.studio === 'music' || (opts.studio === 'combined' && opts.view === 'montage' && opts.musicView)) {
    const mv = opts.musicView ?? 'arrange'
    if (mv === 'mix') return 'music-mix'
    if (mv === 'edit') return 'music-edit'
    return 'music-arrange'
  }
  if (opts.view === 'library' || opts.view === 'convert' || opts.view === 'split' || opts.view === 'jobs' || opts.view === 'browser' || opts.view === 'montage') {
    return opts.view
  }
  return 'montage'
}
