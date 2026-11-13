/**
 * Page tours: short guided walks over the real controls of each workspace. A tour only points at things
 * (it may open a collapsed section, and closes it again afterwards); it never changes the project.
 * Each step body is one short sentence (NotifyHelpV2 callout); the Help guides carry the detail.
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
        body: 'Click the pill to switch studio or page; running jobs keep going.'
      },
      {
        target: '.mode-switch',
        title: 'Quick or Advanced',
        body: 'Advanced adds the timeline and effects; both edit the same project.'
      },
      {
        target: '.quick nav.steps',
        title: 'The five steps',
        body: 'Click a step to open it; ✓ means done and ⚠ needs attention.'
      },
      {
        target: '[data-section=media] .panel-header .row',
        title: 'Add media',
        body: 'Add or drop files and folders here; originals are never changed.',
        reveal: 'media'
      },
      {
        target: '.layout-panel .layout-gallery',
        title: 'Choose a layout',
        body: 'Pick how many panels share the screen, or draw your own.',
        reveal: 'layout'
      },
      {
        target: '[data-section=music] .panel-header .row',
        title: 'Music',
        body: 'Add music and choose how it fits the montage.',
        reveal: 'music',
        optional: true
      },
      {
        target: '[data-section=text] .texts > .row',
        title: 'Titles, intro and outro',
        body: 'Add a title over the montage, or an intro and outro scene.',
        reveal: 'text',
        optional: true
      },
      {
        target: '.toolbar-estimate',
        title: 'Estimate',
        body: 'Expected export time and file size; click for details.',
        optional: true
      },
      {
        target: '.export-btn',
        title: 'Export',
        body: 'Choose format and destination; exports run as jobs while you edit.'
      },
      {
        target: '.tutorial-btn',
        title: 'Help is always here',
        body: 'Open guides and tours here, or press F1 on any control.'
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
        body: 'Everything this project uses; ⇤ hides the column.'
      },
      {
        target: '.advanced .region.center',
        title: 'Preview',
        body: 'Plays the montage; its size menu never changes the export.'
      },
      {
        target: '.advanced .region.right',
        title: 'Properties',
        body: 'Settings for the selection and the whole montage.'
      },
      {
        target: '.tl-toolbar',
        title: 'Timeline tools',
        body: 'Split, Duplicate and Remove work on the selected clips.',
        optional: true
      },
      {
        target: '.tl-body',
        title: 'Timeline',
        body: 'One lane per panel plus music; right-click a clip for more.',
        optional: true
      },
      {
        target: '.mixer-btn',
        title: 'Mixer',
        body: 'Levels, mute, solo and EQ for the panels and the music.'
      },
      {
        target: '.undo-redo',
        title: 'Undo and redo',
        body: 'Undo with Ctrl+Z and redo with Ctrl+Y.',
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
        body: 'Smart places first, then your folders and collections.',
        optional: true
      },
      {
        target: '.lib-head .row',
        title: 'Import',
        body: 'Import files or folders, linked or copied into the Library.',
        optional: true
      },
      {
        target: '.lib-protect',
        title: 'Protected folders',
        body: 'Password folders keep encrypted copies; your source files stay as they were.',
        optional: true
      },
      {
        target: '.lib-toolbar',
        title: 'Find things',
        body: 'Search, filter, sort and switch between grid, list and details.',
        optional: true
      },
      {
        target: '.library-bar',
        title: 'Use the selection',
        body: 'Add the selection to the project or manage it from Selected.',
        optional: true
      },
      {
        target: '.lib-prep',
        title: 'Background preparation',
        body: 'How much the Library prepares while the computer is idle.',
        optional: true
      },
      {
        target: '.lib-storage',
        title: 'Storage',
        body: 'Move, back up or restore the Library; nothing is decrypted.',
        optional: true
      },
      {
        target: '.library-empty .library-intro',
        title: 'No Library yet',
        body: 'Create a Library if you want one; it is optional.',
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
        body: 'Add files to convert; the originals are not changed.'
      },
      {
        target: '.filter-bar',
        title: 'Choose which files',
        body: 'Filter by name and type, then select the files to convert.',
        optional: true
      },
      {
        target: '.convert-side',
        title: 'What to make',
        body: 'Choose the conversion, its settings and where results go.'
      },
      {
        target: '.convert-summary',
        title: 'Try, then convert',
        body: 'Try a short sample first, then Convert queues a job.'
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
        body: 'Open a video or sound file; the original is never changed.',
        optional: true
      },
      { target: '.split-modes', title: 'How to cut', body: 'Equal parts, every N seconds, at markers, or From/To.', optional: true },
      {
        target: '[aria-label=Method]',
        title: 'Fast or Precise',
        body: 'Fast cuts at keyframes; Precise re-encodes for exact cuts.',
        optional: true
      },
      {
        target: '.split-plan',
        title: 'Planned files',
        body: 'Every piece with its start, end and length.',
        optional: true
      },
      {
        target: '.split-side',
        title: 'Save the pieces',
        body: 'Name the pieces, choose where they go, then queue the job.',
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
        body: 'How much of the computer running jobs may use.'
      },
      {
        target: '.jobs-list',
        title: 'Your jobs',
        body: 'Every job with its progress; pause, resume or cancel each one.',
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
        body: 'Type an address; pages cannot see your projects or media.'
      },
      {
        target: '.browser-page',
        title: 'The page',
        body: 'If a site will not sign you in here, use Open externally.',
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
