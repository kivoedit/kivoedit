import type { GradeSpec } from "@/engine/grade";

/**
 * The preview's picture, drawn on the GPU in two passes, mirroring the render (engine/render.ts):
 *  1. picture: the shot's footage framed (crop or blur fill), moved (zoom, pan, shake), with its transition (colour
 *     fade, blur, glitch) and bar flash, then the B-roll cutaway on top;
 *  2. grade: the colour grade with FFmpeg's own maths on Y'CbCr code values (eq, colorcorrect, unsharp, noise,
 *     vignette), then the cinema bars.
 * Video frames arrive as RGB the browser decoded from BT.709 video (the preview copies are tagged so); pass 2 turns
 * them back into the code values FFmpeg works on, so the grade matches the export.
 */

export interface ShotLayer {
  video: HTMLVideoElement;
  /** Crop of the footage in its own 0–1 coordinates (x, y, w, h). */
  crop: [number, number, number, number];
  /** Blur fill: the fitted picture's size as a fraction of the frame (w, h), centred; null for a crop. */
  fit: [number, number] | null;
  /** The move: framed coordinate = uv · scale + offset (from motionAt). */
  scale: [number, number];
  offset: [number, number];
  stabilize: boolean;
  /** Transition and flash state at this moment. */
  fade: { color: [number, number, number]; amount: number } | null;
  /** Blur sigma in output pixels at full size (x, y), 0 for none. */
  blur: [number, number];
  glitch: boolean;
  /** Bar flash strength (render: eq brightness +0.42·b, contrast ×(1 + 0.25·b)). */
  flash: number;
}

export interface BrollLayer {
  video: HTMLVideoElement;
  /** Where it sits in the frame (x, y, w, h as fractions). */
  rect: [number, number, number, number];
  /** Its push-in at this moment (engine/broll.ts: renderBroll). */
  zoom: number;
}

export interface Frame {
  shot: ShotLayer | null;
  broll: BrollLayer | null;
  grade: GradeSpec;
  letterbox: boolean;
  /** Output size of the edit (full resolution), for pixel-based effects. */
  width: number;
  height: number;
  /** Frame counter (film grain changes every frame). */
  n: number;
}

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

/** BT.709 limited-range conversions on 0–255 code values, shared by both passes. */
const YUV = `
vec3 toYuv(vec3 c) {
  float y = 16.0 + 219.0 * dot(c, vec3(0.2126, 0.7152, 0.0722));
  float u = 128.0 + 224.0 * dot(c, vec3(-0.114572, -0.385428, 0.5));
  float v = 128.0 + 224.0 * dot(c, vec3(0.5, -0.454153, -0.045847));
  return vec3(y, u, v);
}
vec3 toRgb(vec3 yuv) {
  float y = (yuv.x - 16.0) / 219.0;
  float u = (yuv.y - 128.0) / 224.0;
  float v = (yuv.z - 128.0) / 224.0;
  return clamp(vec3(y + 1.5748 * v, y - 0.187324 * u - 0.468124 * v, y + 1.8556 * u), 0.0, 1.0);
}`;

const PICTURE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uVideo;
uniform bool uHasShot;
uniform vec4 uCrop;
uniform vec2 uFit;
uniform vec2 uScale;
uniform vec2 uOffset;
uniform bool uStabilize;
uniform vec2 uSrcSize;
uniform vec2 uOut;
uniform vec4 uFade;
uniform vec2 uBlur;
uniform bool uGlitch;
uniform float uFlash;
uniform sampler2D uBroll;
uniform bool uHasBroll;
uniform vec4 uBrollRect;
uniform float uBrollZoom;
uniform vec2 uBrollSize;
${YUV}

// Cover-crop a picture of aspect srcA into a box of aspect boxA (centred), uv in the box -> uv in the picture.
vec2 cover(vec2 uv, float srcA, float boxA) {
  if (srcA > boxA) { float w = boxA / srcA; return vec2(0.5 - w * 0.5 + uv.x * w, uv.y); }
  float h = srcA / boxA; return vec2(uv.x, 0.5 - h * 0.5 + uv.y * h);
}

