import type { MusicInsert } from '../../../../../shared/audioInserts'
import { THUMB_H, THUMB_W, stripThumb } from '../../../../../shared/music/stripThumb'

/**
 * Strip thumbnail of one built-in insert row (shared/music/stripThumb.ts): EQ response or dynamics transfer curve drawn from
 * the insert's parameters, plus an "M" / "S" tag in mid/side mode. Nothing for types without a curve.
 */
export function StripThumb({ ins, rate }: { ins: MusicInsert; rate: number }): React.JSX.Element | null {
  const t = stripThumb(ins, rate)
  if (!t) return null
  return (
    <span className={`strip-thumb strip-thumb-${t.kind}`} data-testid="strip-thumb" data-part={t.part ?? undefined} data-tag-corner={t.part ? t.tagCorner : undefined} title={t.label}>
      <svg viewBox={`0 0 ${THUMB_W} ${THUMB_H}`} width={THUMB_W} height={THUMB_H} role="img" aria-label={t.label}>
        <path className="strip-thumb-ref" d={t.ref} />
        <path className="strip-thumb-line" d={t.d} />
      </svg>
      {t.part ? <span className="strip-thumb-part" aria-hidden="true">{t.part.startsWith('Mid') ? 'M' : 'S'}</span> : null}
    </span>
  )
}
