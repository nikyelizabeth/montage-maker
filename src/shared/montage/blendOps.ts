import type { BlendMode } from './model'

/** Canvas composite operations matching the export's blends ('lighter' adds light weighted by alpha). Kept here (no DOM) so tests can compare it with the export's `FF_BLEND`. */
export const COMPOSITE = { normal: 'source-over', screen: 'screen', multiply: 'multiply', add: 'lighter', overlay: 'overlay' } as const satisfies Record<BlendMode, string>
