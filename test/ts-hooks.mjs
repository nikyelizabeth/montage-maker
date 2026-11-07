// Lets `node --test` run the shared TypeScript sources directly: resolves extensionless
// relative imports to .ts and loads .ts files as ES modules (types are stripped by Node).
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

registerHooks({
  resolve(specifier, context, next) {
    // opt-in: tests that import main-process modules get a tiny `electron` stub (userData from MM_STUB_USERDATA)
    if (specifier === 'electron' && process.env.MM_STUB_USERDATA) return { url: new URL('./electron-stub.mjs', import.meta.url).href, shortCircuit: true }
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\.[cm]?[jt]s$/.test(specifier) && context.parentURL) {
      const url = new URL(`${specifier}.ts`, context.parentURL)
      if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('.ts')) return next(url, { ...context, format: 'module-typescript' })
    return next(url, context)
  }
})
