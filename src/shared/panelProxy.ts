import { proxyKey, type MediaKind, type ProxyRequest } from './types'

/**
 * The preview copy a panel clip plays. GIFs and animated WebPs get the transparent stand-in (VP9 with alpha), because
 * the export lays them on the cell's background (`withSeeThrough`); the flattened H.264 copy would show white/black
 * where they are transparent. A GIF/WebP without transparency looks the same either way. Other media keep their own.
 */
export function panelProxyRequest(m: { path: string; kind: MediaKind }): ProxyRequest {
  // 'alphaMotion', not 'alpha': an animated .webp must not be taken for a still picture because of its extension.
  return m.kind === 'gif' ? { path: m.path, kind: 'alphaMotion' } : { path: m.path, kind: m.kind }
}

/** Key the preview files a panel clip's copy under (`alphaMotion|path` for GIFs/WebPs, the path for everything else). */
export const panelProxyKey = (m: { path: string; kind: MediaKind }): string => proxyKey(panelProxyRequest(m))
