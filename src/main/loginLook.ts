/**
 * The look of the picker's chooser and hand-over pages: the renderer's OWN built stylesheet (out/renderer/assets/index-*.css,
 * the same file the lock screen uses), with the login fonts (Inter, Space Grotesk) inlined as `data:` URLs because those pages
 * are scriptless `data:` documents under a strict CSP (font-src data:). One CSS source for both processes, no copied styles
 * (FIX-seamless-handoff-review). Read once per picker process; '' when the build output is missing (the pages then fall back to
 * the system font and default colours, still usable).
 */
import fs from 'node:fs'
import path from 'node:path'

/** Font files the login screens use: Inter and Space Grotesk, latin + latin-ext, the weights in use (400/600/700). */
export const LOGIN_FONT_FILE = /^(inter|space-grotesk)-latin(-ext)?-(400|600|700)-normal-[\w-]+\.woff2$/

const cache = new Map<string, string>()

/** Rewrites the stylesheet: login fonts become data: URLs, any other url() is dropped (the page could not load it anyway). */
export function inlineLoginCss(css: string, readFont: (name: string) => Buffer | null): string {
  const out = css.replace(/url\((['"]?)(?:\.\/)?([\w.-]+\.(?:woff2|woff|ttf|png|jpe?g|svg|gif|webp))\1\)/g, (_m, _q, name: string) => {
    if (!LOGIN_FONT_FILE.test(name)) return 'url()'
    const b = readFont(name)
    return b ? `url(data:font/woff2;base64,${b.toString('base64')})` : 'url()'
  })
  // Inside a <style> element: never let the text close it.
  return out.replace(/</g, '\\3c ')
}

export function loginLookCss(assetsDir: string): string {
  const hit = cache.get(assetsDir)
  if (hit !== undefined) return hit
  let css = ''
  try {
    // The stylesheet the renderer's index.html links (never a stale one left in the folder).
    let linked: string | null = null
    try {
      linked = /assets\/(index-[\w-]+\.css)/.exec(fs.readFileSync(path.join(assetsDir, '..', 'index.html'), 'utf8'))?.[1] ?? null
    } catch {
      linked = null
    }
    const name = linked ?? fs.readdirSync(assetsDir).find((f) => /^index-[\w-]+\.css$/.test(f))
    if (name) {
      css = inlineLoginCss(fs.readFileSync(path.join(assetsDir, name), 'utf8'), (font) => {
        try {
          return fs.readFileSync(path.join(assetsDir, font))
        } catch {
          return null
        }
      })
    }
  } catch {
    css = ''
  }
  cache.set(assetsDir, css)
  return css
}
