// English source catalogue (PQ-3). Every key used by t()/translate() is defined here first.
// Keys are added in the same commit as the code that uses them. Progressive extraction: each release's PLAN
// lists the touched areas whose strings move here (docs/adr/2026-11-09-i18n-layer.md).

export const EN_CATALOGUE: Readonly<Record<string, string>> = Object.freeze({
  'common.itemCount': '{count, plural, =0 {No items} one {# item} other {# items}}',
})
