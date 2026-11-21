import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyDocumentOp } from '../src/shared/documents/ops'
import { DOCUMENT_KINDS } from '../src/shared/documents/model'
import {
  documentsFeatureUsed,
  emptyProjectDocuments,
  loadProjectDocuments,
  validateProjectDocuments
} from '../src/shared/documents/projectDocuments'
import {
  classifyScriptLine,
  parseScriptElements,
  scriptSceneList,
  suggestNextKind
} from '../src/shared/documents/scriptDocument'
import { cleanMathBody } from '../src/shared/documents/mathDocument'
import { renderMathHtml } from '../src/shared/documents/mathRender'
import { safeViewerFor } from '../src/shared/documents/viewers'
import { treeFromBlock } from '../src/shared/documents/workspace'
import { splitScript } from '../src/shared/montage/text'

const legacy = { id: 'proj', name: 'Demo', profileId: 'p1' }

test('script / mind-map / math kinds are registered', () => {
  assert.ok(DOCUMENT_KINDS.includes('script-document'))
  assert.ok(DOCUMENT_KINDS.includes('mind-map'))
  assert.ok(DOCUMENT_KINDS.includes('math-document'))
})

test('classifyScriptLine covers DC-1 element kinds', () => {
  assert.equal(classifyScriptLine('INT. KITCHEN - DAY'), 'scene-heading')
  assert.equal(classifyScriptLine('She opens the door.', 'scene-heading'), 'action')
  assert.equal(classifyScriptLine('ALEX'), 'character')
  assert.equal(classifyScriptLine('(whispering)', 'character'), 'parenthetical')
  assert.equal(classifyScriptLine('We have to go.', 'character'), 'dialogue')
  assert.equal(classifyScriptLine('CUT TO:'), 'transition')
  assert.equal(classifyScriptLine(''), 'empty')
  assert.equal(suggestNextKind('character'), 'dialogue')
  assert.equal(suggestNextKind('dialogue'), 'action')
})

test('script scene list and parse; splitScript reuse stays available', () => {
  const text = 'INT. LAB - NIGHT\n\nALEX\nHello.\n\nEXT. STREET - DAY\n'
  assert.deepEqual(scriptSceneList(text), ['INT. LAB - NIGHT', 'EXT. STREET - DAY'])
  const kinds = parseScriptElements(text).map((e) => e.kind)
  assert.ok(kinds.includes('scene-heading'))
  assert.ok(kinds.includes('character'))
  assert.ok(kinds.includes('dialogue'))
  // Video ScriptDialog helper remains usable for optional previews — not a second store.
  assert.deepEqual(splitScript('One.\nTwo.', 'lines'), ['One.', 'Two.'])
})

test('create / edit script document with undo', () => {
  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.create',
    id: 's1',
    name: 'Scene 1',
    format: 'script',
    profileId: 'p1',
    initialText: 'INT. ROOM - DAY\n'
  })
  assert.ok(!('refused' in created))
  block = created.block
  assert.equal(block.set.documents[0].kind, 'script-document')
  assert.equal(block.bodies.s1.format, 'script')
  assert.equal(documentsFeatureUsed(block), true)

  const edited = applyDocumentOp(block, {
    type: 'documents.setText',
    id: 's1',
    text: 'INT. ROOM - DAY\n\nJORDAN\nReady.'
  })
  assert.ok(!('refused' in edited))
  assert.equal(scriptSceneList(edited.block.bodies.s1.text).length, 1)

  const undone = applyDocumentOp(edited.block, edited.undo!)
  assert.ok(!('refused' in undone))
  assert.equal(undone.block.bodies.s1.text, 'INT. ROOM - DAY\n')
})

test('mind-map create / add card / link / delete with undo restores board', () => {
  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.createMindMap',
    id: 'm1',
    name: 'Ideas',
    profileId: 'p1',
    protected: true
  })
  assert.ok(!('refused' in created))
  block = created.block
  assert.equal(block.set.documents[0].kind, 'mind-map')
  assert.equal(block.set.documents[0].protected, true)
  assert.ok(block.boards?.m1)

  const a = applyDocumentOp(block, {
    type: 'documents.mindMap.addCard',
    id: 'm1',
    card: { id: 'n1', kind: 'note', title: 'Root', x: 10, y: 20, w: 120, h: 48 }
  })
  assert.ok(!('refused' in a))
  block = a.block
  const b = applyDocumentOp(block, {
    type: 'documents.mindMap.addCard',
    id: 'm1',
    card: { id: 'n2', kind: 'note', title: 'Child', x: 200, y: 20, w: 120, h: 48 }
  })
  assert.ok(!('refused' in b))
  block = b.block
  const link = applyDocumentOp(block, {
    type: 'documents.mindMap.addLink',
    id: 'm1',
    link: { id: 'e1', from: 'n1', to: 'n2', label: 'leads to' }
  })
  assert.ok(!('refused' in link))
  block = link.block
  assert.equal(block.boards!.m1.cards.length, 2)
  assert.equal(block.boards!.m1.links.length, 1)
  assert.deepEqual(validateProjectDocuments(block), [])

  const del = applyDocumentOp(block, { type: 'documents.delete', id: 'm1' })
  assert.ok(!('refused' in del))
  assert.equal(del.block.set.documents.length, 0)
  const restored = applyDocumentOp(del.block, del.undo!)
  assert.ok(!('refused' in restored))
  assert.equal(restored.block.boards!.m1.cards.length, 2)
})

