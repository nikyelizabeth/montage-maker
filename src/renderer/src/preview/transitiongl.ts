import { GL_PRELUDE, txShape, zoomBox, type ShapedKind, type TxParams } from '../../../shared/montage/txmath'
import type { Flip } from '../../../shared/types'
import type { GlResult } from './filtergl'

/**
 * The preview's shaped transitions: one WebGL2 pass mixing two pictures through the kind's mask
 * (the GLSL form of `shared/montage/txmath.ts`, the same definition the export's masks come from),
 * with each picture zoomed the way the export's scale-and-crop does.
 */

const VERT = `#version 300 es
in vec2 pos;
void main() { gl_Position = vec4(pos, 0.0, 1.0); }`

const frag = (mask: string): string => `#version 300 es
precision highp float;
uniform sampler2D uA;
uniform sampler2D uB;
uniform vec4 uRA;
uniform vec4 uRB;
uniform vec2 uHA;
uniform vec2 uHB;
uniform vec2 uOut;
uniform vec2 uSize;
uniform float uP;
uniform vec4 uZA;
uniform vec4 uZB;
uniform vec2 uMirror;
out vec4 o;
${GL_PRELUDE}
vec3 atA(vec2 p) { return texture(uA, clamp(uRA.xy + p * uRA.zw, uRA.xy + uHA, uRA.xy + uRA.zw - uHA)).rgb; }
vec3 atB(vec2 p) { return texture(uB, clamp(uRB.xy + p * uRB.zw, uRB.xy + uHB, uRB.xy + uRB.zw - uHB)).rgb; }
void main() {
  vec2 s = vec2(gl_FragCoord.x / uOut.x, 1.0 - gl_FragCoord.y / uOut.y);
  vec3 a = atA(s * uZA.xy + uZA.zw);
  vec3 b = atB(s * uZB.xy + uZB.zw);
  float lum = dot(atA(s), vec3(0.299, 0.587, 0.114));
  vec2 q = mix(s, 1.0 - s, uMirror);
  float m = clamp(${mask}, 0.0, 1.0);
  o = vec4(mix(a, b, m), 1.0);
}`

/** One frame of a shaped transition. `w` x `h` is the picture's export size; `flip` mirrors the mask (the export flips a panel after its transitions). */
export interface ShapedFrame {
  kind: ShapedKind
  params: TxParams
  p: number
  w: number
  h: number
  flip: Flip
}

type Region = { x: number; y: number; w: number; h: number }

const UNIFORMS = ['uA', 'uB', 'uRA', 'uRB', 'uHA', 'uHB', 'uOut', 'uSize', 'uP', 'uZA', 'uZB', 'uMirror'] as const

interface Program {
  prog: WebGLProgram
  u: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>
}

export class TransitionGL {
  private canvas: OffscreenCanvas
  private gl: WebGL2RenderingContext
  private programs = new Map<string, Program>()
  private vert: WebGLShader
  private texA: WebGLTexture
  private texB: WebGLTexture
  private buf: WebGLBuffer

  constructor() {
    this.canvas = new OffscreenCanvas(16, 16)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl
    this.vert = this.shader(gl.VERTEX_SHADER, VERT)
    this.buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    this.texA = this.texture()
    this.texB = this.texture()
  }

  private shader(type: number, text: string): WebGLShader {
    const gl = this.gl
    const s = gl.createShader(type)!
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }

  private texture(): WebGLTexture {
    const gl = this.gl
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  /** The program for a mask (kinds and settings change rarely, so a few are kept). */
  private program(mask: string): Program {
    let p = this.programs.get(mask)
    if (p) return p
    const gl = this.gl
    const prog = gl.createProgram()!
    gl.attachShader(prog, this.vert)
    gl.attachShader(prog, this.shader(gl.FRAGMENT_SHADER, frag(mask)))
    gl.bindAttribLocation(prog, 0, 'pos')
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
    const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)])) as Program['u']
    p = { prog, u }
    if (this.programs.size >= 16) {
      const [oldest, old] = this.programs.entries().next().value as [string, Program]
      gl.deleteProgram(old.prog)
      this.programs.delete(oldest)
    }
    this.programs.set(mask, p)
    return p
  }

  get lost(): boolean {
    return this.gl.isContextLost()
  }

  /** `a` and `b` are the outgoing and incoming pictures (regions of their sources), mixed into an outW x outH picture. */
  run(a: CanvasImageSource, aw: number, ah: number, ra: Region, b: CanvasImageSource, bw: number, bh: number, rb: Region, outW: number, outH: number, f: ShapedFrame): GlResult | null {
    if (outW <= 0 || outH <= 0 || aw <= 0 || ah <= 0 || bw <= 0 || bh <= 0) return null
    const gl = this.gl
    const shape = txShape(f.kind, f.params)
    const { prog, u } = this.program(shape.mask.gl)
    if (this.canvas.width < outW || this.canvas.height < outH) {
      this.canvas.width = Math.max(outW, this.canvas.width)
      this.canvas.height = Math.max(outH, this.canvas.height)
    }
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.texA)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a as TexImageSource)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.texB)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b as TexImageSource)
    gl.uniform1i(u.uA, 0)
    gl.uniform1i(u.uB, 1)
    gl.uniform4f(u.uRA, ra.x / aw, ra.y / ah, ra.w / aw, ra.h / ah)
    gl.uniform4f(u.uRB, rb.x / bw, rb.y / bh, rb.w / bw, rb.h / bh)
    gl.uniform2f(u.uHA, 0.5 / aw, 0.5 / ah)
    gl.uniform2f(u.uHB, 0.5 / bw, 0.5 / bh)
    gl.uniform2f(u.uOut, outW, outH)
    gl.uniform2f(u.uSize, f.w, f.h)
    gl.uniform1f(u.uP, f.p)
    const zoom = (z: number): [number, number, number, number] => {
      const box = zoomBox(z, f.w, f.h)
      return [f.w / box.sw, f.h / box.sh, box.ox / box.sw, box.oy / box.sh]
    }
    const env = { P: f.p, U: 0, V: 0, L: 0, W: f.w, H: f.h }
    gl.uniform4fv(u.uZA, zoom(shape.zoomA.ev(env)))
    gl.uniform4fv(u.uZB, zoom(shape.zoomB.ev(env)))
    gl.uniform2f(u.uMirror, f.flip === 'h' || f.flip === 'hv' ? 1 : 0, f.flip === 'v' || f.flip === 'hv' ? 1 : 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, outW, outH)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return { canvas: this.canvas, x: 0, y: this.canvas.height - outH, w: outW, h: outH }
  }
}

let shared: TransitionGL | null | undefined

;(window as unknown as { __mmTransitionGL?: () => TransitionGL | null }).__mmTransitionGL = () => transitionGL()

/** The shared transition pass, or null where WebGL2 isn't available (a crossfade stands in). */
export function transitionGL(): TransitionGL | null {
  if (shared && shared.lost) shared = undefined
  if (shared === undefined) {
    try {
      shared = new TransitionGL()
    } catch {
      shared = null
    }
  }
  return shared
}
