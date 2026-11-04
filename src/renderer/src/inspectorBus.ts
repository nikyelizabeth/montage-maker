/**
 * The Inspector shows one category at a time, so a section outside the shown category is not in the page. Code that
 * jumps to a section (Edit in Properties, tours, Quick Mode steps) asks the Inspector to show it first.
 */
export const INSPECTOR_SHOW = 'mm:inspector-show'

export interface InspectorShowDetail {
  id: string
  /** Set by the Inspector that has this section. */
  handled: boolean
}

/** True when an Inspector took the request (it switches category and opens the section on the next frames). */
export function requestInspectorSection(id: string): boolean {
  const detail: InspectorShowDetail = { id, handled: false }
  window.dispatchEvent(new CustomEvent<InspectorShowDetail>(INSPECTOR_SHOW, { detail }))
  return detail.handled
}

const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

/** Makes sure the section is in the page (if any Inspector has it) and waits for it to render. */
export async function ensureSectionShown(id: string): Promise<void> {
  if (document.querySelector(`[data-section="${id}"]`)) return
  if (requestInspectorSection(id)) {
    await nextFrame()
    await nextFrame()
  }
}
