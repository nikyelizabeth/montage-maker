/**
 * One Home recent/pinned project card: still preview, hover play (music / music video),
 * ⋯ / context menu (password, rename, lock, Remove from Home).
 */
import { useEffect, useRef, useState } from 'react'
import { RECENT_KIND_LABEL, recentKind, recentMetaLine, type RecentMeta } from '../../../shared/recentMeta'
import { HOME_HOVER_DELAY_MS, homeHoverAllowed, type HomePreviewKind } from '../../../shared/projectPreview'
import { REMOVE_FROM_HOME_CONFIRM } from '../../../shared/homeProjects'
import { projectBaseName, projectNameOf, projectNameProblem } from '../../../shared/projectName'
import type { WorkspaceMode } from '../../../shared/workspaceMode'
import { homeHoverController, type HoverTarget } from '../hover/hoverPreview'
import { getMonitor, monitorGain } from '../preview/monitor'
import { mediaUrl } from '../util'
import { Button, IconButton, Tooltip } from '../ui'
import { Icon } from './icons'
import { Menu } from './Menu'
import { ContextMenu } from './ContextMenu'
import { ConfirmDialog } from './JobsCleanup'
import { packHomeCardBadges, type HomeCardBadge } from './homeCardBadges'
import { homeCardMenuItems, homeCardProtectState, type HomeCardProtectState } from './homeCardMenu'

const KIND_COLOR: Record<WorkspaceMode, string> = { music: 'var(--accent-2)', combined: 'var(--brand-text-violet)', video: 'var(--hub-video-chip)' }
const baseName = (f: string): string => f.split(/[\\/]/).pop() ?? f
/** Display / rename title: project files without extension; other paths keep a simple stem. */
const stem = (f: string): string => (/\.(montage\.)?json$/i.test(baseName(f)) ? projectNameOf(f) : baseName(f).replace(/\.[^.]+$/, ''))

/**
 * Cover of a recent project: the picture when known; locked stays plain black; unlocked without a cover
 * gets a neutral placeholder with the project-type icon (never a blank black box).
 */
export function RecentThumb({
  cover,
  loading,
  kind = 'video',
  locked = false
}: {
  cover?: string
  loading: boolean
  kind?: WorkspaceMode
  locked?: boolean
}): React.JSX.Element {
  if (locked) return <span className="hub-recent-thumb hub-recent-blank" aria-hidden />
  if (cover) return <img className="hub-recent-thumb" src={cover} alt="" />
  if (loading) return <span className="hub-recent-thumb hub-recent-blank hub-recent-loading" aria-hidden />
  return (
    <span className="hub-recent-thumb hub-recent-blank hub-recent-placeholder" aria-hidden data-hub="preview-placeholder">
      <Icon name={kind} size={28} />
    </span>
  )
}

export interface HubRecentCardProps {
  file: string
  recentMeta?: RecentMeta
  cover?: string
  playUrl?: string | null
  locked?: boolean
  /** Absolute path of the project open in this window (Continue), if any. */
  openFile?: string | null
  /** True when the open project has its own password and is unlocked here. */
  openProtected?: boolean
  /** True when the open project is locked in this window. */
  openLocked?: boolean
  coversLoading: boolean
  homeHoverPref: 'on' | 'off' | undefined
  quiet: boolean
  onOpen: (file: string) => void
  onReveal: (file: string) => void
  onRemoveFromHome: (file: string) => void
  onRename: (file: string, name: string) => Promise<{ error: string; suggestion?: string } | null>
  onAddPassword: (file: string) => void
  onChangePassword: (file: string) => void
  onRemovePassword: (file: string) => void
  onLockNow: (file: string) => void
  favourite: boolean
  onToggleFavourite: () => void
  /** Real health from a Today/next-step snapshot; omitted when the project was never inspected. */
  health?: { label: string; tone: 'ok' | 'warn' | 'info' }
  /** Folder name shown under a title that several recent projects share. */
  folderHint?: string
}

