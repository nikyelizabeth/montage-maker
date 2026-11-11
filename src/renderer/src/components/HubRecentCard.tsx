/**
 * One Home recent/pinned project card: still preview, hover play (music / music video),
 * context menu Remove from Home (UX-home-project-card-previews).
 */
import { useEffect, useRef, useState } from 'react'
import { RECENT_KIND_LABEL, recentKind, recentMetaLine, type RecentMeta } from '../../../shared/recentMeta'
import { HOME_HOVER_DELAY_MS, homeHoverAllowed, type HomePreviewKind } from '../../../shared/projectPreview'
import { REMOVE_FROM_HOME_CONFIRM } from '../../../shared/homeProjects'
import type { WorkspaceMode } from '../../../shared/workspaceMode'
import { homeHoverController, type HoverTarget } from '../hover/hoverPreview'
import { getMonitor, monitorGain } from '../preview/monitor'
import { mediaUrl } from '../util'
import { Button, IconButton } from '../ui'
import { Menu } from './Menu'
import { ConfirmDialog } from './JobsCleanup'

const KIND_COLOR: Record<WorkspaceMode, string> = { music: 'var(--accent-2)', combined: 'var(--brand-text-violet)', video: 'var(--hub-video-chip)' }
const baseName = (f: string): string => f.split(/[\\/]/).pop() ?? f
const stem = (f: string): string => baseName(f).replace(/\.montage\.json$/i, '').replace(/\.[^.]+$/, '')

/** Cover of a recent project: the picture, a skeleton while covers are still being read, else the plain tile. */
export function RecentThumb({ cover, loading }: { cover?: string; loading: boolean }): React.JSX.Element {
  if (cover) return <img className="hub-recent-thumb" src={cover} alt="" />
  return <span className={`hub-recent-thumb hub-recent-blank${loading ? ' hub-recent-loading' : ''}`} aria-hidden />
}

export interface HubRecentCardProps {
  file: string
  recentMeta?: RecentMeta
  cover?: string
  playUrl?: string | null
  locked?: boolean
  coversLoading: boolean
  homeHoverPref: 'on' | 'off' | undefined
  quiet: boolean
  onOpen: (file: string) => void
  onReveal: (file: string) => void
  onRemoveFromHome: (file: string) => void
  favourite: boolean
  onToggleFavourite: () => void
  /** Real health from a Today/next-step snapshot; omitted when the project was never inspected. */
  health?: { label: string; tone: 'ok' | 'warn' | 'info' }
}

export function HubRecentCard({
  file,
  recentMeta,
  cover,
  playUrl,
  locked = false,
  coversLoading,
  homeHoverPref,
  quiet,
  onOpen,
  onReveal,
  onRemoveFromHome,
  favourite,
  onToggleFavourite,
  health
}: HubRecentCardProps): React.JSX.Element {
  const kind = recentKind(recentMeta, file) as HomePreviewKind
  const [recording, setRecording] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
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

  const onEnter = (): void => {
    if (!allowHover || !targetRef.current) return
    homeHoverController(HOME_HOVER_DELAY_MS).enter(targetRef.current)
  }
  const onLeave = (): void => {
    if (targetRef.current) homeHoverController(HOME_HOVER_DELAY_MS).stop(targetRef.current)
  }

  const openMenu = (): void => setConfirmRemove(true)

  const onCardKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault()
      openMenu()
    }
  }

  const still = locked ? undefined : cover
  const src = playUrl ? (playUrl.startsWith('data:') || playUrl.startsWith('media:') || playUrl.startsWith('blob:') ? playUrl : mediaUrl(playUrl)) : null

  return (
    <li className="hub-recent-item" data-hub-locked={locked ? '1' : undefined}>
      <button /* qa-ui-allow: Home project card tile (preview + meta), a layout surface not a plain button */
        className={`hub-recent-card${locked ? ' hub-recent-locked' : ''}`}
        data-hub="recent"
        title={locked ? 'Locked project' : file}
        onClick={() => onOpen(file)}
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
        onContextMenu={(e) => {
          e.preventDefault()
          openMenu()
        }}
        onKeyDown={onCardKeyDown}
      >
        <span className="hub-recent-frame">
          <RecentThumb cover={still} loading={!locked && coversLoading} />
          {src && (
            kind === 'combined' ? (
              <video ref={(n) => { mediaRef.current = n }} className={`hub-recent-play${playing ? ' on' : ''}`} src={src} muted={false} playsInline preload="none" aria-hidden />
            ) : (
              <audio ref={(n) => { mediaRef.current = n }} src={src} preload="none" aria-hidden />
            )
          )}
          <span className="hub-kind-badge" style={{ '--hub-kind': KIND_COLOR[recentKind(recentMeta, file)] } as React.CSSProperties}>
            {/\.montage\.json$/i.test(file) ? RECENT_KIND_LABEL[recentKind(recentMeta, file)] : baseName(file).split('.').pop()?.toUpperCase() ?? ''}
          </span>
          {health && (
            <span className={`hub-health-badge tone-${health.tone}`} data-hub="health-badge" data-tone={health.tone}>
              {health.tone === 'ok' ? `✓ ${health.label}` : `⚠ ${health.label}`}
            </span>
          )}
        </span>
        <span className="hub-recent-name">{stem(file)}</span>
        <span className="hub-recent-meta">{recentMetaLine(recentMeta, file, Date.now())}</span>
      </button>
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
          items={[
            { label: 'Reveal in folder', onSelect: () => onReveal(file) },
            { label: 'Remove from Home', title: 'The project file is not deleted', onSelect: () => setConfirmRemove(true) }
          ]}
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
