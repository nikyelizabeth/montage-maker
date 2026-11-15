/**
 * Browser Captures box: Library items saved from Browser downloads.
 * Own box like History / Downloads (no Downloads|Captures|Bookmarks tab strip).
 * Explanations live behind the header "?" (help-text rule).
 */

import { useEffect, useState } from 'react'
import { Button, IconButton, Popover } from '../ui'
import { runCommand } from '../store/commands'
import {
  browserCaptureAssets,
  captureMeta,
  captureTitle,
  useBrowserCaptures
} from '../store/browserCaptures'
import { flushPendingSendToProject, sendCaptureAssetsToProject } from '../store/browserSendToProject'
import type { AssetView } from '../../../shared/library'
import { ContextMenu } from './ContextMenu'
import type { MenuItem } from './Menu'
import { Icon } from './icons'

/** Harness-only: `window.dispatchEvent(new CustomEvent('mm-seed-browser-captures', { detail: AssetView[] | null }))`. */
const SEED_EVENT = 'mm-seed-browser-captures'

/** Copy shown only in the header "?" popover (never as always-visible paragraphs). */
export const BROWSER_CAPTURES_HELP =
  'Items saved to the Library from this Browser (Media download or Download to Library). The same list is under Captures (Browser) in the Library.'

export const BROWSER_CAPTURES_PRIVATE_HELP =
  'Private Browsing keeps no history after you close this window. Captures you save to the Library stay.'

export const BROWSER_CAPTURES_EMPTY =
  'No captures yet. Download media to the Library from Media on this page, or right-click a link or media item.'

function CaptureRow({ asset }: { asset: AssetView }): React.JSX.Element {
  const title = captureTitle(asset)
  const meta = captureMeta(asset)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  // Title column takes the width (meta under it); Media icon = in-app Library, not the external-link glyph.
  // A raw native row target would need a control-allowlist bump (scripts/, Must-not-touch).
  return (
    <li
      className="browser-bm browser-cap-row"
      data-testid="browser-capture-row"
      data-asset={asset.id}
      onContextMenu={(e) => {
        e.preventDefault()
        setMenu({
          x: e.clientX,
          y: e.clientY,
          items: [
            { label: 'Send to project', title: 'Add this Library item to the open project (one undo step)', onSelect: () => sendCaptureAssetsToProject([asset]) },
            { label: 'Show in Library', onSelect: () => void runCommand('workspace.library') }
          ]
        })
      }}
    >
      <div className="browser-cap-main">
        <span className="browser-row-title" title={title}>
          {title}
        </span>
        {meta ? <span className="browser-row-meta muted small">{meta}</span> : null}
      </div>
      <span className="browser-row-actions">
        <IconButton
          label="Send to project: add this Library item to the open project (one undo step)"
          data-testid="browser-capture-send"
          onClick={() => sendCaptureAssetsToProject([asset])}
        >
          <Icon name="importFolder" />
        </IconButton>
        <IconButton
          label="Show in Library"
          data-testid="browser-capture-library"
          onClick={() => void runCommand('workspace.library')}
        >
          <Icon name="media" />
        </IconButton>
      </span>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
    </li>
  )
}

/** Side box listing Library items captured from the Browser. */
export function BrowserCaptures({ isPrivate }: { isPrivate: boolean }): React.JSX.Element {
  const live = useBrowserCaptures()
  const [seed, setSeed] = useState<AssetView[] | null>(null)
  useEffect(() => {
    const on = (e: Event): void => {
      const detail = (e as CustomEvent<AssetView[] | null>).detail
      setSeed(Array.isArray(detail) ? detail : null)
    }
    window.addEventListener(SEED_EVENT, on)
    return () => window.removeEventListener(SEED_EVENT, on)
  }, [])
  const assets = seed != null ? browserCaptureAssets(seed) : live
  // REACH-10: page-media Send to project arms a pending add; flush when Library delivery lands.
  useEffect(() => {
    flushPendingSendToProject(assets)
  }, [assets])
  return (
    <aside className="browser-side" aria-label="Captures" data-testid="browser-captures">
      <div className="browser-card-head browser-side-head">
        <h3>Captures</h3>
        {assets.length > 0 ? (
          <span data-testid="browser-captures-count" className="muted small">
            {assets.length}
          </span>
        ) : null}
        <span className="browser-cap-help">
          <Popover label="About Browser captures" testId="browser-captures-help" trigger={<span aria-hidden="true">?</span>}>
            <p className="muted small" data-testid="browser-captures-help-body">
              {BROWSER_CAPTURES_HELP}
            </p>
            {isPrivate ? (
              <p className="muted small" data-testid="browser-captures-private-note">
                {BROWSER_CAPTURES_PRIVATE_HELP}
              </p>
            ) : null}
          </Popover>
        </span>
        <span className="spacer" />
        <Button
          kind="secondary"
          className="browser-head-btn"
          title="Open the Library Captures (Browser) place"
          onClick={() => void runCommand('workspace.library')}
        >
          Open Library…
        </Button>
      </div>
      {assets.length === 0 ? (
        <p className="muted small" data-testid="browser-captures-empty">
          {BROWSER_CAPTURES_EMPTY}
        </p>
      ) : (
        <ul className="browser-list" data-testid="browser-captures-list">
          {assets.map((a) => (
            <CaptureRow key={a.id} asset={a} />
          ))}
        </ul>
      )}
    </aside>
  )
}
