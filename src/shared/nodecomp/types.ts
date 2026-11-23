import type { BlendMode } from '../montage/blendOps'

/**
 * Node-based compositing = a second VIEW of the same compositing data (never a second truth).
 * A graph is a DAG of nodes; the output node's image is the composited frame. Pure TypeScript.
 */
export type NodeKind = 'source' | 'solid' | 'place' | 'merge' | 'output'

export interface NodeBase {
  id: string
  kind: NodeKind
  /** Disabled node: `merge` passes its background, `place`/`source` yield transparent, others unaffected. */
  disabled?: boolean
  /** Label shown in the node view. */
  name?: string
  /** Node-view position (never affects pixels). */
  pos?: { x: number; y: number }
  /** Input node ids, order fixed per kind (see below). */
  inputs: string[]
}

/** Pixels of a media item (caller resolves; this package never reads disk). Inputs: none. */
export interface SourceNode extends NodeBase {
  kind: 'source'
  sourceId: string
  /** Seconds into the source at the node's start (layer `in`). */
  in?: number
}

/** Flat colour, full frame. Inputs: none. */
export interface SolidNode extends NodeBase {
  kind: 'solid'
  /** #rrggbb */
  color: string
  /** 0..1, unset 1. */
  alpha?: number
}

/**
 * Puts its input in a box of the frame (0..1: top-left + size, before rotation; degrees clockwise about the
 * centre) with opacity and an active time range. Inputs: [image]. Same fields as an overlay `Layer`.
 */
export interface PlaceNode extends NodeBase {
  kind: 'place'
  x: number
  y: number
  w: number
  h: number
  rotation?: number
  opacity?: number
  /** Seconds from the montage start; outside [start, start+duration) the node is transparent. */
  start: number
  duration: number
  locked?: boolean
}

/** Mixes foreground over background. Inputs: [background, foreground]. */
export interface MergeNode extends NodeBase {
  kind: 'merge'
  blend?: BlendMode
}

/** The frame. Inputs: [image]. Exactly one per graph. */
export interface OutputNode extends NodeBase {
  kind: 'output'
}

export type CompNode = SourceNode | SolidNode | PlaceNode | MergeNode | OutputNode

export interface CompGraph {
  version: 1
  nodes: CompNode[]
  /** Id of the output node. */
  output: string
}

/** RGBA8, straight alpha, sRGB, row-major. */
export interface RgbaImage {
  width: number
  height: number
  data: Uint8ClampedArray
}

export interface ResolvedSource extends RgbaImage {
  /** Identifies the pixel content at this time (changes when pixels change); used for cache keys. */
  key: string
}

export const NODECOMP_LIMITS = {
  maxNodes: 512,
  maxWidth: 8192,
  maxHeight: 8192,
  maxPixels: 8192 * 4608,
  /** Default cache budget in bytes. */
  cacheBytes: 256 * 1024 * 1024
} as const

export class NodeCompError extends Error {
  readonly code: 'invalid' | 'cycle' | 'limit' | 'cancelled'
  constructor(message: string, code: 'invalid' | 'cycle' | 'limit' | 'cancelled') {
    super(message)
    this.code = code
    this.name = 'NodeCompError'
  }
}
