/**
 * MIX-v3-ref-sidechain (Mixer V3.2 Top-30 item 23; board MixerV3-mastering.png): the REFERENCE COMPARISON card on the Mastering
 * console. It shows what Reference match really measured (reference vs mix loudness, width, largest tone difference) and opens
 * that panel in the Tools dock to measure or to apply moves (one undo step there). Listening to the reference file is not built,
 * so the A/B listen switch is disabled with that reason: nothing here pretends to play or change audio.
 */
import { useEffect } from 'react'
import { registerCommands } from '../../store/commands'
import { Button } from '../../ui'
import { referenceCard, useReferenceProfiles } from './referenceCompareModel'

export const REFERENCE_AB_REASON = 'Listening to the reference is not built yet: compare it by measurement (Reference comparison) instead'

/** Opens mixer Tools at Reference match and puts focus on its first button (measure a reference). */
export function openReferenceMatch(): void {
  window.dispatchEvent(new Event('mm-open-mixer-tools'))
  requestAnimationFrame(() => {
    const box = document.querySelector<HTMLElement>('[data-testid="reference-match"]')
    box?.scrollIntoView({ block: 'nearest' })
    box?.querySelector<HTMLElement>('[data-testid="reference-match-load"]')?.focus()
  })
}

/** Registers music.mixerReferenceCompare while the Mix page console is shown. */
export function useReferenceCompareCommand(active: boolean): void {
  useEffect(() => (active ? registerCommands({ 'music.mixerReferenceCompare': { run: openReferenceMatch } }) : undefined), [active])
}

/** A/B listen between mix and reference: disabled with the reason (reference playback is not built). */
export function ReferenceAbButton(): React.JSX.Element {
  return (
    <span className="monitor-tip" data-testid="mixer-master-ref-tip" title={REFERENCE_AB_REASON}>
      <Button data-testid="mixer-master-ref" disabled>A/B</Button>
    </span>
  )
}

export function ReferenceComparisonCard(): React.JSX.Element {
  const m = referenceCard(useReferenceProfiles())
  return (
    <section className="mx-ref-card" data-testid="mixer-ref-card" aria-label="Reference comparison">
      <h4 className="mx-console-head">Reference comparison</h4>
      <div className="mx-console-row">
        <Button data-testid="mixer-ref-a" kind={m.loaded ? 'primary' : undefined} title={m.refTitle} onClick={openReferenceMatch}>{m.refLabel}</Button>
        {m.items.map((x) => (
          <span key={x.id} className="monitor-tip" title={x.title}>
            <Button data-testid={`mixer-ref-${x.id}`} disabled={!x.enabled} onClick={openReferenceMatch}>{x.label}</Button>
          </span>
        ))}
      </div>
      <p className="small muted" role="status" data-testid="mixer-ref-readout">{m.readout}</p>
    </section>
  )
}
