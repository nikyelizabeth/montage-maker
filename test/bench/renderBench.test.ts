/**
 * Placeholder (ARCH-3). A headless render benchmark cannot run in this test runner: src/main/render.ts imports
 * src/main/images.ts, whose constructor uses a TypeScript parameter property, which the runner's strip-only
 * TypeScript mode rejects. The render baseline is therefore measured in the app instead:
 *   node planning/app/checks/arch3-bench.mjs   (after npm run build)  -> docs/benchmarks/render-baseline.md
 * Delete this file once a headless render path exists or the loader is changed.
 */
import { test } from 'node:test'

test.skip('render benchmark: run in-app, see planning/app/checks/arch3-bench.mjs', () => {})