export function HubRecentCard({
  file,
  recentMeta,
  cover,
  playUrl,
  locked = false,
  openFile = null,
  openProtected = false,
  openLocked = false,
  coversLoading,
  homeHoverPref,
  quiet,
  onOpen,
  onReveal,
  onRemoveFromHome,
  onRename,
  onAddPassword,
  onChangePassword,
  onRemovePassword,
  onLockNow,
  favourite,
  onToggleFavourite,
  health,
  folderHint
}: HubRecentCardProps): React.JSX.Element {
  const kind = recentKind(recentMeta, file) as HomePreviewKind
  const protect: HomeCardProtectState = homeCardProtectState({ locked, file, openFile, openProtected, openLocked })
  const [recording, setRecording] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [renameText, setRenameText] = useState(stem(file))
  const [renameProblem, setRenameProblem] = useState<string | null>(null)
  const [renameBusy, setRenameBusy] = useState(false)
  const renameRef = useRef<HTMLInputElement>(null)
  const [playing, setPlaying] = useState(false)
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null)
  const targetRef = useRef<HoverTarget | null>(null)
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const allowHover =
    homeHoverAllowed({
      pref: homeHoverPref,
      locked,
      kind,
      recording,
      quiet,
      reducedMotion: reduced
    }) &&
    !!playUrl &&
    !locked

  useEffect(() => {
    const onRec = (e: Event): void => setRecording(!!(e as CustomEvent).detail)
    window.addEventListener('mm-recording-state', onRec)
    return () => window.removeEventListener('mm-recording-state', onRec)
  }, [])

  useEffect(() => {
    const c = homeHoverController(HOME_HOVER_DELAY_MS)
    const target: HoverTarget = {
      start() {
        const el = mediaRef.current
        if (!el || !playUrl) return
        el.volume = Math.min(1, monitorGain(getMonitor()) * 0.4)
        void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
      },
      stop() {
        const el = mediaRef.current
        if (el) {
          el.pause()
          try {
            el.currentTime = 0
          } catch {
            /* ignore */
          }
        }
        setPlaying(false)
      }
    }
    targetRef.current = target
    return () => {
      c.stop(target)
      targetRef.current = null
    }
  }, [playUrl])

  useEffect(() => {
    if (!renaming) return
    renameRef.current?.focus()
    renameRef.current?.select()
  }, [renaming])

  const onEnter = (): void => {
    if (!allowHover || !targetRef.current) return
    homeHoverController(HOME_HOVER_DELAY_MS).enter(targetRef.current)
  }
  const onLeave = (): void => {
    if (targetRef.current) homeHoverController(HOME_HOVER_DELAY_MS).stop(targetRef.current)
  }

  const startRename = (): void => {
    if (protect === 'locked') return
    setRenameText(stem(file))
    setRenameProblem(null)
    setRenaming(true)
  }

  const cancelRename = (): void => {
    setRenaming(false)
    setRenameProblem(null)
    setRenameBusy(false)
  }

  const commitRename = async (): Promise<void> => {
    if (renameBusy) return
    const next = projectBaseName(renameText)
    if (next === stem(file)) {
      cancelRename()
      return
    }
    const local = projectNameProblem(next)
    if (local) {
      setRenameProblem(local)
      setRenameText(next)
      renameRef.current?.focus()
      return
    }
    setRenameBusy(true)
    const res = await onRename(file, next).catch((err: Error) => ({ error: err.message }))
    setRenameBusy(false)
    if (res) {
      setRenameProblem(res.error)
      setRenameText(next)
      renameRef.current?.focus()
      return
    }
    cancelRename()
  }

  const menuHandlers = {
    onReveal: () => onReveal(file),
    onRemove: () => setConfirmRemove(true),
    onRename: startRename,
    onAddPassword: () => onAddPassword(file),
    onChangePassword: () => onChangePassword(file),
    onRemovePassword: () => onRemovePassword(file),
    onLockNow: () => onLockNow(file)
  }
  const menuItems = homeCardMenuItems(protect, menuHandlers)

  const openContext = (e: { clientX: number; clientY: number; preventDefault: () => void }): void => {
    e.preventDefault()
    setCtx({ x: e.clientX, y: e.clientY })
  }

  const onCardKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault()
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
      setCtx({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) })
    }
  }

  const still = locked ? undefined : cover
  const src = playUrl ? (playUrl.startsWith('data:') || playUrl.startsWith('media:') || playUrl.startsWith('blob:') ? playUrl : mediaUrl(playUrl)) : null

  const kindLabel = /\.montage\.json$/i.test(file)
    ? RECENT_KIND_LABEL[kind]
    : baseName(file).split('.').pop()?.toUpperCase() ?? ''
  const badges: HomeCardBadge[] = []
  if (kindLabel) badges.push({ id: 'kind', label: kindLabel, tone: 'kind' })
  if (health) {
    const healthLabel = health.tone === 'ok' ? `✓ ${health.label}` : health.tone === 'warn' ? `⚠ ${health.label}` : health.label
    const title = /coverage/.test(health.label) ? `${health.label}: part of the song has no video clip under it. Open the project to fill it.` : health.label
    badges.push({ id: 'health', label: healthLabel, title, tone: health.tone })
  }
  if (protect === 'locked' || protect === 'unlocked') {
    badges.push({
      id: 'lock',
      label: protect === 'locked' ? 'Locked' : 'Protected',
      title: protect === 'locked' ? 'Locked' : 'Password protected',
      tone: 'lock'
    })
  }
  const packed = packHomeCardBadges(badges, 2)

  return (
    <li className="hub-recent-item" data-hub-locked={locked ? '1' : undefined} data-hub-protect={protect}>
      <button /* qa-ui-allow: Home project card tile (preview + meta), a layout surface not a plain button */
        className={`hub-recent-card${locked ? ' hub-recent-locked' : ''}`}
        data-hub="recent"
        title={locked ? 'Locked project' : file}
        onClick={() => onOpen(file)}
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
        onContextMenu={openContext}
        onKeyDown={onCardKeyDown}
      >
        <span className="hub-recent-frame">
          <RecentThumb cover={still} loading={!locked && coversLoading} kind={kind} locked={locked} />
          {src && (
            kind === 'combined' ? (
              <video ref={(n) => { mediaRef.current = n }} className={`hub-recent-play${playing ? ' on' : ''}`} src={src} muted={false} playsInline preload="none" aria-hidden />
            ) : (
              <audio ref={(n) => { mediaRef.current = n }} src={src} preload="none" aria-hidden />
            )
          )}
          <span className="hub-recent-badges" data-hub="badge-row" style={{ '--hub-kind': KIND_COLOR[kind] } as React.CSSProperties}>
            {packed.visible.map((b) => {
              const tip = b.title ?? b.label
              const cls =
                b.tone === 'kind'
                  ? 'hub-card-badge hub-kind-badge'
                  : b.tone === 'lock'
                    ? 'hub-card-badge hub-lock-badge'
                    : `hub-card-badge hub-health-badge tone-${b.tone}`
              const chip = (
                <span
                  className={cls}
                  data-hub={b.tone === 'kind' ? 'kind-badge' : b.tone === 'lock' ? 'lock-badge' : 'health-badge'}
                  data-tone={b.tone === 'ok' || b.tone === 'warn' || b.tone === 'info' ? b.tone : undefined}
                  title={tip}
                >
                  {b.label}
                </span>
              )
              return tip.length > 18 ? (
                <Tooltip key={b.id} text={tip}>
                  {chip}
                </Tooltip>
              ) : (
                <span key={b.id} className="hub-card-badge-wrap">
                  {chip}
                </span>
              )
            })}
            {packed.moreLabel && packed.moreTitle && (
              <Tooltip text={packed.moreTitle}>
                <span className="hub-card-badge hub-badge-more" data-hub="badge-more" title={packed.moreTitle}>
                  {packed.moreLabel}
                </span>
              </Tooltip>
            )}
          </span>
        </span>
        {!renaming && <span className="hub-recent-name">{stem(file)}</span>}
        <span className="hub-recent-meta">
          {folderHint ? `${folderHint} · ` : ''}
          {recentMetaLine(recentMeta, file, Date.now())}
        </span>
      </button>
      {renaming && (
        <span className="name-edit hub-recent-rename" data-hub="recent-rename">
          <input /* qa-ui-allow: inline Rename… on Home project card title */
            ref={renameRef}
            className="project-name-input"
            aria-label="Project name"
            aria-invalid={!!renameProblem}
            value={renameText}
            readOnly={renameBusy}
            size={Math.max(8, Math.min(40, renameText.length + 1))}
            onChange={(e) => {
              const next = e.target.value
              const stripped = projectBaseName(next)
              setRenameText(stripped !== next.trim() ? stripped : next)
              setRenameProblem(null)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') {
                e.preventDefault()
                void commitRename()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                cancelRename()
              }
            }}
            onBlur={(e) => {
              if (e.relatedTarget instanceof HTMLElement && e.relatedTarget.closest('.hub-recent-rename')) return
              if (!renameBusy) cancelRename()
            }}
          />
          {renameProblem && <span className="muted small">{renameProblem}</span>}
        </span>
      )}
      <div className="hub-recent-actions" data-hub="recent-actions">
        <Button kind="primary" data-hub="recent-open" title={`Open ${stem(file)}`} onClick={() => onOpen(file)}>
          Open
        </Button>
        <Menu
          className="hub-recent-more"
          ariaLabel={`More actions for ${stem(file)}`}
          title="More actions"
          align="right"
          label="⋯"
          items={menuItems}
        />
      </div>
      <IconButton
        className={`hub-fav${favourite ? ' on' : ''}`}
        data-hub="favourite"
        selected={favourite}
        label={favourite ? `Remove ${stem(file)} from favourites` : `Add ${stem(file)} to favourites`}
        onClick={onToggleFavourite}
      >
        {favourite ? '★' : '☆'}
      </IconButton>
      {ctx && <ContextMenu x={ctx.x} y={ctx.y} items={menuItems} onClose={() => setCtx(null)} />}
      {confirmRemove && (
        <ConfirmDialog
          title="Remove from Home"
          body={REMOVE_FROM_HOME_CONFIRM(stem(file))}
          ok="Remove from Home"
          danger
          onOk={() => onRemoveFromHome(file)}
          onClose={() => setConfirmRemove(false)}
        />
      )}
    </li>
  )
}
