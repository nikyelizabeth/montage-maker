import type { ClipRef, MoveTarget } from '../../../shared/montage/edit'
import type { Arrangement, ClipInstance, MusicClip, TextScript } from '../../../shared/montage/model'
import type { Layer } from '../../../shared/montage/model'
import type { BackgroundRule } from '../../../shared/montage/background'
import type { LayerRow } from '../../../shared/montage/layerTrack'
import type { TrackItem, TrackRow } from '../../../shared/montage/textTrack'
import type { BgTarget } from '../store/backgrounds'
import type { MediaItem } from '../../../shared/types'
import type { StretchStart } from '../store/scenes'

/** One clip as drawn: the part of it its scene shows, in montage seconds. */
export interface TimelineBlock {
  key: string
  ref: ClipRef | null
  row: number
  scene: number
  x0: number
  x1: number
  holdAt: number
  clip: ClipInstance
  item: MediaItem | undefined
  cut: boolean
  early: boolean
  opacity?: number
}

export interface JoinMark {
  row: number
  at: number
  from: number
  to: number
  label: string
  short: boolean
  select?: string
  scene?: string
}

export interface TimelineModel {
  rows: TimelineBlock[][]
  rowCount: number
  shorts: { row: number; from: number; to: number }[]
  overs: { row: number; at: number; hidden: number }[]
  mirrors: Set<number>
  joins: JoinMark[]
}

/** A press in the text band: the text as it was, and what is dragged (the whole text or one item, an edge or the body). */
export interface TextPress {
  text: TextScript
  span: { f0: number; f1: number } | null
  item: TrackItem | null
  edge: 'start' | 'end' | null
}

export type TimelineDrag =
  | { kind: 'scrub' }
  | { kind: 'press'; block: TimelineBlock; x: number; y: number; ctrl: boolean; shift: boolean }
  | { kind: 'move'; refs: ClipRef[]; target: MoveTarget | null; marker: { row: number; t: number } | null }
  | { kind: 'trim'; id: string; block: TimelineBlock; edge: 'start' | 'end'; original: ClipInstance; snapAt: number | null; x: number; join?: string }
  | { kind: 'slip'; id: string; block: TimelineBlock; original: ClipInstance; x: number; moved: boolean }
  | { kind: 'jl'; id: string; block: TimelineBlock; side: 'in' | 'out'; original: ClipInstance; x: number; moved: boolean }
  | { kind: 'marquee'; t0: number; r0: number; t1: number; r1: number; base: Set<string>; x: number; y: number; moved: boolean }
  | { kind: 'mtrim'; id: string; clip: string; edge: 'start' | 'end'; original: MusicClip[]; t0: number }
  | { kind: 'text'; id: string; press: TextPress; x: number; moved: boolean; snapAt: number | null }
  | { kind: 'bgshift'; id: string; target: BgTarget; unit: string; at: number; original: BackgroundRule; x: number; moved: boolean; snapAt: number | null }
  | { kind: 'stretch'; start: StretchStart; scene: string; x: number; moved: boolean; snapAt: number | null; click: () => void; zoom: number | null }
  | { kind: 'layer'; id: string; layer: Layer; row: LayerRow; edge: 'start' | 'end' | null; x: number; moved: boolean; snapAt: number | null }
  | { kind: 'marker'; id: string; from: number; to: number; x: number; moved: boolean }

export type { Arrangement }
