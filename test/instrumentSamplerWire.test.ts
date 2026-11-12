// DAW-D10 cp4d: the optional per-track `sampler` on instrumentPrepare (protocol validator; native parseWireSampler mirrors it).
import assert from 'node:assert/strict'
import test from 'node:test'
import { validateRequest } from '../src/shared/audioProtocol'

const prepare = (sampler: unknown, extra: Record<string, unknown> = {}) =>
  validateRequest({ type: 'instrumentPrepare', id: 1, tracks: [{ id: 'smp', track: 3, sampler, ...extra }] })
const zone = (o: Record<string, unknown> = {}) => ({ clip: 5, ...o })

test('sampler: minimal and full zones are accepted', () => {
  assert.ok(prepare({ zones: [zone()] }).ok)
  assert.ok(prepare({ voices: 16, zones: [zone({ lowNote: 0, highNote: 59, lowVel: 1, highVel: 64, rrIndex: 2, rootNote: 48, tuneCents: -12.5, startOffset: 100, gain: 1.5, attack: 0.01, decay: 0.2, sustain: 0.5, release: 1 })] }).ok)
})

test('sampler: refuses bad shape, unknown fields, ranges and handles', () => {
  const bad = (s: unknown) => assert.equal(prepare(s).ok, false, JSON.stringify(s))
  bad(null); bad([]); bad({}); bad({ zones: [] }); bad({ zones: 'x' }); bad({ zones: [zone()], extra: 1 })
  bad({ voices: 0, zones: [zone()] }); bad({ voices: 33, zones: [zone()] }); bad({ voices: 1.5, zones: [zone()] })
  bad({ zones: [{}] }); bad({ zones: [zone({ clip: 0 })] }); bad({ zones: [zone({ clip: 2 ** 32 })] }); bad({ zones: [zone({ clip: 1.5 })] })
  bad({ zones: [zone({ path: 'C:/x.wav' })] }); bad({ zones: [zone({ lowNote: 128 })] }); bad({ zones: [zone({ lowVel: 0 })] })
  bad({ zones: [zone({ lowNote: 70, highNote: 60 })] }); bad({ zones: [zone({ lowVel: 100, highVel: 50 })] })
  bad({ zones: [zone({ tuneCents: 4801 })] }); bad({ zones: [zone({ gain: NaN })] }); bad({ zones: [zone({ sustain: 2 })] })
  bad({ zones: [zone({ rootNote: 60.5 })] }); bad({ zones: [zone({ attack: '1' })] })
  bad({ zones: Array.from({ length: 1025 }, () => zone()) })
})

test('sampler: 64 and 1024 zones ok; a track is a synth or a sampler, never both', () => {
  assert.ok(prepare({ zones: Array.from({ length: 64 }, () => zone()) }).ok)
  assert.ok(prepare({ zones: Array.from({ length: 1024 }, () => zone()) }).ok)
  const voice = { attack: 0, decay: 0, sustain: 1, release: 0, filter: false, cutoff: 1000, q: 0.5, lfoHz: 0, lfoDepth: 0, gain: 0.1 }
  assert.equal(prepare({ zones: [zone()] }, { voice }).ok, false)
})
