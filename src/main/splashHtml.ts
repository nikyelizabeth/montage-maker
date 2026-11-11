/**
 * Start-up splash page: static, script-free, no network, no user data.
 * Visual target: planning/mockups/splash/splash-animation-preview.html (owner-approved final).
 * Colours are the Mirage brand tokens (always brand, never accent-tinted).
 */
import { CHANNEL } from './channel'

/** Preferred BrowserWindow size (createSplashWindow may still be smaller until a follow-up). */
export const SPLASH_SIZE = { width: 440, height: 270 } as const

/** Every real launch shows the splash for at least this long (the one place this number lives). */
export const SPLASH_MIN_MS = 2000

/** Milliseconds still to wait so the splash has been up for SPLASH_MIN_MS (0 when already long enough). */
export function splashRemainingMs(shownAt: number, now: number, minMs: number = SPLASH_MIN_MS): number {
  return Math.max(0, minMs - Math.max(0, now - shownAt))
}

export type SplashHtmlOptions = {
  /** App version string (no "v" prefix). Omitted → status line has no version. */
  version?: string
  /** e.g. "Development build". Default from CHANNEL when omitted. */
  channelLabel?: string
  /** Fixed phase copy only — never project/profile names. Default "Starting…". */
  status?: string
  /** When true, omit SMIL sweep and force the static final frame (Windows animations off). */
  reducedMotion?: boolean
}

const PEAKS = 'M5 36 L19 6 L32 27 L45 6 L59 36'
const BANDS: readonly { y: number; h: number; o: number; delay: number; haze: number }[] = [
  { y: 45.0, h: 4.8, o: 0.5, delay: 750, haze: 1300 },
  { y: 52.0, h: 4.2, o: 0.41, delay: 930, haze: 1600 },
  { y: 58.2, h: 3.5, o: 0.32, delay: 1110, haze: 1800 },
  { y: 63.8, h: 2.8, o: 0.24, delay: 1290, haze: 2000 },
  { y: 68.6, h: 2.1, o: 0.16, delay: 1470, haze: 2200 },
  { y: 72.7, h: 1.5, o: 0.1, delay: 1650, haze: 2450 }
]

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Strip control chars and cap length so status/version never carry paths or user data. */
function safeText(s: string, max = 64): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max)
}

function channelDefault(): string {
  return CHANNEL === 'dev' ? 'Development build' : ''
}

function statusLine(opts: SplashHtmlOptions): string {
  const status = safeText(opts.status ?? 'Starting…', 48) || 'Starting…'
  const version = opts.version ? safeText(opts.version, 24) : ''
  const channel = safeText(opts.channelLabel ?? channelDefault(), 32)
  const bits = [status]
  if (version) bits.push(version)
  if (channel) bits.push(channel)
  return bits.join(' · ')
}

/**
 * Build the splash HTML document.
 * `background` is validated and used as the solid under-paint (window chrome match); the visible
 * fill is always the brand radial violet glow.
 */
