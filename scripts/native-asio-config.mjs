// DAW-ASIO1 (docs/spec/2026-11-09-asio-integration.md): CMake arguments for the internal opt-in ASIO build.
// ASIO is ON only when env MM_ENABLE_ASIO is exactly "1" AND MM_ASIO_SDK_DIR names the Steinberg SDK `common` folder
// (asio.h + iasiodrv.h). Anything else gives an explicit MM_ENABLE_ASIO=OFF so a cached ON never leaks into a default
// or release build. Never publish an ASIO-enabled build until planning/legal/ASIO-EXECUTED exists.
import { existsSync } from 'node:fs'
import path from 'node:path'

/**
 * @param {Record<string, string | undefined>} env
 * @param {string} platform
 * @param {(p: string) => boolean} [exists]
 * @returns {{ enabled: boolean, args: string[], error?: string }}
 */
export function asioCmakeArgs(env, platform, exists = existsSync) {
  const off = { enabled: false, args: ['-DMM_ENABLE_ASIO=OFF', '-DMM_ASIO_SDK_DIR='] }
  if (env.MM_ENABLE_ASIO !== '1') return off
  if (platform !== 'win32') return { ...off, error: 'MM_ENABLE_ASIO=1: ASIO is Windows only.' }
  const dir = (env.MM_ASIO_SDK_DIR ?? '').trim()
  if (!dir) return { ...off, error: 'MM_ENABLE_ASIO=1 needs MM_ASIO_SDK_DIR (the ASIO SDK "common" folder, outside version control).' }
  const sdk = path.resolve(dir)
  if (!exists(path.join(sdk, 'asio.h')) || !exists(path.join(sdk, 'iasiodrv.h'))) {
    return { ...off, error: `MM_ASIO_SDK_DIR has no asio.h / iasiodrv.h: ${sdk}` }
  }
  // CMake paths use forward slashes.
  return { enabled: true, args: ['-DMM_ENABLE_ASIO=ON', `-DMM_ASIO_SDK_DIR=${sdk.split(path.sep).join('/')}`] }
}