// A Gaussian blur of the texture around uv, sigma given in texture coordinates (x, y): 13 taps along each blurred
// axis, read from a mip level coarse enough that the taps don't alias on very wide blurs.
vec3 sampleAt(sampler2D tex, vec2 uv, vec2 sigma, vec2 texSize) {
  vec2 px = sigma * texSize;
  if (px.x < 0.5 && px.y < 0.5) return texture(tex, uv).rgb;
  float lod = max(0.0, log2(max(px.x, px.y) / 6.0));
  vec3 acc = vec3(0.0); float wsum = 0.0;
  bool both = px.x >= 0.5 && px.y >= 0.5;
  for (int i = -6; i <= 6; i++) {
    float k = float(i) / 2.0;
    float w = exp(-0.5 * k * k);
    if (both) {
      for (int j = -6; j <= 6; j += 3) {
        float m = float(j) / 2.0;
        float w2 = w * exp(-0.5 * m * m);
        acc += textureLod(tex, uv + vec2(k * sigma.x, m * sigma.y), lod).rgb * w2; wsum += w2;
      }
    } else {
      acc += textureLod(tex, uv + vec2(px.x >= 0.5 ? k * sigma.x : 0.0, px.y >= 0.5 ? k * sigma.y : 0.0), lod).rgb * w; wsum += w;
    }
  }
  return acc / wsum;
}

vec3 shot(vec2 uv) {
  vec2 f = uv * uScale + uOffset;
  vec2 zoom = uScale;
  if (uStabilize) { f = 0.5 + (f - 0.5) / 1.05; zoom /= 1.05; }
  float outA = uOut.x / uOut.y;
  float srcA = uSrcSize.x / uSrcSize.y;
  // The blur is measured in output pixels (the render blurs the framed, moved picture).
  vec2 blurOut = uBlur / uOut * zoom;
  if (uFit.x > 0.0) {
    vec2 o = (1.0 - uFit) * 0.5;
    vec2 l = (f - o) / uFit;
    if (l.x >= 0.0 && l.x <= 1.0 && l.y >= 0.0 && l.y <= 1.0) return sampleAt(uVideo, l, blurOut / uFit, uSrcSize);
    // The soft copy behind: covering the frame, heavily blurred, a touch darker and richer (render: boxblur, eq).
    vec3 c = textureLod(uVideo, cover(f, srcA, outA), 5.0).rgb;
    vec3 y = toYuv(c);
    y.x = clamp((y.x / 255.0 - 0.07) * 256.0, 0.0, 255.0);
    y.yz = (y.yz - 128.0) * 1.15 + 128.0;
    return toRgb(y);
  }
  vec2 s = uCrop.xy + clamp(f, 0.0, 1.0) * uCrop.zw;
  if (uGlitch) {
    // rgbashift=rh=-16:bh=16:gv=6, in output pixels.
    vec2 d = vec2(16.0, 6.0) / uOut * uCrop.zw * zoom;
    return vec3(texture(uVideo, s + vec2(d.x, 0.0)).r, texture(uVideo, s - vec2(0.0, d.y)).g, texture(uVideo, s - vec2(d.x, 0.0)).b);
  }
  return sampleAt(uVideo, s, blurOut * uCrop.zw, uSrcSize);
}

