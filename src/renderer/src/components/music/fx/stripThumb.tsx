import type { MusicInsert } from '../../../../../shared/audioInserts'
import { THUMB_H, THUMB_W, stripThumb } from '../../../../../shared/music/stripThumb'

/**
 * Strip thumbnail of one built-in insert row (shared/music/stripThumb.ts): EQ response or dynamics transfer curve drawn from
 * the insert's parameters, plus an "M" / "S" tag in mid/side mode and a "K" mark (top left, where a dynamics curve never runs)
 * when a sidechain key from another track plays. Nothing for types without a curve.
 */
export function StripThumb({ ins, rate, keyName = null }: { ins: MusicInsert; rate: number; /** Name of the key source track when its key plays. */ keyName?: string | null }): React.JSX.Element | null {
  const t = stripThumb(ins, rate)
  if (!t) return null
  const label = keyName ? `${t.label}, key from ${keyName}` : t.label
  return (
    <span className={`strip-thumb strip-thumb-${t.kind}`} data-testid="strip-thumb" data-part={t.part ?? undefined} data-tag-corner={t.part ? t.tagCorner : undefined} data-keyed={keyName ? '' : undefined} title={label}>
      <svg viewBox={`0 0 ${THUMB_W} ${THUMB_H}`} width={THUMB_W} height={THUMB_H} role="img" aria-label={label}>
        <path className="strip-thumb-ref" d={t.ref} />
        <path className="strip-thumb-line" d={t.d} />
      </svg>
      {t.part ? <span className="strip-thumb-part" aria-hidden="true">{t.part.startsWith('Mid') ? 'M' : 'S'}</span> : null}
      {keyName ? <span className="strip-thumb-key" data-testid="strip-thumb-key" aria-hidden="true">K</span> : null}
    </span>
  )
}
