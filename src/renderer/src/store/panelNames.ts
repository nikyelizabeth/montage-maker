import { setPanelName } from '../../../shared/montage/panelName'
import * as store from './project'

/** Names a panel (empty clears the name): one undo step; works from the editor and the pop-out windows. */
export function renamePanel(index: number, name: string): void {
  store.edit('Rename panel', (d) => setPanelName(d, index, name))
}
