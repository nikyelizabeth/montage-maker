// What is on screen now (modals, locked panel, editor).
return {
  modals: [...document.querySelectorAll('.modal, [role="dialog"], [role="alertdialog"]')].map((m) => m.textContent.slice(0, 200)),
  locked: !!document.querySelector('.project-locked'),
  editor: !!document.querySelector('textarea.text-inplace'),
  texts: (window.__mmPreview?.project?.arrangement.texts ?? []).map((t) => t.blocks[0].text),
  title: document.title
}
