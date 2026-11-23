/**
 * MIX-v3-ref-sidechain (Mixer V3.2 Top-30 item 29; board MixerV3-inspector.png ROUTING "Sidechain…"): the sidechain entry in the
 * Inspector's track section. It picks which track the track's compressor or gate listens to (the existing keyFrom key input, one
 * undo step "Set key source"). Without a keyable effect the picker is disabled with that reason; deeper routing (several keys,
 * key buses) stays in the effect editor. Registers music.mixerSidechain while shown.
 */
import { useEffect, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { Select } from '../../ui'
import { sidechainEntry, sidechainPickCommand } from './sidechainEntryModel'

const NO_KEY = ''

export function SidechainEntryField({ section, trackId }: { section: MusicSection; trackId: string }): React.JSX.Element {
  const e = sidechainEntry(section, trackId)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => setNotice(null), [trackId])
  useEffect(() => registerCommands({
    'music.mixerSidechain': { run: () => document.querySelector<HTMLElement>('[data-testid="insp-sidechain"]')?.focus() }
  }), [])
  const stored = e.value
  const listed = stored !== null && e.options.some((o) => o.id === stored)
  const options = [
    { value: NO_KEY, label: 'None' },
    ...e.options.map((o) => ({ value: o.id, label: o.name })),
    // A stored key that does not play stays visible (and kept) until another pick replaces it.
    ...(stored !== null && !listed ? [{ value: stored, label: `${e.valueName ?? 'Missing track'} — not playing` }] : [])
  ]
  const title = e.disabledReason ?? (e.problem ? `Not playing: ${e.problem}` : `Track whose sound drives this track's ${e.insertLabel.toLowerCase()} (one undo step)`)
  return (
    <div className="inspector-sidechain" data-testid="insp-sidechain-row" data-plays={stored !== null && !e.problem ? '' : undefined}>
      <Select
        label={e.insertId ? `Sidechain · ${e.insertLabel}` : 'Sidechain'}
        value={stored ?? NO_KEY}
        options={options}
        testId="insp-sidechain"
        title={title}
        disabled={e.insertId === null}
        hint={e.disabledReason ?? undefined}
        error={notice ?? (e.problem ? `Not playing: ${e.problem}` : undefined)}
        onChange={(v) => {
          const next = v === NO_KEY ? null : v
          if (next === stored || e.insertId === null) return
          const cmd = sidechainPickCommand(section, trackId, e.insertId, next)
          setNotice('reason' in cmd ? cmd.reason : musicCommand(cmd) ?? null)
        }}
      />
    </div>
  )
}
