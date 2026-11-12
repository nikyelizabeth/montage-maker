// Code-split heavy views (UX-speed-budgets): they load on first use, behind a themed skeleton,
// so the Home screen does not wait for the Music studio, Convert or Split code.
import { lazy, Suspense, type ComponentProps } from 'react'
import { Skeleton } from '../ui'

const Music = lazy(() => import('./music/MusicWorkspace').then((m) => ({ default: m.MusicWorkspace })))
const Convert = lazy(() => import('./ConvertView').then((m) => ({ default: m.ConvertView })))
const Split = lazy(() => import('./SplitView').then((m) => ({ default: m.SplitView })))
const MediaTools = lazy(() => import('./MediaToolsView').then((m) => ({ default: m.MediaToolsView })))

function Loading({ label }: { label: string }): React.JSX.Element {
  return (
    <div role="status" aria-label={label} data-testid="view-loading" className="ui-view-loading">
      <Skeleton lines={4} />
    </div>
  )
}

export function LazyMusicWorkspace(props: ComponentProps<typeof Music>): React.JSX.Element {
  return (
    <Suspense fallback={<Loading label="Loading Music studio" />}>
      <Music {...props} />
    </Suspense>
  )
}

export function LazyConvertView(props: ComponentProps<typeof Convert>): React.JSX.Element {
  return (
    <Suspense fallback={<Loading label="Loading Convert" />}>
      <Convert {...props} />
    </Suspense>
  )
}

export function LazySplitView(props: ComponentProps<typeof Split>): React.JSX.Element {
  return (
    <Suspense fallback={<Loading label="Loading Split" />}>
      <Split {...props} />
    </Suspense>
  )
}

export function LazyMediaToolsView(props: ComponentProps<typeof MediaTools>): React.JSX.Element {
  return (
    <Suspense fallback={<Loading label="Loading Media tools" />}>
      <MediaTools {...props} />
    </Suspense>
  )
}
