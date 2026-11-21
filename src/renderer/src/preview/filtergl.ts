import type { FilterStep } from '../../../shared/montage/effects'
import {
  bwContrast,
  chromaticShift,
  gradeGains,
  grainAmp,
  greyMatrix,
  sepiaMatrix,
  softGlowAmount,
  strengthOf,
  vignetteAngle
} from '../../../shared/montage/filters'
import type { FilterName } from '../../../shared/types'

/**
 * The preview's filters: one WebGL2 pass per filter, with the formulas of the export's FFmpeg
 * filters (`shared/montage/filters.ts`). Sizes that matter (sharpening radius, colour fringe,
 * vignette shape) are in export pixels of the picture, so they look the same at any preview scale.
 */

const VERT = `#version 300 es
in vec2 pos;
void main() { gl_Position = vec4(pos, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec4 uRegion;
uniform vec2 uOut;
uniform bool uFlip;
uniform int uKind;
uniform vec2 uPic;
uniform mat3 uM;
uniform vec3 uV;
out vec4 o;

uniform vec2 uHalf;

// Edges repeat (like FFmpeg's), without bleeding into texels outside the region.
vec3 at(vec2 p) { return texture(uTex, clamp(uRegion.xy + p * uRegion.zw, uRegion.xy + uHalf, uRegion.xy + uRegion.zw - uHalf)).rgb; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 eq(vec3 c, float con, float sat, float bri) { float y = luma(c); return vec3((y - 0.5) * con + 0.5 + bri) + (c - y) * sat; }

void main() {
  vec2 p = gl_FragCoord.xy / uOut;
  if (uFlip) p.y = 1.0 - p.y;
  vec3 c = at(p);
  vec2 px = 1.0 / uPic;
  if (uKind == 1) {
    c = eq(c, uV.x, uV.y, uV.z);
  } else if (uKind == 2) {
    vec3 e = eq(c, uV.x, uV.y, 0.0);
    float sum = 0.0;
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) sum += luma(eq(at(p + vec2(float(i), float(j)) * px), uV.x, uV.y, 0.0));
    c = e + (luma(e) - sum / 25.0) * uV.z;
  } else if (uKind == 3) {
    c = c * uM;
  } else if (uKind == 4) {
    c = mix(c, 1.0 - c, uV.x);
  } else if (uKind == 5) {
    float d = length((p - 0.5) * uPic) / length(uPic * 0.5);
    float f = cos(uV.x * d);
    f = f * f * f * f;
    // FFmpeg scales limited-range luma (black at 16/255), so shadows darken a little further.
    c = c * f - (16.0 / 219.0) * (1.0 - f);
  } else if (uKind == 6) {
    c = (c * uM - 0.5) * uV.x + 0.5;
  } else if (uKind == 7) {
    float dx = uV.x * px.x;
    c = vec3(at(p + vec2(dx, 0.0)).r, c.g, at(p - vec2(dx, 0.0)).b);
  } else if (uKind == 8) {
    // Deterministic grain: same trig as filters.grainSample / FFmpeg geq (ARCH-7).
    vec2 xy = p * uPic;
    float g = uV.x * sin(xy.x * 0.37 + xy.y * 0.73) * cos(xy.x * 0.19 - xy.y * 0.41) / 255.0;
    c = c + g;
  } else if (uKind == 9) {
    // Soft glow: negative unsharp (7×7 box), same intent as FFmpeg unsharp=7:7:amount.
    float y = luma(c);
    float sum = 0.0;
    for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) sum += luma(at(p + vec2(float(i), float(j)) * px));
    float detail = y - sum / 49.0;
    c = c + detail * uV.x;
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`

interface Pass {
  kind: number
  m?: number[]
  v?: [number, number, number]
}

const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1]

/** A filter as one shader pass, or null when it does nothing. */
function passOf(step: FilterStep, picW: number): Pass | null {
  const s = strengthOf(step)
  if (step.name === 'none' || s <= 0) return null
  const name: FilterName = step.name
  switch (name) {
    case 'colorBoost':
      return { kind: 1, v: [1 + 0.08 * s, 1 + 0.6 * s, 0.02 * s] }
    case 'contrastSharpen':
      return { kind: 2, v: [1 + 0.3 * s, 1 + 0.1 * s, 1.5 * s] }
    case 'sepia':
      return { kind: 3, m: sepiaMatrix(s) }
    case 'invert':
      return { kind: 4, v: [s, 0, 0] }
    case 'vignette':
      return { kind: 5, v: [vignetteAngle(s), 0, 0] }
    case 'bwContrast':
      return { kind: 6, m: greyMatrix(s), v: [bwContrast(s), 0, 0] }
    case 'warm':
    case 'cool': {
      const [r, g, b] = gradeGains(name, s)
      return { kind: 3, m: [r, 0, 0, 0, g, 0, 0, 0, b] }
    }
    case 'chromatic': {
      const d = chromaticShift(s, picW)
      return d > 0 ? { kind: 7, v: [d, 0, 0] } : null
    }
    case 'grain':
      return { kind: 8, v: [grainAmp(s), 0, 0] }
    case 'softGlow': {
      const a = softGlowAmount(s)
      return a !== 0 ? { kind: 9, v: [a, 0, 0] } : null
    }
  }
  return null
}

