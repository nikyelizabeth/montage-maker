import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runDrill } from '../../scripts/drill/drill'

// Run explicitly: node --import ./test/ts-hooks.mjs --test test/drill/drill.test.ts   (the full set is `npm run drill:crash`)
test('crash drill: every scenario survives kills and simulated power loss at seeded points', { timeout: 120_000 }, async () => {
  const s = await runDrill({ seeds: [1, 2, 3] })
  assert.deepEqual(
    s.failures.map((f) => `${f.scenario} ${f.mode} seed=${f.seed} crashAt=${f.crashAt}: ${f.problems.join('; ')}`),
    []
  )
  assert.ok(s.crashes >= 30, `expected injected crashes, got ${s.crashes}`)
})
