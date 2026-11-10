import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { MAKE_CHOICES, SETUP_STEPS } from '../src/shared/setup'

const files = ['SetupWizard.tsx', 'SetupWizardStepContent.tsx', 'SetupWizardSteps.tsx'] as const
const src = files
  .map((f) => readFileSync(new URL(`../src/renderer/src/components/${f}`, import.meta.url), 'utf8'))
  .join('\n')

test('onboarding has the board’s six steps in order', () => {
  assert.deepEqual(
    SETUP_STEPS.map((s) => s.id),
    ['welcome', 'make', 'look', 'profile', 'quick', 'land']
  )
  assert.deepEqual(
    MAKE_CHOICES.map((c) => c.id),
    ['video', 'music', 'combined']
  )
})

test('every option of the old seven steps is still in the wizard source, in a step that exists', () => {
  const labels = [
    'Finished exports',
    'Conversions',
    'Split / Trim pieces',
    'Projects (where Save and Open start)',
    'Favourite source folders',
    'Temporary work files',
    'Offer a password for each new project',
    'Lock protected folders when idle for',
    'How much of the computer jobs may use',
    'Preparing Library items in the background',
    'Video format',
    'Resolution',
    'Frame rate',
    'Quality',
    "If an export's file already exists",
    'When Montage Mirage starts, the window opens',
    'Interface scale',
    'Motion',
    'Tooltips',
    'Open the Tutorial when setup is done',
    'The Library'
  ]
  for (const l of labels) assert.ok(src.includes(l), `missing option: ${l}`)
  // the welcome step is the hero (step === 0); the rest are bodies keyed by id
  assert.ok(src.includes('onb-hero'), 'step body missing: welcome')
  for (const id of ['make', 'look', 'profile', 'quick', 'land']) assert.ok(src.includes(`case '${id}':`), `step body missing: ${id}`)
  for (const old of ['folders', 'protection', 'performance', 'outputs', 'interface', 'summary']) assert.ok(!src.includes(`id === '${old}'`), `old step still used: ${old}`)
})
