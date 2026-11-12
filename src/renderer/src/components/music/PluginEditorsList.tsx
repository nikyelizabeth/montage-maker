import type { MusicSection } from '../../../../shared/music/model'
import { EDITOR_LIST_TIPS, closeEditor, dockEditor, editorNames, editorsAvailable, showEditor, useEditors } from '../../store/plugins'
import { Badge, Button, ListRow, Section } from '../../ui'
import './pluginEditors.css'

/**
 * DAW-E5a: "Plugin editors" in the music dock (design section 15). A plugin's editor is its own native window, so "docked"
 * means parked: the window is hidden and listed here (plugin, track, Show, Close). Detached editors are listed too, with
 * Dock. Nothing here unloads a plugin or changes audio. Shown only while at least one editor is open or parked.
 */
export function PluginEditorsList({ section }: { section: MusicSection }): React.JSX.Element | null {
  const { list, notice } = useEditors()
  if (!editorsAvailable() || list.length === 0) return null
  return (
    <div className="mu-editors" data-testid="plugin-editors">
      <Section title="Plugin editors">
        <ul className="mu-editors-list" aria-label="Plugin editors">
          {list.map((e) => {
            const n = editorNames(section, e)
            return (
              <li key={e.key} data-testid="plugin-editor-row" data-state={e.state} data-chain={e.chain} data-slot-id={e.slotId}>
                <ListRow title={`${n.plugin} on ${n.track}`}>
                  <span className="mu-editors-name">{n.plugin}</span>
                  <span className="mu-editors-track">{n.track}</span>
                  {e.state === 'parked' ? <Badge>Docked</Badge> : null}
                  {e.state === 'parked'
                    ? <Button data-testid="plugin-editor-show" aria-label={`Show ${n.plugin} editor on ${n.track}`} title={EDITOR_LIST_TIPS.show} onClick={() => void showEditor(e.chain, e.slotId)}>Show</Button>
                    : <Button data-testid="plugin-editor-dock" aria-label={`Dock ${n.plugin} editor on ${n.track}`} title={EDITOR_LIST_TIPS.dock} onClick={() => void dockEditor(e.key)}>Dock</Button>}
                  <Button data-testid="plugin-editor-close" aria-label={`Close ${n.plugin} editor on ${n.track}`} title={EDITOR_LIST_TIPS.close} onClick={() => void closeEditor(e.key)}>Close</Button>
                </ListRow>
                {notice?.key === e.key ? <p className="mu-plugslot-note" role="status">{notice.message}</p> : null}
              </li>
            )
          })}
        </ul>
      </Section>
    </div>
  )
}
