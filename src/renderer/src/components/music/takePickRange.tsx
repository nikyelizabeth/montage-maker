import type { MusicSection } from '../../../../shared/music/model'
import type { PickRange } from '../../../../shared/music/comping'
import { useMusicLoop, validLoop } from '../../store/musicTransport'
import { Select } from '../../ui/Fields'

export interface PickRanges { loop: { start: number; end: number } | null; punch: { start: number; end: number } | null }

/**
 * The loop and punch ranges a take pick can be limited to (timeline samples, end exclusive). They are the range markers as set,
 * whether or not loop/punch is switched on: the user marks the part to comp with the same markers used for recording.
 */
export function useTakePickRanges(section: MusicSection): PickRanges {
  const l = useMusicLoop()
  const p = section.punch
  return {
    loop: validLoop(l) ? { start: l.start!, end: l.end! } : null,
    punch: p && Number.isSafeInteger(p.start) && Number.isSafeInteger(p.end) && p.end > p.start ? { start: p.start, end: p.end } : null
  }
}

/** "Use picks" choice of the take lanes panel: whole take, loop range or punch range (missing ranges are disabled). */
export function TakePickRangeSelect({ value, onChange, ranges, trackId }: { value: PickRange; onChange: (v: PickRange) => void; ranges: PickRanges; trackId: string }): React.JSX.Element {
  return (
    <Select<PickRange>
      label="Use picks"
      value={value}
      testId={`comp-pick-range-${trackId}`}
      title="What Use takes from a take: all of it, or only the part inside the loop or punch range"
      options={[
        { value: 'take', label: 'Whole take' },
        { value: 'loop', label: ranges.loop ? 'Loop range' : 'Loop range (no loop set)', disabled: !ranges.loop },
        { value: 'punch', label: ranges.punch ? 'Punch range' : 'Punch range (no punch set)', disabled: !ranges.punch }
      ]}
      onChange={onChange}
    />
  )
}