void main() {
  vec3 c = uHasShot ? shot(vUv) : vec3(0.0);
  if (uFlash > 0.0005) {
    vec3 y = toYuv(c);
    float v = (1.0 + 0.25 * uFlash) * (y.x / 255.0 - 0.5) + 0.5 + 0.42 * uFlash;
    y.x = v <= 0.0 ? 0.0 : min(255.0, 256.0 * v);
    c = toRgb(y);
  }
  if (uFade.w > 0.0) c = mix(c, uFade.rgb, uFade.w);
  if (uHasBroll) {
    vec2 l = (vUv - uBrollRect.xy) / uBrollRect.zw;
    if (l.x >= 0.0 && l.x <= 1.0 && l.y >= 0.0 && l.y <= 1.0) {
      vec2 z = 0.5 + (l - 0.5) / uBrollZoom;
      float boxA = (uBrollRect.z * uOut.x) / (uBrollRect.w * uOut.y);
      vec3 b = texture(uBroll, cover(z, uBrollSize.x / uBrollSize.y, boxA)).rgb;
      vec3 y = toYuv(b);
      y.x = clamp(1.03 * (y.x / 255.0 - 0.5) + 0.5, 0.0, 1.0) * 256.0;
      y.x = min(y.x, 255.0);
      y.yz = (y.yz - 128.0) * 1.08 + 128.0;
      c = toRgb(y);
    }
  }
  outColor = vec4(c, 1.0);
}`;

const GRADE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uPic;
uniform vec2 uTexel;
uniform vec2 uOut;
uniform bool uMono;
uniform bool uEq;
uniform vec4 uEqP;
uniform bool uCc;
uniform vec4 uCcP;
uniform float uCcSat;
uniform int uSharpSize;
uniform float uSharpAmount;
uniform float uNoise;
uniform float uVignette;
uniform bool uLetterbox;
uniform float uSeed;
${YUV}

float eqY(float y) {
  if (!uEq) return y;
  float v = uEqP.x * (y / 255.0 - 0.5) + 0.5 + uEqP.y;
  if (v <= 0.0) return 0.0;
  v = pow(v, 1.0 / uEqP.w);
  return v >= 1.0 ? 255.0 : floor(256.0 * v);
}
// Pass 1 drew into a framebuffer, whose rows run bottom-up: read it back the right way up.
vec3 pic(vec2 uv) { return texture(uPic, vec2(uv.x, 1.0 - uv.y)).rgb; }
float lumaAt(vec2 uv) { return eqY(toYuv(pic(uv)).x); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }

void main() {
  vec3 yuv = toYuv(pic(vUv));
  if (uMono) yuv.yz = vec2(128.0);
  yuv.x = eqY(yuv.x);
  if (uEq) yuv.yz = (yuv.yz - 128.0) * uEqP.z + 128.0;
  if (uCc) {
    float yn = yuv.x / 255.0;
    float un = yuv.y / 255.0 - 0.5, vn = yuv.z / 255.0 - 0.5;
    float nu = uCcSat * (un + uCcP.y + (uCcP.w - uCcP.y) * yn);
    float nv = uCcSat * (vn + uCcP.x + (uCcP.z - uCcP.x) * yn);
    yuv.y = clamp((nu + 0.5) * 255.0, 0.0, 255.0);
    yuv.z = clamp((nv + 0.5) * 255.0, 0.0, 255.0);
  }
  if (uSharpSize > 0) {
    // FFmpeg's unsharp: a binomial blur ([1,2,1] or [1,4,6,4,1] each way) of the graded luma.
    float acc = 0.0, wsum = 0.0;
    int r = uSharpSize / 2;
    for (int j = -2; j <= 2; j++) {
      if (abs(j) > r) continue;
      for (int i = -2; i <= 2; i++) {
        if (abs(i) > r) continue;
        float wi = r == 1 ? (i == 0 ? 2.0 : 1.0) : (i == 0 ? 6.0 : abs(i) == 1 ? 4.0 : 1.0);
        float wj = r == 1 ? (j == 0 ? 2.0 : 1.0) : (j == 0 ? 6.0 : abs(j) == 1 ? 4.0 : 1.0);
        acc += lumaAt(vUv + vec2(float(i), float(j)) * uTexel) * wi * wj;
        wsum += wi * wj;
      }
    }
    yuv.x = clamp(yuv.x + (yuv.x - acc / wsum) * uSharpAmount, 0.0, 255.0);
  }
  if (uNoise > 0.0) {
    vec2 p = floor(vUv * uOut);
    yuv += (vec3(hash(p), hash(p + 17.0), hash(p + 41.0)) - 0.5) * uNoise * 1.2;
  }
  if (uVignette > 0.0) {
    vec2 d = (vUv - 0.5) * uOut;
    float dn = length(d) / length(uOut * 0.5);
    float c = cos(uVignette * dn);
    float f = dn > 1.0 ? 0.0 : c * c * c * c;
    yuv.x *= f;
    yuv.yz = (yuv.yz - 127.0) * f + 127.0;
  }
  if (uLetterbox && (vUv.y < 0.085 || vUv.y >= 0.915)) yuv = vec3(16.0, 128.0, 128.0);
  outColor = vec4(toRgb(yuv), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(`Shader: ${gl.getShaderInfoLog(sh)}`);
  return sh;
}

function program(gl: WebGL2RenderingContext, frag: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program: ${gl.getProgramInfoLog(p)}`);
  const cache = new Map<string, WebGLUniformLocation | null>();
  const u = (name: string) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
    return cache.get(name)!;
  };
  return { p, u };
}

/** Thrown when the browser has no WebGL 2 (the editor then plays the last render instead). */
export class NoWebGL extends Error {}

