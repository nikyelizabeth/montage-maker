/**
 * `npm run bench:stretch` (DAW-E9b): full objective comparison of the stretch backends on the synthetic corpus.
 * Prints the per-condition table and the per-backend summary (copied into docs/spec/time-stretch-comparison.md) and saves the
 * comparison WAVs under %TEMP%/mm-stretch-bench (never committed).
 */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MIRAGE_BACKEND, STRETCH_QUALITIES } from '../../src/shared/music/stretchDsp'
import { CONDITIONS, SIGNALS, formatTable, measure, summarize, type BenchEntry, type BenchRow } from './stretchCorpus'
import { loadSignalsmithBackends } from './signalsmithStretch'

const SECONDS = 2
const wavDir = join(tmpdir(), 'mm-stretch-bench')
const entries: BenchEntry[] = STRETCH_QUALITIES.map((q) => ({ name: `mirage-${q}`, backend: MIRAGE_BACKEND, quality: q }))
const ss = await loadSignalsmithBackends()
if (ss) for (const b of ss) entries.push({ name: b.id, backend: b, quality: 'normal' })
else console.log('signalsmith-stretch is not installed: measuring the own backend only.')

const rows: BenchRow[] = []
for (const kind of SIGNALS) for (const c of CONDITIONS) for (const e of entries) rows.push(measure(e, kind, c, SECONDS, wavDir))
console.log(`Node ${process.version}, ${SECONDS} s mono input at 48 kHz, single thread. WAVs: ${wavDir}\n`)
console.log(formatTable(rows))
console.log('\n' + summarize(rows))
