/**
 * Mockup-only brand derivation (mirrors SPEC.md §4; not product code).
 * Uses HSL as a portable stand-in for OKLCH in static HTML boards.
 */
(function (global) {
  const BRAND_A = '#ff4f9a'
  const BRAND_B = '#9b7bff'

  function hexToRgb(hex) {
    const h = hex.replace('#', '')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  function rgbToHex(r, g, b) {
    const t = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
    return `#${t(r)}${t(g)}${t(b)}`
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    let h = 0, s = 0
    const l = (max + min) / 2
    const d = max - min
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
        case g: h = ((b - r) / d + 2) / 6; break
        default: h = ((r - g) / d + 4) / 6
      }
    }
    return [h * 360, s, l]
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360
    if (!s) return [l * 255, l * 255, l * 255]
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    return [hue2rgb(p, q, h + 1 / 3) * 255, hue2rgb(p, q, h) * 255, hue2rgb(p, q, h - 1 / 3) * 255]
  }
  function relY(hex) {
    const [r, g, b] = hexToRgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  function contrast(a, b) {
    const L1 = relY(a), L2 = relY(b)
    const hi = Math.max(L1, L2), lo = Math.min(L1, L2)
    return (hi + 0.05) / (lo + 0.05)
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b)
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t)
  }

  const A0 = rgbToHsl(...hexToRgb(BRAND_A))
  const B0 = rgbToHsl(...hexToRgb(BRAND_B))
  let dH = B0[0] - A0[0]
  if (dH > 180) dH -= 360
  if (dH < -180) dH += 360

  function deriveBrandGradient(accentHex, opts) {
    const highContrast = !!(opts && opts.highContrast)
    const surface = (opts && opts.surface) || '#12141c'
    let S = (accentHex || BRAND_A).toLowerCase()
    if (!/^#[0-9a-f]{6}$/.test(S)) S = BRAND_A

    let y = relY(S)
    const hsl = rgbToHsl(...hexToRgb(S))
    if (hsl[1] < 0.12) {
      return { a: BRAND_A, b: BRAND_B, mode: 'default', reason: 'low-chroma → brand colours' }
    }
    if (y < 0.08) S = mix(S, '#ffffff', 0.35)
    if (y > 0.85) S = mix(S, '#000000', 0.35)

    const As = rgbToHsl(...hexToRgb(S))
    let a = rgbToHex(...hslToRgb(As[0], A0[1], A0[2]))
    let b = rgbToHex(...hslToRgb(As[0] + dH, B0[1], B0[2]))

    if (highContrast) {
      const solid = contrast(S, surface) >= 4.5 ? S : BRAND_A
      return { a: solid, b: solid, mode: 'solid', reason: 'high-contrast → solid' }
    }

    // Nudge lightness if wordmark-ish contrast vs surface is weak.
    for (let i = 0; i < 12 && contrast(a, surface) < 4.5; i++) {
      const h = rgbToHsl(...hexToRgb(a))
      const toward = relY(surface) > 0.5 ? 0 : 1
      a = rgbToHex(...hslToRgb(h[0], h[1], h[2] + (toward ? 0.04 : -0.04)))
    }
    for (let i = 0; i < 12 && contrast(b, surface) < 3; i++) {
      const h = rgbToHsl(...hexToRgb(b))
      const toward = relY(surface) > 0.5 ? 0 : 1
      b = rgbToHex(...hslToRgb(h[0], h[1], h[2] + (toward ? 0.04 : -0.04)))
    }

    return { a, b, mode: 'gradient', reason: 'hue-shifted from accent' }
  }

  function markSvg(size) {
    const id = 'g' + Math.random().toString(36).slice(2, 8)
    return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60">
          <stop offset="0" stop-color="var(--brand-a)"/>
          <stop offset="1" stop-color="var(--brand-b)"/>
        </linearGradient>
      </defs>
      <path d="M5 36 L19 6 L32 27 L45 6 L59 36" fill="none" stroke-linejoin="miter" stroke-miterlimit="12" stroke="url(#${id})" stroke-width="7.5"/>
    </svg>`
  }

  function lockupHtml(size) {
    return `<span class="brand-lockup">${markSvg(size)}
      <span class="brand-wordmark" role="img" aria-label="Montage Mirage">
        <span class="brand-wordmark-montage">MONTAGE</span>
        <span class="brand-wordmark-mirage">MIRAGE</span>
      </span></span>`
  }

  function applyBrand(el, derived) {
    el.style.setProperty('--brand-a', derived.a)
    el.style.setProperty('--brand-b', derived.b)
  }

  global.AccentBrandMock = {
    BRAND_A, BRAND_B, deriveBrandGradient, lockupHtml, applyBrand, contrast, relY
  }
})(typeof window !== 'undefined' ? window : globalThis)
