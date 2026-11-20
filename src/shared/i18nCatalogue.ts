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
  // What's new dialog (PQ-7 data + R14-whats-new-i18n chrome extraction)
  'whatsNew.title': "What's new in {version}",
  'whatsNew.close': 'Close',
  'whatsNew.openDemo': 'Open demo project',
  'whatsNew.demoNote': 'The demo project is a new, unsaved copy made from generated sample music. Your own projects are not changed.',
  'whatsNew.item.instruments.title': 'Instrument tracks',
  'whatsNew.item.instruments.detail':
    'Instrument tracks with the built-in Init, Keys, Pad and Bass presets. The demo project has a Keys and a Bass track. Sound needs the audio service on this computer.',
  'whatsNew.item.midiClips.title': 'MIDI clips',
  'whatsNew.item.midiClips.detail':
    'MIDI clips on MIDI, instrument and drum tracks. The demo project shows an eight-bar arpeggio and bass line.',
  'whatsNew.item.popOut.title': 'Pop-out windows for Music Studio',
  'whatsNew.item.popOut.detail':
    'The arrangement, piano roll and mixer can each open in their own window, and come back when you close them.',
  'whatsNew.item.feedback.title': 'Send feedback',
  'whatsNew.item.feedback.detail':
    'Help > Send feedback saves a local file with your note. Nothing is uploaded; you decide whether to share it.',
  // 1.6.17 core editing: source monitor (SourceMonitor.tsx, pointEditUi.ts)
  'ce.monitor.title': 'Source · {name}',
  'ce.monitor.keysHere': 'Keys control the source',
  'ce.monitor.clickForKeys': 'Click here for source keys',
  'ce.monitor.close': 'Close source monitor',
  'ce.monitor.closeTip': 'Close the source monitor (single-monitor layout)',
  'ce.monitor.dragTip': 'Drag onto a timeline lane for the armed edit (use the Insert / Overwrite buttons, or hold Shift while dragging for overwrite)',
  'ce.monitor.label': 'Source monitor: {name}. Keys: Space or K play, L faster, J back, Left and Right step a frame, I In, O Out, X clear marks, comma insert, full stop overwrite, F11 replace, Shift+F11 fit to fill.',
  'ce.monitor.position': 'Source position',
  'ce.monitor.paused': 'Paused',
  'ce.monitor.editsLabel': 'Three and four point edits',
  'ce.monitor.insertHint': 'Or drag this button onto a timeline lane',
  // 1.6.17 core editing: three- and four-point edit buttons (SourceMonitor.tsx, pointEditUi.ts)
  'ce.edit.insert': 'Insert',
  'ce.edit.overwrite': 'Overwrite',
  'ce.edit.replace': 'Replace',
  'ce.edit.fitToFill': 'Fit to fill',
  'ce.edit.tipWithHint': '{label}: {hint}',
  'ce.edit.fromSource': '{label} from source',
  // 1.6.17 core editing: trim mode (TrimMode.tsx, store/trimMode.ts)
  'ce.trim.label': 'Trim mode, two-up view of the edit',
  'ce.trim.leave': 'Leave trim mode',
  'ce.trim.leaveTip': 'Leave trim mode ({shortcut} or Esc)',
  'ce.trim.title': 'Trim · {tool}',
  'ce.trim.edgeOutgoing': ' (outgoing edge)',
  'ce.trim.edgeIncoming': ' (incoming edge)',
  'ce.trim.outgoing': 'Outgoing',
  'ce.trim.incoming': 'Incoming',
  'ce.trim.toolsLabel': 'Trim tools',
  'ce.trim.stopped': 'Stopped',
  'ce.trim.tool.ripple': 'Ripple trim',
  'ce.trim.tool.roll': 'Roll trim',
  'ce.trim.tool.slip': 'Slip',
  'ce.trim.tool.slide': 'Slide',
  // 1.6.17 core editing: J/L cut inspector group (ClipInspector.tsx)
  'ce.jl.title': 'Sound offset (J/L cut)',
  'ce.jl.hint': "Let a clip's sound start before its picture (J) or play on after it (L); Shift+J / Shift+L",
})
