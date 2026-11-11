// FIX-UX-home-card-menu-password-final cp1: the Add password dialog's hint sits under the Password field (shared
// field-hint pattern), never as a native title tooltip that draws over "The same password again".
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('ProtectProjectDialog: password hint is an aria-described ui-hint, no title tooltips on the password inputs', () => {
  const src = readFileSync('src/renderer/src/components/ProjectProtection.tsx', 'utf8')
  const start = src.indexOf('export function ProtectProjectDialog')
  const end = src.indexOf('export function ProjectPasswordDialog')
  assert.ok(start > 0 && end > start)
  const dlg = src.slice(start, end)
  assert.match(dlg, /aria-describedby=\{pwHintId\}/)
  assert.match(dlg, /<span id=\{pwHintId\} className="ui-hint"/)
  for (const input of dlg.match(/<input[\s\S]*?\/>/g) ?? []) {
    if (/type="password"/.test(input)) assert.doesNotMatch(input, /\btitle=/, input)
  }
})