export function splashHtml(brand: string, background: string, opts: SplashHtmlOptions = {}): string {
  const safeBrand = esc(safeText(brand, 48) || 'Montage Mirage')
  const bg = /^#[0-9a-fA-F]{3,8}$/.test(background) ? background : '#0B0C10'
  const line = esc(statusLine(opts))
  const rm = opts.reducedMotion === true
  const sweep = rm
    ? ''
    : `<animateTransform class="sweep" attributeName="gradientTransform" type="translate" values="0 0;64 0" dur="2.6s" begin="1.6s" repeatCount="indefinite"/>`
  const clips = BANDS.map(
    (b, i) =>
      `<clipPath id="c${i + 1}"><rect class="fr f${i + 1}" x="0" y="${b.y}" width="64" height="${b.h}" style="--h:${b.h}px"/></clipPath>`
  ).join('')
  const bands = BANDS.map(
    (b, i) =>
      `<g class="band b${i + 1}" style="--o:${b.o}" clip-path="url(#c${i + 1})"><use href="#mp" transform="matrix(1 0 0 -1.1 0 84.6)"/></g>`
  ).join('')
  const bandDelays = BANDS.map(
    (b, i) => `.b${i + 1}{animation-delay:${b.delay}ms,${b.haze}ms}`
  ).join('')

  const motionCss = rm
    ? `.draw{stroke-dashoffset:0}.band{opacity:var(--o)}.word,.bar,.st,.water{opacity:1;animation:none;transform:none;-webkit-mask-position:0 0;mask-position:0 0}.bar i{animation:none;left:36%}.word em{animation:none;background-position:0 0}`
    : `.draw{stroke-dasharray:140;stroke-dashoffset:140;animation:draw 900ms cubic-bezier(.6,0,.2,1) forwards}
.band{opacity:0;animation:bandin 140ms ease-out forwards,haze 3.4s ease-in-out infinite}
${bandDelays}
.word{opacity:0;animation:rise 600ms 900ms ease-out forwards}
.word em{animation:shimmer 2.6s 1.6s linear infinite}
.bar{opacity:0;animation:fade 400ms 1300ms forwards}
.bar i{animation:forward 1.6s 1.3s ease-in-out infinite}
.st{opacity:0;animation:fade 400ms 1300ms forwards}
.water{animation:water 1800ms 650ms cubic-bezier(.4,0,.2,1) forwards}
@media (prefers-reduced-motion:reduce){
*{animation:none!important}
.draw{stroke-dashoffset:0}
.band{opacity:var(--o)}
.word,.bar,.st,.water{opacity:1;transform:none;-webkit-mask-position:0 0;mask-position:0 0}
.bar i{left:36%}
.word em{background-position:0 0}
}`

  return `<!doctype html><html lang="en"${rm ? ' class="rm"' : ''}><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${safeBrand}</title><style>
html,body{margin:0;height:100%;background:${bg};color:#E8E9EE;font-family:"Segoe UI",system-ui,sans-serif;overflow:hidden;user-select:none;-webkit-user-select:none}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background-image:radial-gradient(420px 280px at 50% 30%,#1A1222 0%,#0E0F14 60%,#0B0C10 100%)}
.word{order:0;display:flex;flex-direction:column;align-items:center;font:600 22px/1.1 "Segoe UI",system-ui,sans-serif;letter-spacing:6px;padding-left:6px}
.word em{font-style:normal;background:linear-gradient(90deg,#FF4F9A,#9B7BFF,#FF4F9A);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}
.lw{position:relative;width:100px;height:125px;margin-top:12px;margin-bottom:4px}
.lw .logo{position:relative;z-index:2;margin:0;width:100px;height:125px}
.m path{fill:none;stroke:url(#mg);stroke-width:7.5;stroke-linejoin:miter;stroke-miterlimit:12}
.water{position:absolute;z-index:0;left:50%;width:440px;margin-left:-220px;top:64px;height:200px;background:linear-gradient(180deg,rgba(30,20,44,0) 0%,rgba(38,24,56,.45) 35%,rgba(52,34,74,.7) 100%);-webkit-mask-image:linear-gradient(180deg,#000 0 33%,transparent 66%);mask-image:linear-gradient(180deg,#000 0 33%,transparent 66%);-webkit-mask-size:100% 300%;mask-size:100% 300%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:0 100%;mask-position:0 100%;overflow:hidden}
.bar{position:absolute;z-index:3;left:50%;width:300px;margin-left:-150px;top:64px;height:3px;border-radius:2px;background:transparent;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)}
.bar i{position:absolute;top:0;bottom:0;width:72px;border-radius:2px;background:linear-gradient(90deg,#FF4F9A,#9B7BFF);left:-72px}
.st{color:#E8E9EE;font-size:11px;letter-spacing:.02em}
.fr{height:var(--h)}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes bandin{to{opacity:var(--o)}}
@keyframes haze{0%,100%{transform:translateX(0)}30%{transform:translateX(.8px)}65%{transform:translateX(-.7px)}}
@keyframes rise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes fade{to{opacity:1}}
@keyframes forward{0%{left:-72px}100%{left:100%}}
@keyframes shimmer{0%{background-position:0% 0}100%{background-position:200% 0}}
@keyframes water{to{-webkit-mask-position:0 0;mask-position:0 0}}
${motionCss}
</style></head><body role="status" aria-label="${safeBrand} is starting"><div class="word"><span>MONTAGE</span><em>MIRAGE</em></div><div class="lw"><div class="water" aria-hidden="true"></div><div class="bar" aria-hidden="true"><i></i></div><svg class="logo m" viewBox="0 0 64 80" role="img" aria-label="Montage Mirage"><defs><linearGradient id="mg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#FF4F9A"/><stop offset=".5" stop-color="#9B7BFF"/><stop offset="1" stop-color="#FF4F9A"/>${sweep}</linearGradient><path id="mp" d="${PEAKS}" fill="none" stroke="url(#mg)" stroke-width="7.5" stroke-linejoin="miter" stroke-miterlimit="12"/>${clips}</defs><path class="draw" d="${PEAKS}"/><g aria-hidden="true">${bands}</g></svg></div><span class="st">${line}</span></body></html>`
}
