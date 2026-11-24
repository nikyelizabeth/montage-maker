/**
 * Labs / experimental feature flags for private DEV builds (PROC-dev-build-channel).
 * Shipped unfinished work stays dark (default off). Milestone builds hide this list in Settings.
 * Runtime FLAGS.musicStudio remains in startup.ts — that flag is shipped, not experimental.
 */

export type LabsRisk = 'low' | 'medium' | 'high'

export interface LabsFlag {
  /** Stable id stored in prefs when a Labs toggle exists (future); never a display string. */
  id: string
  /** Short name shown in Settings → Labs. */
  name: string
  /** What enabling it does. */
  description: string
  /** Honest risk for the owner. */
  risk: LabsRisk
  /** Default is always off for unfinished work. */
  defaultEnabled: false
}

/**
 * Experimental flags visible only on private-dev builds (and unpackaged develop runs).
 * Add a row when unfinished work lands behind a flag; remove when it graduates to a milestone.
 */
export const LABS_FLAGS: readonly LabsFlag[] = [
  {
    id: 'labs.isolatedDevProfile',
    name: 'Prefer separate development profile',
    description:
      'When on, the next private-dev launch can use a separate user-data folder so schema experiments do not touch the stable profile. Forced on automatically for Schema-risk: yes builds.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.showRollbackList',
    name: 'Show previous-build list in Updates',
    description: 'Lists the last private-dev builds for an explicit rollback install. Never auto-downgrades.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.inputPresets',
    name: 'Input presets and band setup',
    description:
      '1.6.12 work-ahead: name and save input layouts per interface, and open a multi-input band setup grid (create/arm tracks from inputs). Off until enabled here; ships dark before 1.6.11 is published.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.scaleAwarePianoRoll',
    name: 'Scale-aware piano roll',
    description:
      '1.6.13 work-ahead: project/clip key and scale on the piano roll, scale row highlighting, snap/fold to scale, and ghost notes from other MIDI tracks. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.multiClipMidiEdit',
    name: 'Multi-clip MIDI editing',
    description:
      '1.6.13 work-ahead: show and edit notes from several MIDI clips/tracks in one piano roll with per-track colours, switching the active track, and one shared undo step per edit. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.snapToTransients',
    name: 'Snap to transients',
    description:
      '1.6.13 work-ahead: arrangement snap menu gains Transients — edit, split and selection snap to detected onsets from analysis or waveform peaks (shared cache). Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.editGroups',
    name: 'Arrangement edit groups',
    description:
      '1.6.13 work-ahead: link tracks so move, trim, split, fade and delete apply to phase-aligned clips across the group as one undo step. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.beatMapping',
    name: 'Beat mapping',
    description:
      '1.6.13 work-ahead: build a tempo map from bar markers (and analysis beats) so free-time audio stays in place while the grid and MIDI conform. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.stripSilence',
    name: 'Strip silence',
    description:
      '1.6.13 work-ahead: split selected audio clips at quiet gaps using waveform peaks (or analysis RMS). Arrangement clip menu and Ctrl K open the dialog; one undo step. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.crossfadeEditor',
    name: 'Crossfade editor',
    description:
      '1.6.13 work-ahead: edit equal-gain or equal-power crossfades between two abutting or overlapping audio clips (zero-crossing snap when PCM is available). Arrangement clip menu and Ctrl K; one undo step. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.trackTransfer',
    name: 'Track import/export',
    description:
      '1.6.13 work-ahead: import selected tracks from another Mirage project (or export them as a .mmtracks.json package). File → Import/Export and Ctrl K; one undo step on import. Encrypted media stays sealed. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.clipGainLane',
    name: 'Clip gain lane',
    description:
      '1.6.13 work-ahead: show a dedicated Clip Gain Lane under the selected audio clip in Arrangement (points, linear-in-gain curve, Clear). Waveform overlay stays always-on. Off until enabled here; one undo step per gesture.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.samplePencil',
    name: 'Sample pencil',
    description:
      '1.6.14: at maximum arrangement zoom, redraw individual samples on an audio clip to remove a click. Stored as a non-destructive offline process; one undo per Apply. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.recordSafe',
    name: 'Record-safe and record-on-signal',
    description:
      '1.6.14: per-track record-safe lock, and optional armed recording that starts when the input crosses a threshold (with a pre-roll buffer). Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.inactiveTracks',
    name: 'Inactive tracks',
    description:
      '1.6.14: make a track inactive so it is not loaded, played or rendered, while all its settings, clips and plug-in slots stay in the project; reactivate restores it exactly. Works on several tracks at once. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.syncedSamplePreview',
    name: 'Synced sample preview',
    description:
      '1.6.14: in the Loop browser, preview loops stretched to the project tempo and transposed to the project key (same stretch engine as Apply stretch). Per-preview toggles; off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.noteRepeat',
    name: 'Note repeat and 16 levels',
    description:
      '1.6.14: while a pad or key is held, repeat notes at a musical rate with swing and gate; optional 16-levels mode spreads one sound across pads by velocity, pitch or filter. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.automationFollow',
    name: 'Automation follows clips',
    description:
      '1.6.14: when on (the in-feature default), moving or duplicating a clip also moves or copies the automation under it on its track as one undo step. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.automationWriteSelection',
    name: 'Write automation to selection',
    description:
      '1.6.14: write current values across the loop (or selected clip), snapshot parameters into automation, or relative-write a volume range. One undo per action. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  },
  {
    id: 'labs.surroundPanner',
    name: 'Surround panner',
    description:
      '1.6.12 work-ahead: a surround master format (LCR, 5.1, 7.1, 7.1.4) in Song and a surround panner per track in the Inspector, with automation lanes. The mix is folded to stereo for playback and export. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.adr',
    name: 'ADR cues',
    description:
      '1.8.9 work-ahead: an ADR cue list (character, line, picture window), a picture-locked loop record that uses the normal recorder, and sync-to-original placement. Ctrl K › ADR cues. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.sfxSpotting',
    name: 'SFX spotting',
    description:
      '1.8.9 work-ahead: place Library sounds that have a permissive or user-owned licence at timeline markers, keep credit text for the credits roll. Ctrl K › Spot sound effects. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.dialogueConform',
    name: 'Dialogue conform',
    description:
      '1.8.9 work-ahead: after a picture change, preview and apply the moves and trims for your dialogue clips from a list of picture inserts and deletes (one undo step, sources untouched). Ctrl K › Conform dialogue to picture change. Not the Library conform. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.postCueSheet',
    name: 'Post cue sheet',
    description:
      '1.8.9 work-ahead: a list of what plays and when (music, effects, dialogue) with source, licence and credit text you type in, exported as CSV or text. Ctrl K › Post cue sheet. Only what you enter is written; nothing is marked as cleared. Not the CD cue sheet. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.spectralRepair',
    name: 'Spectral repair',
    description:
      '1.8.9 work-ahead: look at a clip as a spectrogram, mark hum bands or clicks, and save the repair as a recipe on the clip (one undo step, source file never changed). Ctrl K › Spectral repair. Rendering a repaired file is not in this version. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.objectAudio',
    name: 'Object audio',
    description:
      '1.8.8 work-ahead: make a music track a positioned object (azimuth, elevation, distance, size, gain) with top and side panners and automation lanes, rendered into a surround master. Off until enabled here.',
    risk: 'medium',
    defaultEnabled: false
  },
  {
    id: 'labs.pictureModulation',
    name: 'Modulate picture',
    description:
      '1.6.16: in the Modulation dialog, let an LFO, step, envelope or MIDI modulator move the whole picture of a Music Video (opacity, scale, position, rotation, brightness, contrast, saturation, blur) in Preview and export. Off until enabled here.',
    risk: 'low',
    defaultEnabled: false
  }
]

export const labsFlagById = (id: string): LabsFlag | undefined => LABS_FLAGS.find((f) => f.id === id)

/** True when this installed version is a private-dev prerelease (`x.y.z-dev.N`). */
export function isPrivateDevVersion(version: string): boolean {
  const m = /^v?\d+\.\d+\.\d+-dev(?:\.|$)/i.exec(version.trim())
  return !!m
}

/**
 * Settings → Labs is shown for private-dev installers and for unpackaged develop runs.
 * Milestone / stable private builds hide unfinished flags.
 */
export function labsVisible(version: string, packaged: boolean): boolean {
  if (!packaged) return true
  return isPrivateDevVersion(version)
}
