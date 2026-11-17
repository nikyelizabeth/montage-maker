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
    id: 'labs.surroundPanner',
    name: 'Surround panner',
    description:
      '1.6.12 work-ahead: a surround master format (LCR, 5.1, 7.1, 7.1.4) in Song and a surround panner per track in the Inspector, with automation lanes. The mix is folded to stereo for playback and export. Off until enabled here.',
    risk: 'medium',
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
