/** Pure helpers extracted from App.tsx (ARCH-complexity-renderer-src-App-tsx). */
import type { FirstUseTip } from '../../../shared/firstUseTips'
import type { HelpScreen } from '../../../shared/screenHelp'
import type { StripSave } from '../../../shared/statusStrip'
import { playerStatusLine } from '../../../shared/playerFloat'
import { MODE_LABEL, type WorkspaceMode } from '../../../shared/workspaceMode'

/** First-use tip scope from help screen id. */
export function appFirstUseWhere(helpScreen: HelpScreen): FirstUseTip['where'] {
  if (helpScreen === 'music-arrange' || helpScreen === 'music-mix' || helpScreen === 'music-edit') return 'music'
  if (helpScreen === 'home' || helpScreen === 'player') return 'any'
  return helpScreen as FirstUseTip['where']
}

/** Status-strip save chip. */
export function appStripSaveStatus(
  saving: boolean,
  dirty: boolean,
  filePath: string | null,
  mediaLen: number,
  audioLen: number
): StripSave {
  if (saving) return 'saving'
  if (dirty || (!filePath && (mediaLen > 0 || audioLen > 0))) return 'unsaved'
  return 'saved'
}

/** Status-strip studio/page line. */
export function appStudioStripLine(opts: {
  view: string
  studio: WorkspaceMode
  projectName: string
  mediaTools: boolean
  playerTitle: string | null
  queueLen: number
}): string {
  if (opts.view === 'player') return playerStatusLine(opts.playerTitle, opts.queueLen)
  if (opts.view === 'image') return `Image Studio · ${opts.projectName}`
  if (opts.view === 'documents') return `Documents · ${opts.projectName}`
  if ((opts.view === 'convert' || opts.view === 'split') && opts.mediaTools) return `Media tools · ${opts.projectName}`
  return `${MODE_LABEL[opts.studio]} · ${opts.projectName}`
}