/** Where a result sits in the shared output canvas (it is reused by the next run). */
export interface GlResult {
  canvas: OffscreenCanvas
  x: number
  y: number
  w: number
  h: number
}

export class FilterGL {
  private canvas: OffscreenCanvas
  private gl: WebGL2RenderingContext
  private prog: WebGLProgram
  private u: Record<string, WebGLUniformLocation | null> = {}
  private src: WebGLTexture
  private targets: { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }[] = []

  constructor() {
    this.canvas = new OffscreenCanvas(16, 16)
    const gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, premultipliedAlpha: false, preserveDrawingBuffer: true })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl
    const sh = (type: number, text: string): WebGLShader => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, text)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      return s
    }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
    this.prog = prog
    gl.useProgram(prog)
    for (const n of ['uTex', 'uRegion', 'uHalf', 'uOut', 'uFlip', 'uKind', 'uPic', 'uM', 'uV']) this.u[n] = gl.getUniformLocation(prog, n)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'pos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    this.src = this.texture()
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

  /** Ping-pong target `i`, at least w x h (they only grow). */
  private target(i: number, w: number, h: number): { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number } {
    const gl = this.gl
    let t = this.targets[i]
    if (!t || t.w < w || t.h < h) {
      const tex = t?.tex ?? this.texture()
      const tw = Math.max(w, t?.w ?? 0)
      const th = Math.max(h, t?.h ?? 0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      const fbo = t?.fbo ?? gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      t = this.targets[i] = { tex, fbo, w: tw, h: th }
    }
    return t
  }

  get lost(): boolean {
    return this.gl.isContextLost()
  }

  /**
   * Filters `region` (pixels of a source sw x sh) into an outW x outH picture. `picW` x `picH` is
   * the picture's size in export pixels. Null when nothing applies.
   */
  run(
    source: CanvasImageSource,
    sw: number,
    sh: number,
    region: { x: number; y: number; w: number; h: number },
    outW: number,
    outH: number,
    steps: FilterStep[],
    picW: number,
    picH: number
  ): GlResult | null {
    const passes = steps.map((s) => passOf(s, picW)).filter((p): p is Pass => !!p)
    if (!passes.length || sw <= 0 || sh <= 0 || outW <= 0 || outH <= 0) return null
    const gl = this.gl
    if (this.canvas.width < outW || this.canvas.height < outH) {
      this.canvas.width = Math.max(outW, this.canvas.width)
      this.canvas.height = Math.max(outH, this.canvas.height)
    }
    gl.useProgram(this.prog)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.src)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource)
    gl.uniform1i(this.u.uTex, 0)
    gl.uniform2f(this.u.uOut, outW, outH)
    gl.uniform2f(this.u.uPic, Math.max(1, picW), Math.max(1, picH))
    passes.forEach((p, i) => {
      const last = i === passes.length - 1
      // Intermediate results alternate between two textures; the last pass draws to the canvas.
      const out = last ? null : this.target(i % 2, outW, outH)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fbo : null)
      gl.activeTexture(gl.TEXTURE0)
      if (i === 0) {
        gl.bindTexture(gl.TEXTURE_2D, this.src)
        gl.uniform4f(this.u.uRegion, region.x / sw, region.y / sh, region.w / sw, region.h / sh)
        gl.uniform2f(this.u.uHalf, 0.5 / sw, 0.5 / sh)
      } else {
        const prev = this.targets[(i - 1) % 2]
        gl.bindTexture(gl.TEXTURE_2D, prev.tex)
        gl.uniform4f(this.u.uRegion, 0, 0, outW / prev.w, outH / prev.h)
        gl.uniform2f(this.u.uHalf, 0.5 / prev.w, 0.5 / prev.h)
      }
      gl.viewport(0, 0, outW, outH)
      gl.uniform1i(this.u.uFlip, last ? 1 : 0)
      gl.uniform1i(this.u.uKind, p.kind)
      gl.uniformMatrix3fv(this.u.uM, false, p.m ?? IDENTITY)
      gl.uniform3fv(this.u.uV, p.v ?? [0, 0, 0])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    })
    return { canvas: this.canvas, x: 0, y: this.canvas.height - outH, w: outW, h: outH }
  }
}

let shared: FilterGL | null | undefined

// Reachable from the developer tools, for checking the pass against the export's FFmpeg output.
;(window as unknown as { __mmFilterGL?: () => FilterGL | null }).__mmFilterGL = () => filterGL()

/** The shared filter pass, or null where WebGL2 isn't available (the CSS approximations are used then). */
export function filterGL(): FilterGL | null {
  if (shared && shared.lost) shared = undefined
  if (shared === undefined) {
    try {
      shared = new FilterGL()
    } catch {
      shared = null
    }
  }
  return shared
}
