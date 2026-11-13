import { mfAudioArgs, mfVideoArgs, routeLicensedEncoder, type LicensedCodec, type LicensedRoute } from '../shared/osEncoders'
import { runFfmpeg } from './ffmpeg'

/**
 * Which OS encoders (Windows Media Foundation) really work on this computer. Each is proven by a tiny test encode,
 * once per process; a listed-but-broken encoder (e.g. HEVC without Microsoft's extension) counts as missing.
 */
let cache: Promise<Set<string>> | null = null

const TESTS: Array<{ name: string; args: string[] }> = [
  { name: 'h264_mf', args: ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=10', '-t', '0.5', ...mfVideoArgs('h264', 'standard')] },
  { name: 'hevc_mf', args: ['-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=10', '-t', '0.5', ...mfVideoArgs('hevc', 'standard')] },
  { name: 'aac_mf', args: ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.5', ...mfAudioArgs('standard')] }
]

export function osEncoderAvailability(): Promise<Set<string>> {
  if (process.platform !== 'win32') return Promise.resolve(new Set())
  cache ??= (async () => {
    const ok = new Set<string>()
    for (const t of TESTS) {
      try {
        await runFfmpeg(['-y', ...t.args, '-f', 'null', '-'])
        ok.add(t.name)
      } catch {
        /* not usable here */
      }
    }
    return ok
  })()
  return cache
}

/** Route one licensed codec with the real availability on this computer (default, non-Advanced route). */
export async function routeOsEncoder(codec: LicensedCodec): Promise<LicensedRoute> {
  const os = process.platform === 'win32' ? 'win' : process.platform === 'darwin' ? 'mac' : 'linux'
  return routeLicensedEncoder({ codec, os, available: await osEncoderAvailability() })
}

export function resetOsEncoderProbe(): void {
  cache = null
}
