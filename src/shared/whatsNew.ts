/**
 * PQ-7: "What's new" for the release in development (pure data, no network). Only features that are built and reachable
 * in this build are listed; a feature still behind a flag or without playback verified on this machine says so here.
 * The demo project (Help > What's new > Open demo project) shows the music items.
 */
export interface WhatsNewItem {
  title: string
  detail: string
}

export const WHATS_NEW_RELEASE = '1.6.9'

export const WHATS_NEW_ITEMS: readonly WhatsNewItem[] = Object.freeze([
  {
    title: 'Instrument tracks',
    detail: 'Instrument tracks with the built-in Init, Keys, Pad and Bass presets. The demo project has a Keys and a Bass track. Sound needs the audio service on this computer.'
  },
  {
    title: 'MIDI clips',
    detail: 'MIDI clips on MIDI, instrument and drum tracks. The demo project shows an eight-bar arpeggio and bass line.'
  },
  {
    title: 'Pop-out windows for Music Studio',
    detail: 'The arrangement, piano roll and mixer can each open in their own window, and come back when you close them.'
  },
  {
    title: 'Send feedback',
    detail: 'Help > Send feedback saves a local file with your note. Nothing is uploaded; you decide whether to share it.'
  }
])
