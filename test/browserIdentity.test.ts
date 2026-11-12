import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  acceptLanguageFrom,
  applyBrowserSessionIdentity,
  browserPageIdentityScript,
  buildBrowserChromeIdentity,
  chromeClientHintBrands,
  chromeMajorOf,
  formatSecChUa,
  reduceChromeVersion,
  uaLeaksEmbeddedApp
} from '../src/main/browserIdentity'

const browserSrc = readFileSync(path.join('src', 'main', 'browser.ts'), 'utf8').replace(/\r\n/g, '\n')

test('browser.ts applies session identity and paints page identity from process.versions.chrome', () => {
  assert.match(browserSrc, /applyBrowserSessionIdentity/)
  assert.match(browserSrc, /browserPageIdentityScript/)
  assert.match(browserSrc, /process\.versions\.chrome/)
  assert.match(browserSrc, /app\.getPreferredSystemLanguages\(\)/)
  assert.match(browserSrc, /wc\.on\('dom-ready', paintIdentity\)/)
  assert.doesNotMatch(browserSrc, /ses\.setUserAgent\(ses\.getUserAgent\(\)\.replace/)
})

test('reduceChromeVersion keeps major and zeros the rest', () => {
  assert.equal(reduceChromeVersion('156.0.8078.80'), '156.0.0.0')
  assert.equal(reduceChromeVersion('120.0.0.0'), '120.0.0.0')
  assert.equal(chromeMajorOf('156.0.8078.80'), '156')
})

test('buildBrowserChromeIdentity uses process.versions.chrome major and never embeds Electron', () => {
  const id = buildBrowserChromeIdentity({
    chromeVersion: '156.0.8078.80',
    platform: 'win32',
    languages: ['en-US', 'en']
  })
  assert.equal(id.chromeMajor, '156')
  assert.equal(id.chromeFull, '156.0.8078.80')
  assert.match(id.userAgent, /Chrome\/156\.0\.0\.0/)
  assert.match(id.userAgent, /Windows NT 10\.0; Win64; x64/)
  assert.equal(uaLeaksEmbeddedApp(id.userAgent), false)
  assert.doesNotMatch(id.userAgent, /Electron/i)
  assert.doesNotMatch(id.userAgent, /Montage/i)
  assert.equal(id.acceptLanguage, 'en-US,en;q=0.9')
  assert.equal(id.secChUaMobile, '?0')
  assert.equal(id.secChUaPlatform, '"Windows"')
  assert.deepEqual(id.brands, chromeClientHintBrands('156'))
  assert.equal(id.secChUa, formatSecChUa(id.brands))
  assert.match(id.secChUa, /Chromium";v="156"/)
  assert.match(id.secChUa, /Not=A\?Brand";v="24"/)
})

test('buildBrowserChromeIdentity never hard-codes an older Chrome major than the input', () => {
  const a = buildBrowserChromeIdentity({ chromeVersion: '156.0.8078.80', platform: 'win32', languages: ['en-US'] })
  const b = buildBrowserChromeIdentity({ chromeVersion: '200.1.2.3', platform: 'win32', languages: ['en-US'] })
  assert.equal(a.chromeMajor, '156')
  assert.equal(b.chromeMajor, '200')
  assert.match(b.userAgent, /Chrome\/200\.0\.0\.0/)
})

test('acceptLanguageFrom builds a q-weighted list and falls back to en-US', () => {
  assert.equal(acceptLanguageFrom([]), 'en-US')
  assert.equal(acceptLanguageFrom(['fr-FR']), 'fr-FR')
  assert.equal(acceptLanguageFrom(['fr-FR', 'fr', 'en']), 'fr-FR,fr;q=0.9,en;q=0.8')
})

test('macOS and Linux UA templates follow the platform', () => {
  const mac = buildBrowserChromeIdentity({ chromeVersion: '156.0.1.2', platform: 'darwin', languages: ['en'] })
  const linux = buildBrowserChromeIdentity({ chromeVersion: '156.0.1.2', platform: 'linux', languages: ['en'] })
  assert.match(mac.userAgent, /Macintosh; Intel Mac OS X/)
  assert.equal(mac.secChUaPlatform, '"macOS"')
  assert.match(linux.userAgent, /X11; Linux x86_64/)
  assert.equal(linux.secChUaPlatform, '"Linux"')
})

test('browserPageIdentityScript clears webdriver and pins brands without Electron', () => {
  const id = buildBrowserChromeIdentity({ chromeVersion: '156.0.8078.80', platform: 'win32', languages: ['en-US'] })
  const src = browserPageIdentityScript(id)
  assert.match(src, /webdriver/)
  assert.match(src, /Chromium/)
  assert.match(src, /Not=A\?Brand/)
  assert.doesNotMatch(src, /Electron/i)
  assert.match(src, /Chrome\/156\.0\.0\.0/)
})

test('applyBrowserSessionIdentity sets UA, Accept-Language and Sec-CH-UA headers', () => {
  const id = buildBrowserChromeIdentity({ chromeVersion: '156.0.8078.80', platform: 'win32', languages: ['en-US', 'en'] })
  const setUA: { ua?: string; lang?: string } = {}
  let listener: ((details: { requestHeaders: Record<string, string | string[]> }, callback: (response: { requestHeaders: Record<string, string | string[]> }) => void) => void) | undefined
  const ses = {
    setUserAgent: (ua: string, acceptLanguages?: string) => {
      setUA.ua = ua
      setUA.lang = acceptLanguages
    },
    webRequest: {
      onBeforeSendHeaders: (_filter: { urls: string[] }, fn: NonNullable<typeof listener>) => {
        listener = fn
      }
    }
  }
  applyBrowserSessionIdentity(ses, id)
  assert.equal(setUA.ua, id.userAgent)
  assert.equal(setUA.lang, id.acceptLanguage)
  assert.ok(listener)
  let out: Record<string, string | string[]> = {}
  listener!(
    {
      requestHeaders: {
        'User-Agent': 'Mozilla/5.0 Electron/45.2.3',
        'sec-ch-ua': '"Electron";v="45"',
        'Accept-Language': 'xx'
      }
    },
    (response: { requestHeaders: Record<string, string | string[]> }) => {
      out = response.requestHeaders
    }
  )
  assert.equal(out['User-Agent'], id.userAgent)
  assert.equal(out['Accept-Language'], id.acceptLanguage)
  assert.equal(out['sec-ch-ua'], id.secChUa)
  assert.equal(out['sec-ch-ua-mobile'], '?0')
  assert.equal(out['sec-ch-ua-platform'], '"Windows"')
  assert.equal(String(out['sec-ch-ua']).includes('Electron'), false)
})
