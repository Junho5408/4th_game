// 전투 리그 전용 그리기 층: 게임 캔버스 위에 겹친 투명 WebGL 캔버스 하나.
// 그림을 격자(메시)로 나눠 꼭짓점을 옮길 수 있어서, 몸을 통째로 돌리는 대신 휘고 굽힐 수 있다.
// 캔버스는 한 번 만들어 계속 다시 쓴다 (브라우저가 허용하는 WebGL 개수가 적다).
import { VIEW_W, VIEW_H, SIDE } from './view.js';

const MESH_VS = `#version 300 es
in vec2 p; in vec2 uv; uniform vec2 shake; out vec2 v;
void main(){ v = uv; vec2 q = (p + shake + vec2(${SIDE}.0, 0.0)) / vec2(${VIEW_W}.0, ${VIEW_H}.0); gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0); }`;
const MESH_FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o; uniform sampler2D t; uniform float alpha; uniform float flash; uniform vec4 eye[2]; uniform bool clipEyes;
void main(){
  vec4 c = texture(t, v);
  if (clipEyes) {
    float d = min(length((v - eye[0].xy) / eye[0].zw), length((v - eye[1].xy) / eye[1].zw));
    c *= 1.0 - smoothstep(0.97, 1.03, d);
  }
  c.rgb = min(c.rgb + c.rgb * flash * 0.35 + vec3(flash * 0.2 * c.a), vec3(c.a));
  o = c * alpha;
}`;
const FX_VS = `#version 300 es
in vec2 p; in vec2 uv; in vec4 color; in vec2 kind; uniform vec2 shake; out vec2 v; out vec4 c; flat out vec2 k;
void main(){ v = uv; c = color; k = kind; vec2 q = (p + shake + vec2(${SIDE}.0, 0.0)) / vec2(${VIEW_W}.0, ${VIEW_H}.0); gl_Position = vec4(q.x * 2.0 - 1.0, 1.0 - q.y * 2.0, 0.0, 1.0); }`;
// kind.x: 모양, kind.y: 1 이면 빛처럼 더하기
const FX_FS = `#version 300 es
precision highp float;
in vec2 v; in vec4 c; flat in vec2 k; out vec4 o;
void main(){
  float r = length(v); float a = 0.0; vec3 col = c.rgb; int s = int(k.x + 0.5);
  if (s == 0) { a = pow(max(0.0, 1.0 - r), 2.0); }                                   // 빛 번짐
  else if (s == 1) { a = smoothstep(0.82, 0.92, r) * smoothstep(1.0, 0.94, r); }        // 고리
  else if (s == 2) { vec2 q = abs(v); a = clamp(0.055 / (q.x * q.y * 6.0 + 0.05) - 0.16, 0.0, 1.0) * smoothstep(1.0, 0.2, r); col = mix(col, vec3(1.0), 0.5 * smoothstep(0.4, 0.0, r)); } // 네 갈래 별빛
  else if (s == 3) { float w = 0.46 * (1.0 - v.x * v.x); a = smoothstep(w, w - 0.12, abs(v.y)); col *= 0.82 + 0.3 * step(0.0, v.y) + 0.0; col = mix(col, col * 0.6, smoothstep(0.07, 0.0, abs(v.y))); } // 잎
  else if (s == 4) { float n = 0.12 * sin(atan(v.y, v.x) * 5.0 + c.r * 20.0); a = smoothstep(1.0, 0.25, r + n * r); col *= 1.0 - 0.18 * v.y; } // 연기
  else if (s == 5) { float e = 1.0 - abs(v.y); a = pow(max(0.0, e), 1.5) * (0.5 + 0.5 * v.x); col = mix(col, vec3(1.0), 0.6 * pow(max(0.0, e), 4.0)); } // 휘두른 자국
  else if (s == 6) { a = smoothstep(1.0, 0.85, abs(v.x) + abs(v.y) * 2.6); col = mix(col, vec3(1.0), 0.45 * step(0.0, -v.y)); } // 조각
  else if (s == 7) { vec2 q = vec2(v.x, v.y); q.x /= mix(0.18, 0.75, smoothstep(-1.0, 0.45, q.y)); float f = q.y > 0.35 ? length(vec2(q.x, (q.y - 0.35) / 0.6)) : abs(q.x);
    a = smoothstep(1.0, 0.72, f) * smoothstep(-1.0, -0.6, q.y); col = mix(col, min(col * 1.25 + vec3(0.1, 0.22, 0.12), vec3(1.0)), smoothstep(0.7, 0.1, f) * smoothstep(-0.5, 0.5, q.y)); } // 불꽃 (위가 뾰족)
  a *= c.a;
  o = vec4(col * a, a * (1.0 - k.y));
}`;

const FX_FLOATS = 10; // p2 uv2 color4 kind2
const MAX_QUADS = 700;

function program(gl, vs, fs, attrs) {
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  });
  attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

class RigGL {
  constructor() {
    this.cv = document.createElement('canvas');
    Object.assign(this.cv.style, { position: 'fixed', left: '0px', top: '0px', pointerEvents: 'none', zIndex: 5, display: 'none' });
    const gl = this.cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 를 쓸 수 없음');
    this.gl = gl;
    this.setup();
    // 그래픽 장치가 초기화되면 (절전 등) 그림을 다시 올린다
    this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.cv.addEventListener('webglcontextrestored', () => { this.setup(); this.lost = false; });
    document.body.appendChild(this.cv);
  }

  setup() {
    const { gl } = this;
    this.textures = new Map();
    this.indices = new Map();
    this.mesh = program(gl, MESH_VS, MESH_FS, ['p', 'uv']);
    this.fx = program(gl, FX_VS, FX_FS, ['p', 'uv', 'color', 'kind']);
    this.u = {};
    ['shake', 'alpha', 'flash', 'eye', 'clipEyes', 't'].forEach((n) => { this.u[n] = gl.getUniformLocation(this.mesh, n); });
    this.fxShake = gl.getUniformLocation(this.fx, 'shake');
    this.posBuf = gl.createBuffer();
    this.uvBuf = gl.createBuffer();
    this.fxBuf = gl.createBuffer();
    this.fxData = new Float32Array(MAX_QUADS * 6 * FX_FLOATS);
    this.fxN = 0;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  begin(w, h, shakeX, shakeY) {
    const { gl, cv } = this;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    this.shake = [shakeX, shakeY];
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  texture(img) {
    const { gl } = this;
    let t = this.textures.get(img);
    if (t) return t;
    t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D); // 줄여 그려도 선이 깨지지 않게
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.textures.set(img, t);
    return t;
  }

  indexBuffer(nx, ny) {
    const { gl } = this;
    const key = `${nx}x${ny}`;
    if (!this.indices.has(key)) {
      const idx = [];
      for (let j = 0; j < ny; j += 1) {
        for (let i = 0; i < nx; i += 1) {
          const a = j * (nx + 1) + i;
          idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      this.indices.set(key, { buf, n: idx.length });
    }
    return this.indices.get(key);
  }

  // grid: { nx, ny, uv, pos } (Grid 참고). eyes: 눈 모양으로 오려 그릴 때 [cx, cy, rx, ry] 두 개 (0~1)
  drawMesh(img, grid, alpha, flash = 0, eyes = null) {
    const { gl, u } = this;
    this.flushFx();
    gl.useProgram(this.mesh);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(img));
    gl.uniform1i(u.t, 0);
    gl.uniform2f(u.shake, this.shake[0], this.shake[1]);
    gl.uniform1f(u.alpha, alpha);
    gl.uniform1f(u.flash, flash);
    gl.uniform1i(u.clipEyes, eyes ? 1 : 0);
    if (eyes) gl.uniform4fv(u.eye, eyes);
    for (let i = 0; i < 4; i += 1) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.pos, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.uv, gl.STREAM_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    const ib = this.indexBuffer(grid.nx, grid.ny);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib.buf);
    gl.drawElements(gl.TRIANGLES, ib.n, gl.UNSIGNED_SHORT, 0);
  }

  // 네 꼭짓점 [x, y, u, v] 로 효과 조각 하나. c: [r, g, b, a] (0~1)
  fxQuad(q, c, kind, add) {
    if (this.fxN >= MAX_QUADS) this.flushFx();
    const d = this.fxData;
    let o = this.fxN * 6 * FX_FLOATS;
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const v = q[i];
      d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = v[3];
      d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = v.length > 4 ? c[3] * v[4] : c[3];
      d[o + 8] = kind; d[o + 9] = add;
      o += FX_FLOATS;
    }
    this.fxN += 1;
  }

  // 가운데 (x, y), 반지름 rx, ry, 기울기 rot(라디안)
  fxSprite(x, y, rx, ry, rot, c, kind, add) {
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    const p = (u, v) => [x + u * rx * cs - v * ry * sn, y + u * rx * sn + v * ry * cs, u, v];
    this.fxQuad([p(-1, -1), p(1, -1), p(-1, 1), p(1, 1)], c, kind, add);
  }

  flushFx() {
    if (!this.fxN) return;
    const { gl } = this;
    gl.useProgram(this.fx);
    gl.uniform2f(this.fxShake, this.shake[0], this.shake[1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.fxData.subarray(0, this.fxN * 6 * FX_FLOATS), gl.STREAM_DRAW);
    [[2, 0], [2, 2], [4, 4], [2, 8]].forEach(([n, at], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, FX_FLOATS * 4, at * 4);
    });
    gl.drawArrays(gl.TRIANGLES, 0, this.fxN * 6);
    this.fxN = 0;
  }
}

// 그림 하나를 nx x ny 칸으로 나눈 격자. place(x, y, out): 그림 좌표 -> 게임 좌표
export class Grid {
  constructor(w, h, nx = 1, ny = 1) {
    Object.assign(this, { w, h, nx, ny });
    const n = (nx + 1) * (ny + 1);
    this.uv = new Float32Array(n * 2);
    this.pos = new Float32Array(n * 2);
    let o = 0;
    for (let j = 0; j <= ny; j += 1) {
      for (let i = 0; i <= nx; i += 1) {
        this.uv[o] = i / nx;
        this.uv[o + 1] = j / ny;
        o += 2;
      }
    }
    this.out = [0, 0];
  }

  warp(place) {
    const { uv, pos, w, h, out } = this;
    for (let i = 0; i < uv.length; i += 2) {
      place(uv[i] * w, uv[i + 1] * h, out);
      pos[i] = out[0];
      pos[i + 1] = out[1];
    }
  }
}

let shared;
// 쓸 수 없으면 null (그때는 예전처럼 한 장짜리 그림을 쓴다)
export function rigGL() {
  if (shared === undefined) {
    try { shared = new RigGL(); } catch (e) { console.warn('전투 리그를 그릴 수 없어요:', e.message); shared = null; }
  }
  return shared;
}
