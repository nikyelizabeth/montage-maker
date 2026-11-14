import type { MusicInsert } from '../../../../../shared/audioInserts'
import type { MusicSource } from '../../../../../shared/music/sources'

/**
 * The chain edit after "Import impulse response…": `ins` plays `source` (source parameter = own file, `ir` naming the project
 * source; every other field, unknown ones included, kept).
 */
export function withUserIr(ins: MusicInsert, source: MusicSource): MusicInsert {
  const params = ins.params.slice()
  while (params.length < 8) params.push(0)
  params[7] = 1
  const was = typeof ins['ir'] === 'object' && ins['ir'] !== null && !Array.isArray(ins['ir']) ? (ins['ir'] as object) : {}
  return { ...ins, params, ir: { ...was, source: source.id } }
}
