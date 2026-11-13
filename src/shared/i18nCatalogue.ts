// English source catalogue (PQ-3). Every key used by t()/translate() is defined here first.
// Keys are added in the same commit as the code that uses them. Progressive extraction: each release's PLAN
// lists the touched areas whose strings move here (docs/adr/2026-11-09-i18n-layer.md).

export const EN_CATALOGUE: Readonly<Record<string, string>> = Object.freeze({
  'common.itemCount': '{count, plural, =0 {No items} one {# item} other {# items}}',
  'common.cancel': 'Cancel',
  'common.create': 'Create',
  // New Music Project dialog (PQ-3b)
  'newMusic.title': 'New Music Project',
  'newMusic.intro': 'Tempo and time signature can be changed later. The sample rate is fixed for this project.',
  'newMusic.startFrom': 'Start from',
  'newMusic.tempo': 'Tempo (bpm)',
  'newMusic.timeSignature': 'Time signature',
  'newMusic.beatsPerBar': 'Beats per bar',
  'newMusic.beatUnit': 'Beat unit',
  'newMusic.sampleRate': 'Sample rate',
  'newMusic.rateKhz': '{khz} kHz',
  // Starter templates (src/shared/music/starter.ts, FIX-REVIEW-1.6.9 cp4)
  'musicTemplate.songwriter.label': 'Songwriter (4 tracks)',
  'musicTemplate.songwriter.hint': 'Four empty audio tracks and a master',
  'musicTemplate.vocal.label': 'Vocal recording (3 tracks)',
  'musicTemplate.vocal.hint': 'Takes track, comp track and a backing track, ready to record',
  'musicTemplate.empty.label': 'Empty',
  'musicTemplate.empty.hint': 'No tracks; add them as you go',
  'musicTemplate.genre-electronic.label': 'Electronic',
  'musicTemplate.genre-electronic.hint': 'Planned',
  'musicTemplate.genre-band.label': 'Band recording',
  'musicTemplate.genre-band.hint': 'Planned',
  // Send feedback dialog (PQ-6)
  'feedback.title': 'Send feedback',
  'feedback.back': 'Back',
  'feedback.note': 'Your note',
  'feedback.screenshot': 'Include a screenshot of this window',
})
