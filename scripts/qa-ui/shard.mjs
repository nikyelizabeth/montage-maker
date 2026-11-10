// CI-style single-shard selection for qa:ui (Replan B2).
//   npm run qa:ui -- --shard=1/4   …   --shard=4/4
// Each shard owns one size/scale group. Shard 1 also owns static stages + common
// driver/not-present/taskbar rows. The four planned check counts sum to PR_CHECK_TOTAL
// (730). Parallel `--shards=N` and the serial release gate (`--shards=1`) are unchanged.

/** Full pr-matrix check count (static + harness), matching a merged serial/pr run. */
export const PR_CHECK_TOTAL = 730

/** Non-silent surfaces driven per theme (must match qa-ui-harness SURFACES without silent:true). */
export const PR_SURFACES = 13

/** Themes in the default pr matrix. */
export const PR_THEMES = 3

/** Common harness rows emitted once (NOT_PRESENT 5 + drivers 4 + taskbar/layout 3). */
export const PR_COMMON = 12

/** Static stages in run.mjs (design lint, control ratchet, reachability, click-count). */
export const PR_STATIC = 4

/**
 * Parse `--shard=K/N` (1-based K). Throws on malformed input.
 * @param {string} spec e.g. "1/4"
 * @returns {{ index: number, count: number }}
 */
export function parseShard(spec) {
  const m = /^(\d+)\/(\d+)$/.exec(String(spec ?? '').trim())
  if (!m) throw new Error(`--shard must be K/N (got ${JSON.stringify(spec)})`)
  const index = Number(m[1])
  const count = Number(m[2])
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 1 || index > count) {
    throw new Error(`--shard K/N needs 1 ≤ K ≤ N (got ${JSON.stringify(spec)})`)
  }
  return { index, count }
}

/**
 * Matrix rows produced by one size@scale combo for the pr matrix.
 * scalePct 100 includes axe; 150 does not. Gallery adds one visual per theme.
 */
export function prComboCheckCount(scalePct) {
  const perSurface = scalePct === 100 ? 5 : 4 // visual (+ axe@100) + 2 layout + keyboard
  return PR_THEMES * (PR_SURFACES * perSurface + 1)
}

/**
 * Planned check count for shard K of N on the pr matrix.
 * Combos are the same partition as splitCombos('pr','',N). Shard 1 includes
 * static + common; later shards are matrix-only for their groups.
 *
 * @param {number} index 1-based
 * @param {number} count
 * @param {string[][]} groups from splitCombos
 */
export function plannedShardCheckCount(index, count, groups) {
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 1 || index > count) {
    throw new Error(`shard index out of range: ${index}/${count}`)
  }
  if (!Array.isArray(groups) || groups.length === 0) throw new Error('groups required')
  // When N > combo count, splitCombos caps group length; map K onto existing groups round-robin by index.
  const group = groups[Math.min(index, groups.length) - 1] ?? []
  let n = 0
  for (const combo of group) {
    const scale = Number(combo.split('@')[1])
    if (!Number.isFinite(scale)) throw new Error(`bad combo ${combo}`)
    n += prComboCheckCount(scale)
  }
  if (index === 1) n += PR_STATIC + PR_COMMON
  return n
}

/**
 * Sum of plannedShardCheckCount over 1..count. For the default pr 4-way split this is PR_CHECK_TOTAL.
 */
export function plannedAllShardsCheckCount(groups) {
  const count = groups.length
  let sum = 0
  for (let i = 1; i <= count; i++) sum += plannedShardCheckCount(i, count, groups)
  return sum
}
