/**
 * Stored shape + validator of the property expressions (`exprBindings` on the music section, additive).
 * Light imports only: `music/model.ts` runs `exprBindingsProblem` for the `setExprBindings` command. Pure, no IO.
 * Target = "<layerId>.<prop>" where prop is a modulatable picture setting.
 */
export const EXPR_CAPS = { bindings: 64, source: 1000 } as const
const PROPS = ['opacity', 'scale', 'positionX', 'positionY', 'rotation', 'brightness', 'contrast', 'saturation', 'blur']
const TARGET = /^([A-Za-z0-9_-]{1,64})\.([A-Za-z]+)$/

export function splitTarget(target: string): { layer: string; prop: string } | null {
  const m = TARGET.exec(target)
  return m && PROPS.includes(m[2]) ? { layer: m[1], prop: m[2] } : null
}

export function exprBindingsProblem(raw: unknown): string | null {
  if (!Array.isArray(raw)) return 'expressions must be a list'
  if (raw.length > EXPR_CAPS.bindings) return `at most ${EXPR_CAPS.bindings} expressions`
  const seen = new Set<string>()
  for (const [i, b] of (raw as unknown[]).entries()) {
    const where = `expression ${i + 1}`
    if (typeof b !== 'object' || b === null) return `${where}: not an object`
    const o = b as Record<string, unknown>
    if (typeof o.id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(o.id)) return `${where}: the id is invalid`
    if (typeof o.target !== 'string' || !splitTarget(o.target)) return `${where}: the target is invalid`
    if (typeof o.source !== 'string' || o.source.length > EXPR_CAPS.source) return `${where}: the text is too long`
    if (typeof o.enabled !== 'boolean') return `${where}: enabled must be true or false`
    if (seen.has(o.id)) return `${where}: duplicate id`
    seen.add(o.id)
    // Source text is NOT parse-checked here: a half-typed expression is stored and simply falls back to the base value.
  }
  return null
}
