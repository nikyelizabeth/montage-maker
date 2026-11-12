/**
 * Studio framework contracts (ADR-001, G1 approved D1(b)). Pure: no React, no Electron, no I/O.
 * Live today: the registration envelope + validation (`createRegistry`) and the panel registry built on it
 * (`shared/panelRegistry.ts`), plus the read/write adapter over today's `UiPrefs` layout shape (D4(a)). Everything else is a
 * reviewed type that B2 (Music Video slice) and later stages wire up.
 */
export * from './registration'
export * from './layout'
export * from './studio'
export * from './time'
export * from './media'
