import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runFfmpeg } from '../src/main/ffmpeg'

// A graph longer than the Windows command-line budget (24 000 chars) goes through the graph-file fallback.
test('runFfmpeg runs a >24000-char filter graph via the graph file option', async () => {
  const graph = `color=c=black:s=64x64:d=1:r=10,${Array.from({ length: 5500 }, () => 'null').join(',')}[v]`
  assert.ok(graph.length > 24_000, `graph is ${graph.length} chars`)
  await runFfmpeg(['-y', '-hide_banner', '-filter_complex', graph, '-map', '[v]', '-frames:v', '2', '-f', 'null', '-'])
})
