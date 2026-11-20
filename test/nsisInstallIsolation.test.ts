import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Static guard for FIX-NSIS-temp-install-isolation: a silent /D= install must never reach
// uninstallOldVersion against a different registered install.
const nsh = readFileSync('build/installer.nsh', 'utf8')
const tmpl = readFileSync('node_modules/app-builder-lib/templates/nsis/installer.nsi', 'utf8')

test('installer.nsh defines customInit that refuses a silent install to a different folder', () => {
  assert.match(nsh, /!macro customInit/)
  assert.match(nsh, /\$\{Silent\}/)
  assert.match(nsh, /ReadRegStr \$R8 SHELL_CONTEXT "\$\{INSTALL_REGISTRY_KEY\}" InstallLocation/)
  assert.match(nsh, /\$R8 != "\$INSTDIR"/)
  assert.match(nsh, /SetErrorLevel 3\s+Quit/)
})

test('customInit runs in .onInit, before the install section calls uninstallOldVersion', () => {
  assert.match(tmpl, /!insertmacro initMultiUser[\s\S]*!insertmacro customInit/)
})

test('package.json keeps one identity and does not delete app data', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { build: { appId: string; nsis: Record<string, unknown> } }
  assert.equal(pkg.build.appId, 'com.montagemaker.app')
  assert.equal(pkg.build.nsis.deleteAppDataOnUninstall, false)
})