test('math document body + KaTeX render', () => {
  const body = cleanMathBody({ latex: 'E = mc^2', displayMode: true })
  assert.equal(body.latex, 'E = mc^2')
  const rendered = renderMathHtml(body)
  assert.equal(rendered.ok, true)
  assert.ok(rendered.html.includes('katex') || rendered.html.includes('m'))
  assert.ok(!rendered.html.toLowerCase().includes('<script'))

  let block = emptyProjectDocuments(legacy)
  const created = applyDocumentOp(block, {
    type: 'documents.createMath',
    id: 'eq1',
    name: 'Energy',
    profileId: 'p1',
    latex: 'a^2 + b^2 = c^2'
  })
  assert.ok(!('refused' in created))
  block = created.block
  assert.equal(block.set.documents[0].kind, 'math-document')
  const set = applyDocumentOp(block, { type: 'documents.setMath', id: 'eq1', latex: '\\frac{1}{2}' })
  assert.ok(!('refused' in set))
  assert.equal(set.block.mathBodies!.eq1.latex, '\\frac{1}{2}')
  const html = renderMathHtml(set.block.mathBodies!.eq1)
  assert.equal(html.ok, true)
  assert.ok(html.html.length > 0)
})

test('math render never emits links or images for href / includegraphics (trust:false)', () => {
  for (const latex of ['\\href{https://example.com}{x}', '\\includegraphics{https://example.com/a.png}', '\\url{https://example.com}']) {
    const r = renderMathHtml({ latex, displayMode: false } as never)
    assert.ok(!/<a[\s>]/i.test(r.html), `no anchor: ${latex}`)
    assert.ok(!/<img[\s>]/i.test(r.html), `no image: ${latex}`)
    assert.ok(!/href=/i.test(r.html), `no href: ${latex}`)
  }
})

test('viewers and tree include script, mind-map, math', () => {
  assert.equal(safeViewerFor({ kind: 'script-document', format: 'script', readOnlyProject: false }).mode, 'edit-text')
  assert.equal(safeViewerFor({ kind: 'mind-map', readOnlyProject: false }).mode, 'edit-mind-map')
  assert.equal(safeViewerFor({ kind: 'math-document', readOnlyProject: true }).mode, 'view-math')

  let block = emptyProjectDocuments(legacy)
  block = (applyDocumentOp(block, {
    type: 'documents.create',
    id: 's',
    name: 'S',
    format: 'script',
    profileId: 'p1'
  }) as { block: typeof block }).block
  block = (applyDocumentOp(block, {
    type: 'documents.createMindMap',
    id: 'm',
    name: 'M',
    profileId: 'p1'
  }) as { block: typeof block }).block
  block = (applyDocumentOp(block, {
    type: 'documents.createMath',
    id: 'e',
    name: 'E',
    profileId: 'p1'
  }) as { block: typeof block }).block
  const tree = treeFromBlock(block)
  assert.equal(tree.length, 3)
  assert.deepEqual(tree.map((n) => n.kind).sort(), ['math-document', 'mind-map', 'script-document'])
})

test('load round-trip keeps boards and math bodies', () => {
  let block = emptyProjectDocuments(legacy)
  block = (applyDocumentOp(block, {
    type: 'documents.createMindMap',
    id: 'm',
    name: 'Map',
    profileId: 'p1'
  }) as { block: typeof block }).block
  block = (applyDocumentOp(block, {
    type: 'documents.mindMap.addCard',
    id: 'm',
    card: { id: 'c1', kind: 'note', title: 'A', x: 0, y: 0, w: 80, h: 40 }
  }) as { block: typeof block }).block
  block = (applyDocumentOp(block, {
    type: 'documents.createMath',
    id: 'e',
    name: 'Eq',
    profileId: 'p1',
    latex: 'x=1'
  }) as { block: typeof block }).block
  const loaded = loadProjectDocuments(JSON.parse(JSON.stringify(block)), legacy)
  assert.equal(loaded.issues.length, 0)
  assert.equal(loaded.block.boards?.m.cards.length, 1)
  assert.equal(loaded.block.mathBodies?.e.latex, 'x=1')
})
