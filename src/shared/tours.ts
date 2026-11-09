/**
 * Page tours: short guided walks over the real controls of each workspace. A tour only points at things
 * (it may open a collapsed section, and closes it again afterwards); it never changes the project.
 */

export type TourId = 'quick' | 'advanced' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'
export type TourView = 'montage' | 'library' | 'convert' | 'split' | 'jobs' | 'browser'

export interface TourStep {
  /** CSS selector of the control to point at. */
  target: string
  /** Only an element whose text starts with this (for buttons that share a class). */
  text?: string
  title: string
  body: string
  /** A collapsed section (its `data-section` id) to open for this step; it is closed again when the tour ends. */
  reveal?: string
  /** Skipped when the control isn't shown (for example before a file is open). */
  optional?: boolean
}

export interface Tour {
  id: TourId
  title: string
  view: TourView
  mode?: 'quick' | 'advanced'
  steps: TourStep[]
}

export const TOURS: Tour[] = [
  {
    id: 'quick',
    title: 'Quick Mode',
    view: 'montage',
    mode: 'quick',
    steps: [
      {
        target: '.studio-pill',
        title: 'Pages',
        body: 'The pill at the left of the bar names the studio or page you are on and opens the list of studios and pages. Video Studio builds montages. Library keeps media for reuse, Convert and Split / Trim work on single files, and Jobs shows everything running in the background. Switching pages never stops a job.'
      },
      {
        target: '.mode-switch',
        title: 'Quick or Advanced',
        body: 'Quick Mode walks through the essentials step by step. Advanced Mode adds the timeline, scenes, effects, overlays and text. Both edit the same project, so you can switch at any time.'
      },
      {
        target: '.quick nav.steps',
        title: 'The five steps',
        body: 'Media, Layout and timing, Music, Preview and Export. Each step has its own screen: click a step or use Back and Next. A ✓ marks a finished step and a ⚠ one that needs attention.'
      },
      {
        target: '[data-section=media] .panel-header .row',
        title: 'Add media',
        body: 'Add files or a whole folder, or pick items From Library…. You can also drop files and folders onto this area. Your original files are never changed.',
        reveal: 'media'
      },
      {
        target: '.layout-panel .layout-gallery',
        title: 'Choose a layout',
        body: 'Pick how many panels share the screen. Automatic changes the layout as the montage plays; Design… lets you draw your own.',
        reveal: 'layout'
      },
      {
        target: '[data-section=music] .panel-header .row',
        title: 'Music',
        body: 'Add music, then choose how the montage and the music fit together: match the media, fit to the music, or loop the media.',
        reveal: 'music',
        optional: true
      },
      {
        target: '[data-section=text] .texts > .row',
        title: 'Titles, intro and outro',
        body: 'Add a title over the montage, or an intro at the start and an outro at the end: short scenes of their own with a text, over the montage background. Add scene… offers breaks, title cards and empty scenes too.',
        reveal: 'text',
        optional: true
      },
      {
        target: '.toolbar-estimate',
        title: 'Estimate',
        body: 'How long exporting should take and how big the file will be with the current settings. Click it for the details.',
        optional: true
      },
      {
        target: '.export-btn',
        title: 'Export',
        body: 'Opens the Export dialog: format, quality, where the file goes and equal parts. Exports run as jobs, so you can keep editing meanwhile.'
      },
      {
        target: '.tutorial-btn',
        title: 'Help is always here',
        body: 'The Tutorial button opens topics for every part of the app and these tours. Point at a control, or reach it with Tab, for a short explanation; the ⓘ buttons explain more.'
      }
    ]
  },
  {
    id: 'advanced',
    title: 'Advanced Mode',
    view: 'montage',
    mode: 'advanced',
    steps: [
      {
        target: '.advanced .region.left',
        title: 'Media and music',
        body: 'Everything this project uses. Add files, folders or Library items here. The ⇤ button hides the column to make room.'
      },
      {
        target: '.advanced .region.center',
        title: 'Preview',
        body: 'Plays the montage with its effects, overlays and sound. The size menu (Full, 1/2, 1/4) only changes the preview, never the export.'
      },
      {
        target: '.advanced .region.right',
        title: 'Properties',
        body: 'Settings for what you have selected and for the whole montage: clips, overlays, titles and text, layout and panels, effects and sound. Each section has an ⓘ with more detail.'
      },
      {
        target: '.tl-toolbar',
        title: 'Timeline tools',
        body: 'Split, Duplicate, Remove and Select matching work on the selected clips. Click selects a clip, Ctrl+click adds one, Shift+click selects a range, and dragging selects an area.',
        optional: true
      },
      {
        target: '.tl-body',
        title: 'Timeline',
        body: 'One lane for each panel, plus the music. The zoom buttons above it change the scale; right-click a clip for more actions.',
        optional: true
      },
      {
        target: '.mixer-btn',
        title: 'Mixer',
        body: 'Levels, mute and solo, EQ and loudness for the panels and the music. Playback keeps going while it is open. The listening volume only changes what you hear, not the export.'
      },
      {
        target: '.undo-redo',
        title: 'Undo and redo',
        body: 'Every edit can be undone (Ctrl+Z) and redone (Ctrl+Y). Pointing at the button says what it will undo.',
        optional: true
      }
    ]
  },
  {
    id: 'library',
    title: 'Library',
    view: 'library',
    steps: [
      {
        target: '.lib-side',
        title: 'Places and folders',
        body: 'All media, Favourites, Recently used and Finished exports, then your folders and collections. A locked protected folder shows only a neutral name.',
        optional: true
      },
      {
        target: '.lib-head .row',
        title: 'Import',
        body: 'Import files or folders. You choose whether the Library just remembers where they are or keeps its own copy. Protected folders always keep an encrypted copy.',
        optional: true
      },
      {
        target: '.lib-protect',
        title: 'Protected folders',
        body: 'Folders with a password (and a recovery key) keep encrypted copies. The files you imported from stay where they were, unencrypted.',
        optional: true
      },
      {
        target: '.lib-toolbar',
        title: 'Find things',
        body: 'Search by title, name or tag, filter by type and preparation state, sort, and switch between grid, list and details.',
        optional: true
      },
      {
        target: '.library-bar',
        title: 'Use the selection',
        body: 'Add the selected items to the open project, look for duplicates, or use the Selected menu to move, copy, title, tag or remove them.',
        optional: true
      },
      {
        target: '.lib-prep',
        title: 'Background preparation',
        body: 'How much the Library prepares while the computer is free: Basic, Balanced or Prepare for editing. Playback and exports always come first.',
        optional: true
      },
      {
        target: '.lib-storage',
        title: 'Storage',
        body: 'Where the Library is kept, with move…, back up… and restore…. Each copies the Library file by file and checks it; nothing is decrypted.',
        optional: true
      },
      {
        target: '.library-empty .library-intro',
        title: 'No Library yet',
        body: 'Create a Library here when you want one. It is optional: projects can use files from anywhere without it.',
        optional: true
      }
    ]
  },
  {
    id: 'convert',
    title: 'Convert',
    view: 'convert',
    steps: [
      {
        target: '.panel-header .row',
        title: 'Add files',
        body: 'Add the files or folders to convert. The originals are not changed; converted files are new files.'
      },
      {
        target: '.filter-bar',
        title: 'Choose which files',
        body: 'Filter by name and type, then select the files to convert. "select all matching" selects every file the filter shows.',
        optional: true
      },
      {
        target: '.convert-side',
        title: 'What to make',
        body: 'Choose the conversion and its settings, where the results go (a folder, the Library, or both), and save the settings as a preset.'
      },
      {
        target: '.convert-summary',
        title: 'Try, then convert',
        body: 'Try a sample converts a short part first so you can check it. Convert queues a job; you can follow it on the Jobs tab.'
      }
    ]
  },
  {
    id: 'split',
    title: 'Split / Trim',
    view: 'split',
    steps: [
      {
        target: '.split-empty .row',
        title: 'Open a file',
        body: 'Open a video or sound file, or pick one From Library…. The original is never changed; the pieces are new files.',
        optional: true
      },
      { target: '.split-modes', title: 'How to cut', body: 'Equal parts, every N seconds, at markers, or From/To extracts.', optional: true },
      {
        target: '[aria-label=Method]',
        title: 'Fast or Precise',
        body: 'Fast copies the original without re-encoding, so cuts move to the nearest keyframe. Precise re-encodes for exact cuts and takes longer.',
        optional: true
      },
      {
        target: '.split-plan',
        title: 'Planned files',
        body: 'Every piece with its start, end and length, including any cut that Fast had to move.',
        optional: true
      },
      {
        target: '.split-side',
        title: 'Save the pieces',
        body: 'Name and destination for the pieces, then queue the job. The toolbar shows Est. split (Fast) or Est. process (Precise).',
        optional: true
      }
    ]
  },
  {
    id: 'jobs',
    title: 'Jobs',
    view: 'jobs',
    steps: [
      {
        target: '.jobs-toolbar',
        title: 'How much the computer may use',
        body: 'Auto, Balanced or Maximum performance for running jobs. Details… shows the hardware, the encoders and an optional benchmark.'
      },
      {
        target: '.jobs-list',
        title: 'Your jobs',
        body: 'Exports, conversions and splits with their progress and time left. Pause, Resume and Cancel are on each job; finished ones offer Play, Open folder, Add to project, Archive and Delete output files… (to the Recycle Bin). Tick several to clean up at once.',
        optional: true
      }
    ]
  },
  {
    id: 'browser',
    title: 'Browser',
    view: 'browser',
    steps: [
      {
        target: '.browser-bar',
        title: 'Browse safely',
        body: 'Type an address or a search. The Browser is walled off: its pages cannot see your projects, media, Library or this app. Bookmark (star), Settings (homepage, popups, history, sign-ins) and Lock Browser are on this bar.'
      },
      {
        target: '.browser-page',
        title: 'The page',
        body: 'Some sites will not let you sign in inside an embedded browser; use Open externally for those. Popups are blocked unless you click a link; a strip above the page lets you allow one.',
        optional: true
      }
    ]
  }
]

export const tourFor = (id: TourId): Tour => TOURS.find((t) => t.id === id)!

/** The tour for a workspace (Montage depends on the mode). */
export function pageTour(view: TourView, mode: 'quick' | 'advanced'): Tour {
  if (view === 'montage') return tourFor(mode)
  return TOURS.find((t) => t.view === view)!
}