export class Compositor {
  private gl: WebGL2RenderingContext;
  private picture: ReturnType<typeof program>;
  private grade: ReturnType<typeof program>;
  private videoTex: WebGLTexture;
  private brollTex: WebGLTexture;
  private fbo: WebGLFramebuffer;
  private fboTex: WebGLTexture;
  private size = [0, 0];

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new NoWebGL("WebGL 2 is not available");
    this.gl = gl;
    this.picture = program(gl, PICTURE);
    this.grade = program(gl, GRADE);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (mip: boolean) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      return t;
    };
    this.videoTex = tex(false);
    this.brollTex = tex(false);
    this.fboTex = tex(false);
    this.fbo = gl.createFramebuffer()!;
  }

  private resize() {
    const { gl, canvas } = this;
    if (this.size[0] === canvas.width && this.size[1] === canvas.height) return;
    this.size = [canvas.width, canvas.height];
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.fboTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Upload a video frame (with mipmaps when a blur reads coarse levels); false when it has no frame to give yet. */
  private upload(tex: WebGLTexture, video: HTMLVideoElement, mip: boolean): boolean {
    if (video.readyState < 2 || !video.videoWidth) return false;
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return true;
  }

  draw(f: Frame): void {
    const { gl, canvas } = this;
    this.resize();
    const W = canvas.width;
    const H = canvas.height;

    // Pass 1: the picture.
    const P = this.picture;
    gl.useProgram(P.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, W, H);
    const s = f.shot;
    const hasShot = Boolean(s && this.upload(this.videoTex, s.video, Boolean(s.fit) || s.blur[0] > 0 || s.blur[1] > 0));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.uniform1i(P.u("uVideo"), 0);
    gl.uniform1i(P.u("uHasShot"), hasShot ? 1 : 0);
    gl.uniform2f(P.u("uOut"), f.width, f.height);
    if (s && hasShot) {
      gl.uniform4f(P.u("uCrop"), ...s.crop);
      gl.uniform2f(P.u("uFit"), s.fit?.[0] ?? 0, s.fit?.[1] ?? 0);
      gl.uniform2f(P.u("uScale"), ...s.scale);
      gl.uniform2f(P.u("uOffset"), ...s.offset);
      gl.uniform1i(P.u("uStabilize"), s.stabilize ? 1 : 0);
      gl.uniform2f(P.u("uSrcSize"), s.video.videoWidth, s.video.videoHeight);
      const [fr, fg, fb] = s.fade?.color ?? [0, 0, 0];
      gl.uniform4f(P.u("uFade"), fr, fg, fb, s.fade?.amount ?? 0);
      gl.uniform2f(P.u("uBlur"), ...s.blur);
      gl.uniform1i(P.u("uGlitch"), s.glitch ? 1 : 0);
      gl.uniform1f(P.u("uFlash"), s.flash);
    } else {
      gl.uniform4f(P.u("uFade"), 0, 0, 0, 0);
      gl.uniform1f(P.u("uFlash"), 0);
    }
    const b = f.broll;
    const hasBroll = Boolean(b && this.upload(this.brollTex, b.video, false));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.brollTex);
    gl.uniform1i(P.u("uBroll"), 1);
    gl.uniform1i(P.u("uHasBroll"), hasBroll ? 1 : 0);
    if (b && hasBroll) {
      gl.uniform4f(P.u("uBrollRect"), ...b.rect);
      gl.uniform1f(P.u("uBrollZoom"), b.zoom);
      gl.uniform2f(P.u("uBrollSize"), b.video.videoWidth, b.video.videoHeight);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 2: the grade, to the screen.
    const G = this.grade;
    const g = f.grade;
    gl.useProgram(G.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboTex);
    gl.uniform1i(G.u("uPic"), 0);
    // unsharp works on the output's own pixels: its 5x5 neighbourhood is measured at full size.
    gl.uniform2f(G.u("uTexel"), 1 / f.width, 1 / f.height);
    gl.uniform2f(G.u("uOut"), f.width, f.height);
    gl.uniform1i(G.u("uMono"), g.mono ? 1 : 0);
    gl.uniform1i(G.u("uEq"), g.eq ? 1 : 0);
    gl.uniform4f(G.u("uEqP"), g.eq?.contrast ?? 1, g.eq?.brightness ?? 0, g.eq?.saturation ?? 1, g.eq?.gamma ?? 1);
    gl.uniform1i(G.u("uCc"), g.cc ? 1 : 0);
    gl.uniform4f(G.u("uCcP"), g.cc?.rl ?? 0, g.cc?.bl ?? 0, g.cc?.rh ?? 0, g.cc?.bh ?? 0);
    gl.uniform1f(G.u("uCcSat"), g.cc?.saturation ?? 1);
    gl.uniform1i(G.u("uSharpSize"), g.unsharp?.size ?? 0);
    gl.uniform1f(G.u("uSharpAmount"), g.unsharp?.amount ?? 0);
    gl.uniform1f(G.u("uNoise"), g.noise);
    gl.uniform1f(G.u("uVignette"), g.vignette ?? 0);
    gl.uniform1i(G.u("uLetterbox"), f.letterbox ? 1 : 0);
    gl.uniform1f(G.u("uSeed"), (f.n % 997) * 0.618);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  destroy() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
