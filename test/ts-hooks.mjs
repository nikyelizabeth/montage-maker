// Lets `node --test` run the shared TypeScript sources directly: resolves extensionless
// relative imports to .ts (or .tsx) and loads .ts files as ES modules (types are stripped by Node).
// .tsx files (renderer ui components) are compiled with the TypeScript transpiler, loaded lazily.
import { registerHooks, createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
let tsc
registerHooks({
  resolve(specifier, context, next) {
    // opt-in: tests that import main-process modules get a tiny `electron` stub (userData from MM_STUB_USERDATA)
    if (specifier === 'electron' && process.env.MM_STUB_USERDATA) return { url: new URL('./electron-stub.mjs', import.meta.url).href, shortCircuit: true }
    if (specifier.endsWith('?nodeWorker') && process.env.MM_STUB_USERDATA) return { url: new URL('./node-worker-stub.mjs', import.meta.url).href, shortCircuit: true }
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\.[cm]?[jt]sx?$/.test(specifier) && context.parentURL) {
      for (const ext of ['.ts', '.tsx']) {
        const url = new URL(`${specifier}${ext}`, context.parentURL)
        if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true }
      }
      const idx = new URL(`${specifier}/index.ts`, context.parentURL)
      if (existsSync(fileURLToPath(idx))) return { url: idx.href, shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    // component stylesheets (Vite imports them) have no meaning under node: an empty module
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    if (url.endsWith('.tsx')) {
      // TypeScript 7 has no JS transpile API; the oxc transformer that ships with rolldown/vite does.
      tsc ??= require('rolldown/utils')
      const file = fileURLToPath(url)
      const out = tsc.transformSync(file, readFileSync(file, 'utf8'), { lang: 'tsx', jsx: { runtime: 'automatic' } })
      if (out.errors?.length) throw new Error(`${file}: ${out.errors[0].message}`)
      return { format: 'module', source: out.code, shortCircuit: true }
    }
    if (url.endsWith('.ts')) return next(url, { ...context, format: 'module-typescript' })
    return next(url, context)
  }
})
