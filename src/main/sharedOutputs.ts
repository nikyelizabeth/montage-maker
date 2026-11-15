import type { EncodeArgs } from './encoderArgs'

/**
 * One render, many deliverables (RENDER-ARCHITECTURE.md §4, 3514nb): the finished picture of a filter graph
 * (ending in `[v]`) is split once and each version gets its own per-output filter, encoder and file, all in
 * one FFmpeg. With one output this is exactly the separate export of that version (no split filter).
 * Pure (no render.ts imports) so the FFmpeg-level parity test can load it.
 */
export interface SharedOutput {
  out: string
  /** Per-output filter chain after the compose ('' for none), e.g. `variantFilter` from shared/estimate. */
  filter: string
  enc: EncodeArgs
}

export interface SharedOutputOptions {
  fps: number
  /** Seconds that go into each file. */
  duration: string
  /** Input index of the mixed sound (copied into every file), or null for none. */
  audioInput: number | null
  /** Audio codec options for the mixed sound; default `-c:a copy` (an encoded mix). A sealed lossy mix is encoded here. */
  audioCodec?: string[]
  /** Container options before each output file (`containerArgs`). */
  container: string[]
}

/** `graph` with `extra` (a filter chain, may be '') added before its final `[v]`. */
const chain = (graph: string, extra: string): string => (extra ? graph.replace(/\[v\]$/, `,${extra}[v]`) : graph)

/**
 * Filter graph and output arguments (everything after the inputs) for `outs` made from one compose.
 * Every output must use the same input options (`enc.pre`): hardware encoders run alone.
 */
export function sharedOutputArgs(graph: string, outs: readonly SharedOutput[], o: SharedOutputOptions): { pre: string[]; graph: string; outputs: string[] } {
  if (!outs.length) throw new Error('No outputs to make.')
  if (!/\[v\]$/.test(graph)) throw new Error('The picture graph must end in [v].')
  const pre = outs[0].enc.pre
  if (outs.some((x) => x.enc.pre.join('\u0000') !== pre.join('\u0000'))) throw new Error('These versions need different encoder set-ups and are made one after another.')
  const tail = (x: SharedOutput, label: string): string[] => [
    '-map', label,
    ...(o.audioInput !== null ? ['-map', `${o.audioInput}:a`, ...(o.audioCodec ?? ['-c:a', 'copy'])] : ['-an']),
    '-r', String(o.fps), ...x.enc.codec,
    '-t', o.duration,
    ...o.container,
    x.out
  ]
  if (outs.length === 1) {
    const x = outs[0]
    return { pre, graph: chain(chain(graph, x.filter), x.enc.filterSuffix.replace(/^,/, '')), outputs: tail(x, '[v]') }
  }
  const labels = outs.map((_, i) => `[s${i}]`)
  const branches = outs.map((x, i) => {
    const f = [x.filter, x.enc.filterSuffix.replace(/^,/, '')].filter(Boolean).join(',')
    return `${labels[i]}${f || 'null'}[o${i}]`
  })
  return {
    pre,
    graph: `${graph.replace(/\[v\]$/, '[vs]')};[vs]split=${outs.length}${labels.join('')};${branches.join(';')}`,
    outputs: outs.flatMap((x, i) => tail(x, `[o${i}]`))
  }
}
