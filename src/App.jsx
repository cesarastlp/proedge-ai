import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Plus,
  Trash2,
  Clock,
  Filter,
  CheckCircle2,
  X,
  Layers,
  Sparkles,
  Bot,
  RefreshCw,
  Search,
  ArrowRightLeft,
  Cpu,
  ChevronDown,
  BarChart2,
  ArrowUpRight,
  Compass,
  Sliders,
  Shield,
  Calendar,
  Lock,
  User,
  LogOut,
  Eye,
  EyeOff
} from 'lucide-react';

// ============================================================================
// SHADER TRANSITION (LIQUID PURPLE WEBGL2 NAVIER-STOKES TRANSITION - SHARP)
// ============================================================================

const LIQ_VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = corners[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const LIQ_HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 outColor;
`;

const LIQ_FORCE = `${LIQ_HEAD}
uniform sampler2D uVelocity;
uniform vec2 uOrigin;
uniform float uAspect;
uniform float uCells;
uniform float uDt;
uniform float uTime;
uniform float uSeed;
uniform vec2 uFronts;
uniform vec2 uPower;
uniform float uStir;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float soft(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec2 curl(vec2 p) {
  float e = 0.02;
  float a = soft(p + vec2(0.0, e)) - soft(p - vec2(0.0, e));
  float b = soft(p + vec2(e, 0.0)) - soft(p - vec2(e, 0.0));
  return vec2(a, -b) / (2.0 * e);
}

float pick(float n) {
  return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453);
}

void main() {
  vec2 p = vUv * vec2(uAspect, 1.0);
  vec2 force = curl(p * 1.3 + vec2(uSeed * 7.3, uTime * 0.3)) * uStir;
  force += curl(p * 2.6 + vec2(-uTime * 0.4, uSeed * 3.1)) * uStir * 0.4;
  for (int ring = 0; ring < 2; ring++) {
    float front = ring == 0 ? uFronts.x : uFronts.y;
    float strength = ring == 0 ? uPower.x : uPower.y;
    float shift = float(ring) * 17.0;
    for (int i = 0; i < 6; i++) {
      float fi = float(i) + shift;
      float angle = (float(i) + pick(fi) * 0.6) / 6.0 * 6.2832 + uSeed * 2.4 + shift;
      vec2 dir = vec2(cos(angle), sin(angle));
      float power = (0.5 + pick(fi + 9.0)) * (i % 2 == 0 ? 1.0 : -0.75);
      vec2 push = dir + vec2(-dir.y, dir.x) * (pick(fi + 21.0) - 0.5) * 0.9;
      float width = 0.11 + front * 0.22;
      vec2 away = p - (uOrigin + dir * front * 0.75);
      force += push * power * strength * exp(-dot(away, away) / (width * width));
    }
  }
  vec2 velocity = texture(uVelocity, vUv).xy + force * uCells * uDt;
  outColor = vec4(velocity, 0.0, 1.0);
}`;

const LIQ_DIVERGENCE = `${LIQ_HEAD}
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float l = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
  float b = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
  float t = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
  outColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const LIQ_OPEN = `
float pressureAt(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture(uPressure, uv).x;
}`;

const LIQ_PRESSURE = `${LIQ_HEAD}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
${LIQ_OPEN}
void main() {
  float l = pressureAt(vUv - vec2(uTexel.x, 0.0));
  float r = pressureAt(vUv + vec2(uTexel.x, 0.0));
  float b = pressureAt(vUv - vec2(0.0, uTexel.y));
  float t = pressureAt(vUv + vec2(0.0, uTexel.y));
  outColor = vec4((l + r + b + t - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

const LIQ_GRADIENT = `${LIQ_HEAD}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
${LIQ_OPEN}
void main() {
  float l = pressureAt(vUv - vec2(uTexel.x, 0.0));
  float r = pressureAt(vUv + vec2(uTexel.x, 0.0));
  float b = pressureAt(vUv - vec2(0.0, uTexel.y));
  float t = pressureAt(vUv + vec2(0.0, uTexel.y));
  outColor = vec4(texture(uVelocity, vUv).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
}`;

const LIQ_SCALE = `${LIQ_HEAD}
uniform sampler2D uSource;
uniform float uScale;
void main() {
  outColor = texture(uSource, vUv) * uScale;
}`;

const LIQ_ADVECT = `${LIQ_HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uDt;
uniform float uKeep;
uniform float uCarry;
uniform float uBlend;
void main() {
  vec2 velocity = texture(uVelocity, vUv).xy;
  vec2 at = vUv - velocity * uTexel * uDt;
  vec2 value = texture(uSource, at).xy;
  vec2 around = texture(uSource, at + vec2(uTexel.x, 0.0)).xy + texture(uSource, at - vec2(uTexel.x, 0.0)).xy;
  around += texture(uSource, at + vec2(0.0, uTexel.y)).xy + texture(uSource, at - vec2(0.0, uTexel.y)).xy;
  value = mix(value, around * 0.25, uBlend);
  outColor = vec4((value + velocity * uCarry) * uKeep, 0.0, 1.0);
}`;

const LIQ_SPAN = 1.4;
const LIQ_TICK = 1 / 240;

function createLiquid(gl) {
  if (
    !gl.getExtension('EXT_color_buffer_float') &&
    !gl.getExtension('EXT_color_buffer_half_float')
  ) {
    return null;
  }

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vertex = compile(gl.VERTEX_SHADER, LIQ_VERTEX);
  const programs = [];
  const make = (source) => {
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    programs.push(program);
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program, uniforms };
  };
  const P = {
    force: make(LIQ_FORCE),
    divergence: make(LIQ_DIVERGENCE),
    pressure: make(LIQ_PRESSURE),
    gradient: make(LIQ_GRADIENT),
    scale: make(LIQ_SCALE),
    advect: make(LIQ_ADVECT)
  };
  if (Object.values(P).some((item) => !item)) return null;

  const targets = [];
  const target = (width, height, internal, format) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, gl.HALF_FLOAT, null);
    const buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const item = { texture, buffer, width, height };
    targets.push(item);
    return ok ? item : null;
  };
  const pair = (width, height, internal, format) => {
    const a = target(width, height, internal, format);
    const b = target(width, height, internal, format);
    if (!a || !b) return null;
    const item = {
      read: a,
      write: b,
      swap: () => {
        const hold = item.read;
        item.read = item.write;
        item.write = hold;
      }
    };
    return item;
  };

  let field = null;
  let failed = false;
  const scene = {
    origin: [0.5, 0.5],
    aspect: 1,
    cells: 128,
    phase: -1,
    elapsed: 0,
    debt: 0,
    time: 0,
    seed: 1
  };

  const release = () => {
    targets.forEach((item) => {
      gl.deleteTexture(item.texture);
      gl.deleteFramebuffer(item.buffer);
    });
    targets.length = 0;
    field = null;
  };

  const allocate = (aspect) => {
    const cells = 128 / Math.min(1, aspect);
    const vw = Math.max(8, Math.round(cells * aspect));
    const vh = Math.max(8, Math.round(cells));
    if (field && field.velocity.read.width === vw && field.velocity.read.height === vh) return;
    release();
    const velocity = pair(vw, vh, gl.RG16F, gl.RG);
    const pressure = pair(vw, vh, gl.R16F, gl.RED);
    const divergence = target(vw, vh, gl.R16F, gl.RED);
    const warp = pair(vw * 2, vh * 2, gl.RG16F, gl.RG);
    if (!velocity || !pressure || !divergence || !warp) {
      release();
      failed = true;
      return;
    }
    field = { velocity, pressure, divergence, warp };
    scene.cells = cells;
  };

  const run = (item, values, output) => {
    gl.useProgram(item.program);
    let unit = 0;
    Object.entries(values).forEach(([name, value]) => {
      const location = item.uniforms[name];
      if (!location) return;
      if (typeof value === 'number') gl.uniform1f(location, value);
      else if (Array.isArray(value)) {
        if (value.length === 2) gl.uniform2f(location, value[0], value[1]);
        else gl.uniform4f(location, value[0], value[1], value[2], value[3]);
      } else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value);
        gl.uniform1i(location, unit);
        unit += 1;
      }
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, output.buffer);
    gl.viewport(0, 0, output.width, output.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const clear = (item) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, item.buffer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  const begin = (origin, aspect) => {
    if (failed) return;
    allocate(aspect);
    if (!field) return;
    scene.origin = [origin[0] * aspect, 1 - origin[1]];
    scene.aspect = aspect;
    scene.phase = -1;
    scene.elapsed = 0;
    scene.debt = 0;
    scene.seed = (scene.seed * 1.618 + 0.37) % 7;
    [
      field.velocity.read,
      field.velocity.write,
      field.pressure.read,
      field.pressure.write,
      field.warp.read,
      field.warp.write
    ].forEach(clear);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const step = (phase, elapsed, lead, trail, reach) => {
    if (!field || !P.force || !P.divergence || !P.pressure || !P.gradient || !P.scale || !P.advect)
      return;
    if (phase !== scene.phase) {
      scene.phase = phase;
      scene.elapsed = 0;
    }
    scene.debt += Math.min(0.06, Math.max(0, elapsed - scene.elapsed) * LIQ_SPAN);
    scene.elapsed = elapsed;
    const count = Math.min(8, Math.floor(scene.debt / LIQ_TICK));
    if (count < 1) return;
    const dt = scene.debt / count;
    scene.debt = 0;
    const push = (front) =>
      2.6 * Math.min(1, front / 0.04) * Math.min(1, Math.max(0, (reach * 0.85 - front) / 0.2));
    const vt = [1 / field.velocity.read.width, 1 / field.velocity.read.height];

    for (let n = 0; n < count; n++) {
      scene.time += dt;
      run(
        P.force,
        {
          uVelocity: field.velocity.read.texture,
          uOrigin: scene.origin,
          uAspect: scene.aspect,
          uCells: scene.cells,
          uDt: dt,
          uTime: scene.time,
          uSeed: scene.seed + phase * 1.7,
          uFronts: [lead, trail],
          uPower: [push(lead), push(trail)],
          uStir: 1.2
        },
        field.velocity.write
      );
      field.velocity.swap();
      run(P.divergence, { uVelocity: field.velocity.read.texture, uTexel: vt }, field.divergence);
      run(P.scale, { uSource: field.pressure.read.texture, uScale: 0.8 }, field.pressure.write);
      field.pressure.swap();
      for (let i = 0; i < 22; i++) {
        run(
          P.pressure,
          {
            uPressure: field.pressure.read.texture,
            uDivergence: field.divergence.texture,
            uTexel: vt
          },
          field.pressure.write
        );
        field.pressure.swap();
      }
      run(
        P.gradient,
        {
          uPressure: field.pressure.read.texture,
          uVelocity: field.velocity.read.texture,
          uTexel: vt
        },
        field.velocity.write
      );
      field.velocity.swap();
      run(
        P.advect,
        {
          uVelocity: field.velocity.read.texture,
          uSource: field.velocity.read.texture,
          uTexel: vt,
          uDt: dt,
          uKeep: Math.exp(-0.9 * dt),
          uCarry: 0,
          uBlend: 0.25
        },
        field.velocity.write
      );
      field.velocity.swap();
      run(
        P.advect,
        {
          uVelocity: field.velocity.read.texture,
          uSource: field.warp.read.texture,
          uTexel: vt,
          uDt: dt,
          uKeep: Math.exp(-1.6 * dt),
          uCarry: (dt / scene.cells) * 0.6,
          uBlend: 0.4
        },
        field.warp.write
      );
      field.warp.swap();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  return {
    begin,
    step,
    warp: () => (field ? field.warp.read.texture : null),
    ready: () => !failed && !!field,
    dispose: () => {
      release();
      programs.forEach((program) => gl.deleteProgram(program));
    }
  };
}

const TRANSITION_VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const LOBE = 0.32;
const RUSH = 1.7;

const TRANSITION_FRAGMENT = `#version 300 es
precision highp float;
const float LOBE = ${LOBE.toFixed(3)};
const float RUSH = ${RUSH.toFixed(3)};
out vec4 outColor;
uniform vec2 uRes;
uniform float uQ;
uniform float uT;
uniform float uPhase;
uniform vec2 uOrigin;
uniform float uDir;
uniform vec3 uA;
uniform vec3 uB;
uniform float uTime;
uniform int uEffect;
uniform float uLag;
uniform float uSoft;
uniform sampler2D uImage;
uniform int uFill;
uniform float uPixel;
uniform vec2 uImageScale;
uniform sampler2D uWarp;
uniform int uSim;

vec2 carried(vec2 uv) {
  vec2 shift = texture(uWarp, vec2(uv.x, 1.0 - uv.y)).xy;
  float size = max(length(shift), 1e-5);
  shift *= LOBE * tanh(size / LOBE) / size;
  return vec2(shift.x, -shift.y);
}

float field(vec2 uv, float q, float reveal, float layer) {
  float aspect = uRes.x / uRes.y;
  vec2 o = uOrigin;
  vec2 rel = vec2((uv.x - o.x) * aspect, uv.y - o.y);
  float d = length(rel);
  float far = length(vec2(max(o.x, 1.0 - o.x) * aspect, max(o.y, 1.0 - o.y)));
  if (uEffect == 0) {
    float lobe = LOBE;
    float body;
    if (uSim == 1) {
      body = q * (far + lobe + 0.05) - length(rel - carried(uv)) - 0.004;
    } else {
      body = q * (far + lobe + 0.05) - d - 0.004;
    }
    return reveal < 0.5 ? body : -body;
  }
  return 0.0;
}

float coverage(float f, float q, float stretch) {
  float w = max(fwidth(f), 1e-5) * 0.45 * stretch;
  return smoothstep(-w, w, f);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = vec2(frag.x / uRes.x, 1.0 - frag.y / uRes.y);
  float px = uRes.y * uPixel;
  float lag = uLag;
  float ta = uPhase < 0.5 ? uT / (1.0 - lag * 0.4) : (uT - lag * 0.6) / (1.0 - lag * 0.6);
  float tb = uPhase < 0.5 ? (uT - lag) / (1.0 - lag) : uT / (1.0 - lag);
  float qa = pow(clamp(ta, 0.0, 1.0), RUSH);
  float qb = pow(clamp(tb, 0.0, 1.0), RUSH);

  float fa = field(uv, qa, uPhase, 0.0);
  float fb = field(uv, qb, uPhase, 1.0);
  float sa = 1.0;
  float sb = 1.0;
  if (uSim == 1 && uEffect == 0) {
    sa = clamp(length(vec2(dFdx(fa), dFdy(fa))) * uRes.y, 0.25, 4.0);
    sb = clamp(length(vec2(dFdx(fb), dFdy(fb))) * uRes.y, 0.25, 4.0);
  }
  float ca = coverage(fa, qa, sa);
  float cb = coverage(fb, qb, sb);
  float da = fa / sa;
  float moving = step(0.001, qa) * step(qa, 0.999);
  float rim = exp(-pow(da * px / 0.85, 2.0)) * 0.36 * moving;

  vec3 a = mix(uA, vec3(0.96, 0.9, 1.0), rim);
  vec3 b = uB;

  vec3 col = a * ca * (1.0 - cb) + b * cb;
  float alpha = ca * (1.0 - cb) + cb;

  col = clamp(col, 0.0, 1.0);
  outColor = vec4(min(col, vec3(alpha)), alpha);
}`;

const easeTransition = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
const nextAnimFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

function ShaderTransitionOverlay({
  controllerRef,
  contentRef,
  colors = ['#a855f7', '#2b1650'],
  duration = 1.25,
  layerDelay = 0.28,
  softness = 0,
  depth = 0.35
}) {
  const canvasRef = useRef(null);
  const live = useRef({ colors, duration, layerDelay, softness, depth });
  live.current = { colors, duration, layerDelay, softness, depth };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      controllerRef.current = {
        run: async (update) => {
          await update();
        }
      };
      return undefined;
    }

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, TRANSITION_VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, TRANSITION_FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;

    gl.useProgram(program);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const names = [
      'uRes',
      'uQ',
      'uT',
      'uPhase',
      'uOrigin',
      'uDir',
      'uA',
      'uB',
      'uTime',
      'uEffect',
      'uLag',
      'uSoft',
      'uImage',
      'uFill',
      'uPixel',
      'uImageScale',
      'uWarp',
      'uSim'
    ];
    const u = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));

    let busy = false;
    let width = window.innerWidth || 1;
    let height = window.innerHeight || 1;
    const start = performance.now();
    const state = { origin: [0.5, 0.5], dir: 1, effect: 0, sim: false };
    let liquid = undefined;
    let disposed = false;

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    };

    const draw = (q, phase, t) => {
      const l = live.current;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(program);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uQ, q);
      gl.uniform1f(u.uT, t);
      gl.uniform1f(u.uPhase, phase);
      gl.uniform2f(u.uOrigin, state.origin[0], state.origin[1]);
      gl.uniform1f(u.uDir, state.dir);
      gl.uniform3fv(u.uA, hexToRgb(l.colors[0]));
      gl.uniform3fv(u.uB, hexToRgb(l.colors[1]));
      gl.uniform1f(u.uTime, (performance.now() - start) / 1000);
      gl.uniform1i(u.uEffect, 0);
      gl.uniform1f(u.uLag, Math.min(0.6, Math.max(0, l.layerDelay)));
      gl.uniform1f(u.uSoft, 0);
      gl.uniform1f(u.uPixel, 1 / Math.min(2, window.devicePixelRatio || 1));
      gl.uniform1i(u.uFill, 0);
      const sim = state.sim && liquid ? liquid : null;
      gl.uniform1i(u.uSim, sim ? 1 : 0);
      if (sim) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, sim.warp());
        gl.uniform1i(u.uWarp, 1);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const animate = (phase, seconds, each) =>
      new Promise((resolve) => {
        const began = performance.now();
        const tick = (now) => {
          if (disposed) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - began) / 1000 / seconds);
          each?.(t, easeTransition(t));
          draw(easeTransition(t), phase, t);
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        };
        requestAnimationFrame(tick);
      });

    const originOf = (origin) => {
      if (!origin) return [0.5, 0.12];
      let x = width * 0.5;
      let y = height * 0.12;
      if (origin instanceof Element) {
        const r = origin.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      } else if (typeof origin.clientX === 'number') {
        x = origin.clientX;
        y = origin.clientY;
      }
      return [
        Math.min(1, Math.max(0, x / width)),
        Math.min(1, Math.max(0, y / height))
      ];
    };

    controllerRef.current = {
      run: async (update, options = {}) => {
        if (busy) return;
        if (reduce) {
          await update();
          return;
        }
        busy = true;
        resize();
        state.origin = originOf(options.origin);
        state.dir = options.direction === 'back' ? -1 : 1;
        const total = Math.max(0.5, live.current.duration);
        const hold = Math.min(0.12, total * 0.08);
        const half = (total - hold) / 2;
        const content = contentRef?.current;
        const depthVal = live.current.depth;

        state.sim = false;
        if (liquid === undefined) liquid = createLiquid(gl);
        if (liquid) {
          liquid.begin([state.origin[0], state.origin[1]], width / height);
          state.sim = liquid.ready();
        }
        const flowing = state.sim && liquid ? liquid : null;
        const lag = Math.min(0.6, Math.max(0, live.current.layerDelay));
        const [ox, oy] = state.origin;
        const reach =
          Math.hypot(Math.max(ox, 1 - ox) * (width / height), Math.max(oy, 1 - oy)) + LOBE + 0.05;
        const front = (t) => Math.pow(Math.min(1, Math.max(0, t)), RUSH) * reach;
        const pour = (phase) =>
          flowing
            ? (t) => {
                const first = front(t / (1 - lag * (phase === 0 ? 0.4 : 1)));
                const second = front(
                  phase === 0 ? (t - lag) / (1 - lag) : (t - lag * 0.6) / (1 - lag * 0.6)
                );
                flowing.step(phase, t, first, second, reach);
              }
            : undefined;

        canvas.style.visibility = 'visible';
        if (content && depthVal > 0) {
          content.style.transition = `transform ${half}s cubic-bezier(0.6, 0, 0.4, 1)`;
          content.style.transform = `scale(${1 - 0.02 * depthVal})`;
          content.style.filter = 'none';
        }

        await animate(0, half, pour(0));

        if (content && depthVal > 0) {
          content.style.transition = 'none';
          content.style.transform = `scale(${1 + 0.02 * depthVal})`;
          content.style.filter = 'none';
        }

        await update();
        window.scrollTo({ top: 0, behavior: 'instant' });

        const held = performance.now();
        await nextAnimFrame();
        await nextAnimFrame();
        const rest = hold - (performance.now() - held) / 1000;
        if (rest > 0) await new Promise((resolve) => window.setTimeout(resolve, rest * 1000));

        if (content && depthVal > 0) {
          content.getBoundingClientRect();
          content.style.transition = `transform ${half * 1.1}s cubic-bezier(0.2, 0.7, 0.2, 1)`;
          content.style.transform = 'scale(1)';
          content.style.filter = 'none';
        }

        await animate(1, half, pour(1));

        canvas.style.visibility = 'hidden';
        state.sim = false;
        if (content) {
          content.style.transition = '';
          content.style.transform = '';
          content.style.filter = 'none';
        }
        busy = false;
      }
    };

    window.addEventListener('resize', resize);
    resize();

    return () => {
      disposed = true;
      liquid?.dispose();
      window.removeEventListener('resize', resize);
      controllerRef.current = null;
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, [controllerRef, contentRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none invisible fixed inset-0 z-50 block h-full w-full"
    />
  );
}

// ============================================================================
// REACT BITS INSPIRED INTERACTION COMPONENTS (Spring Click, Ripple, Spotlight)
// ============================================================================

const ETHER_VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

const ETHER_FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uClock;
uniform float uIntro;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uScale;
uniform float uWarp;
uniform int uDetail;
uniform float uBands;
uniform float uAngle;
uniform float uSheen;
uniform float uSoft;
uniform float uGrain;
uniform vec3 uMouse;
uniform vec2 uDrag;

float hash(uvec3 v) {
  uint h = v.x * 1664525u + v.y * 1013904223u + v.z * 2654435761u;
  h ^= h >> 16;
  h *= 0x7feb352du;
  h ^= h >> 15;
  h *= 0x846ca68bu;
  h ^= h >> 16;
  return float(h) / 4294967295.0;
}

vec2 sineWarp(vec2 p, float t, float amount) {
  float a = 1.35 * amount;
  for (int i = 0; i < 8; i++) {
    if (i >= uDetail) break;
    float phase = float(i) * 1.618;
    p.x += a * sin(p.y * 1.25 + t * 0.16 + phase * 2.39);
    p.y += a * cos(p.x * 1.85 + t * 0.12 + phase * 1.73);
    a *= 0.52;
  }
  return p;
}

float band(float lo, float hi, float x) {
  float c = (lo + hi) * 0.5;
  float w = (hi - lo) * 0.5 * uSoft;
  return smoothstep(c - w, c + w + 1e-4, x);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  vec2 st = uv - 0.5;
  st.x *= uRes.x / uRes.y;

  vec2 toMouse = st - uMouse.xy;
  float pull = exp(-dot(toMouse, toMouse) / 0.07) * uMouse.z;
  st -= uDrag * pull;

  float ca = cos(uAngle);
  float sa = sin(uAngle);
  st = mat2(ca, sa, -sa, ca) * st;
  st *= 2.2 / max(uScale, 0.05);

  float reveal = uIntro * uIntro * (3.0 - 2.0 * uIntro);
  vec2 wp = sineWarp(st, uTime, uWarp * mix(0.35, 1.0, reveal));

  float m1 = sin((wp.x * 1.55 + wp.y * 0.95) * uBands) * 0.5 + 0.5;
  float m2 = sin((wp.x * 0.85 - wp.y * 1.35) * uBands + uTime * 0.08) * 0.5 + 0.5;
  float pattern = mix(m1, m2, 0.12);

  vec3 color = uC0;
  color = mix(color, uC1, band(0.08, 0.52, pattern));
  color = mix(color, uC2, band(0.6, 0.86, pattern));
  color = mix(color, uC3, band(0.84, 0.97, pattern));

  float sheenWave = sin(wp.x * 0.22 + wp.y * 0.12 - uTime * 0.4) * 0.5 + 0.5;
  float sheen = pow(sheenWave, 8.0) * uSheen;
  float low = 1.0 - smoothstep(0.5, 0.66, pattern);
  color += uC2 * 0.22 * sheen * low;
  color += uC3 * 0.38 * sheen * (1.0 - low);

  color = mix(uC0, color, reveal);

  uvec2 cell = uvec2(floor(frag / (1.6 * uDpr)));
  uint seed = uint(mod(floor(uClock * 24.0), 4096.0));
  float raw = (hash(uvec3(cell, seed)) + hash(uvec3(cell + uvec2(7919u, 104729u), seed + 4099u))) * 0.5;
  float g = smoothstep(0.2, 0.8, raw) - 0.5;
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color += g * luma * (1.0 - luma) * 4.0 * 0.18 * uGrain;

  outColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

function hexToRgb(hex) {
  const value = (hex || '#120f17').replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value;
  const n = parseInt(full.slice(0, 6), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function EtherFabric({
  colors = ['#120f17', '#2b1650', '#a855f7', '#f0e1ff'],
  speed = 0.5,
  scale = 1.15,
  warp = 1,
  detail = 6,
  bands = 0.9,
  angle = 25,
  sheen = 0.8,
  softness = 1,
  grain = 0.5,
  mouseInfluence = 0.6,
  intro = true,
  className = ''
}) {
  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const live = useRef({
    colors,
    speed,
    scale,
    warp,
    detail,
    bands,
    angle,
    sheen,
    softness,
    grain,
    mouseInfluence
  });

  live.current = {
    colors,
    speed,
    scale,
    warp,
    detail,
    bands,
    angle,
    sheen,
    softness,
    grain,
    mouseInfluence
  };

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return undefined;

    let gl = null;
    try {
      gl = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch {
      gl = null;
    }
    if (!gl) return undefined;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };

    const program = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, ETHER_VERTEX);
    const fs = compile(gl.FRAGMENT_SHADER, ETHER_FRAGMENT);
    if (!program || !vs || !fs) return undefined;

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;

    gl.useProgram(program);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const names = [
      'uRes',
      'uDpr',
      'uTime',
      'uClock',
      'uIntro',
      'uC0',
      'uC1',
      'uC2',
      'uC3',
      'uScale',
      'uWarp',
      'uDetail',
      'uBands',
      'uAngle',
      'uSheen',
      'uSoft',
      'uGrain',
      'uMouse',
      'uDrag'
    ];
    const u = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));

    let width = 1;
    let height = 1;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let time = 0;
    let clock = 0;
    let introT = intro && !reduce ? 0 : 1;
    let visible = true;
    const mouse = {
      x: 0,
      y: 0,
      strength: 0,
      target: 0,
      dx: 0,
      dy: 0,
      lastX: 0,
      lastY: 0,
      has: false
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      const s = live.current;
      const palette =
        s.colors && s.colors.length >= 4
          ? s.colors
          : ['#120f17', '#2b1650', '#a855f7', '#f0e1ff'];
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uClock, clock);
      gl.uniform1f(u.uIntro, introT);
      gl.uniform3fv(u.uC0, hexToRgb(palette[0]));
      gl.uniform3fv(u.uC1, hexToRgb(palette[1]));
      gl.uniform3fv(u.uC2, hexToRgb(palette[2]));
      gl.uniform3fv(u.uC3, hexToRgb(palette[3]));
      gl.uniform1f(u.uScale, s.scale);
      gl.uniform1f(u.uWarp, Math.max(0, s.warp));
      gl.uniform1i(u.uDetail, Math.max(1, Math.min(8, Math.round(s.detail))));
      gl.uniform1f(u.uBands, Math.max(0.05, s.bands));
      gl.uniform1f(u.uAngle, (s.angle * Math.PI) / 180);
      gl.uniform1f(u.uSheen, Math.max(0, s.sheen));
      gl.uniform1f(u.uSoft, Math.max(0.05, s.softness));
      gl.uniform1f(u.uGrain, Math.max(0, s.grain));
      gl.uniform3f(u.uMouse, mouse.x, mouse.y, mouse.strength * Math.max(0, s.mouseInfluence));
      gl.uniform2f(u.uDrag, mouse.dx, mouse.dy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now) => {
      raf = 0;
      if (!visible) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      clock += dt;
      if (!reduce) time += dt * live.current.speed;
      if (introT < 1) introT = Math.min(1, introT + dt / 2.2);
      mouse.strength += (mouse.target - mouse.strength) * (1 - Math.exp(-dt * 3));
      const decay = Math.exp(-dt * 2.2);
      mouse.dx *= decay;
      mouse.dy *= decay;
      draw();
      raf = requestAnimationFrame(loop);
    };

    const start = () => {
      if (!raf && visible) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    };

    const onMove = (event) => {
      const rect = host.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * (rect.width / rect.height);
      const y = 0.5 - (event.clientY - rect.top) / rect.height;
      if (inside && mouse.has) {
        mouse.dx = Math.max(-0.6, Math.min(0.6, mouse.dx + (x - mouse.lastX) * 0.9));
        mouse.dy = Math.max(-0.6, Math.min(0.6, mouse.dy + (y - mouse.lastY) * 0.9));
      }
      mouse.lastX = x;
      mouse.lastY = y;
      mouse.has = inside;
      mouse.x = x;
      mouse.y = y;
      mouse.target = inside ? 1 : 0;
    };

    const onLeave = () => {
      mouse.target = 0;
      mouse.has = false;
    };

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            resize();
            draw();
          })
        : null;
    if (observer) observer.observe(host);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            if (visible) start();
          })
        : null;
    if (io) io.observe(host);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    resize();
    start();

    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      if (io) io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (vao) gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, [intro]);

  return (
    <div ref={hostRef} className={`relative h-full w-full overflow-hidden ${className}`.trim()}>
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
}

function ScrollProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
      setProgress(pct);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[#120f17] pointer-events-none"
    >
      <div
        style={{
          width: `${progress}%`,
          transition: 'width 130ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        className="h-full bg-gradient-to-r from-[#2b1650] via-[#a855f7] to-[#f0e1ff]"
      />
    </div>
  );
}

function ReactBitsButton({
  children,
  onClick,
  className = '',
  disabled = false,
  type = 'button',
  rippleColor = 'rgba(240, 225, 255, 0.34)',
  shimmer = false,
  title
}) {
  const [ripples, setRipples] = useState([]);
  const [isPressed, setIsPressed] = useState(false);
  const btnRef = useRef(null);

  const spawnRipple = (clientX, clientY) => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.15;
    const x = (clientX ?? rect.left + rect.width / 2) - rect.left - size / 2;
    const y = (clientY ?? rect.top + rect.height / 2) - rect.top - size / 2;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    setRipples((prev) => [...prev.slice(-4), { id, x, y, size }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 680);
  };

  const handlePointerDown = (e) => {
    if (disabled) return;
    setIsPressed(true);
    spawnRipple(e.clientX, e.clientY);
  };

  const handlePointerUp = () => setIsPressed(false);

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      setIsPressed(true);
      spawnRipple(undefined, undefined);
    }
  };

  const handleKeyUp = () => setIsPressed(false);

  return (
    <button
      ref={btnRef}
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      style={{
        transform: isPressed && !disabled ? 'translateY(1px)' : undefined,
        transition:
          'background-color 220ms ease, border-color 220ms ease, box-shadow 260ms ease'
      }}
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden select-none cursor-pointer ${className}`}
    >
      {shimmer && !disabled && (
        <span
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(115deg, transparent 22%, rgba(240,225,255,0.34) 50%, transparent 78%)',
            animation: 'rbShimmerSweep 3.2s cubic-bezier(0.22, 1, 0.36, 1) infinite'
          }}
          className="pointer-events-none absolute inset-0 w-[180%] -translate-x-full"
        />
      )}
      {ripples.map((rp) => (
        <span
          key={rp.id}
          aria-hidden="true"
          style={{
            left: `${rp.x}px`,
            top: `${rp.y}px`,
            width: `${rp.size}px`,
            height: `${rp.size}px`,
            backgroundColor: rippleColor,
            animation: 'rbRippleExpand 680ms cubic-bezier(0.22, 1, 0.36, 1) forwards'
          }}
          className="pointer-events-none absolute rounded-full"
        />
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(168, 85, 247, 0.22)'
}) {
  const cardRef = useRef(null);
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });
  const [clickedPulse, setClickedPulse] = useState(false);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpot({ x, y, active: true });
  };

  const handleMouseLeave = () => {
    setSpot((prev) => ({ ...prev, active: false }));
  };

  const handleMouseDown = () => {
    setClickedPulse(true);
    window.setTimeout(() => setClickedPulse(false), 200);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      style={{
        transform: clickedPulse
          ? 'translateY(-2px)'
          : spot.active
          ? 'translateY(-4px)'
          : 'translateY(0px)',
        transition:
          'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), border-color 260ms ease, box-shadow 300ms ease'
      }}
      className={`relative overflow-hidden rounded-3xl ${className}`}
    >
      <div
        aria-hidden="true"
        style={{
          opacity: spot.active ? 1 : 0,
          background: `radial-gradient(560px circle at ${spot.x}% ${spot.y}%, ${spotlightColor}, rgba(240, 225, 255, 0.05) 45%, transparent 72%)`,
          transition: 'opacity 300ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        className="pointer-events-none absolute inset-0 z-0"
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

// ============================================================================
// UTILITÁRIOS DE DATA & JORNADA NOTURNA (WET)
// ============================================================================

function getTodayISOLisbon() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Lisbon',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback abaixo
  }
  return new Date().toISOString().slice(0, 10);
}

function getNextDateISO(dateISO) {
  if (!dateISO) return '';
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

function formatDatePT(dateISO) {
  if (!dateISO) return '';
  const [, m, d] = dateISO.split('-');
  return `${d}/${m}`;
}

function formatFullDatePT(dateISO) {
  if (!dateISO) return '';
  const [y, m, d] = dateISO.split('-');
  return `${d}/${m}/${y}`;
}

function getDateSearchContext(dateISO) {
  if (!dateISO) return { ptLong: '', enLong: '', weekdayPT: '', weekdayEN: '' };
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const ptLong = new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(dt);
  const enLong = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }).format(dt);
  const weekdayPT = new Intl.DateTimeFormat('pt-PT', {
    timeZone: 'UTC',
    weekday: 'long'
  }).format(dt);
  const weekdayEN = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long'
  }).format(dt);
  return { ptLong, enLong, weekdayPT, weekdayEN };
}

// ============================================================================
// JOGOS INICIAIS DE REFERÊNCIA
// ============================================================================

const INITIAL_AI_GAMES = [
  {
    id: 'ucl-arsenal-madrid',
    sport: 'Futebol',
    competition: 'UEFA Champions League • Jornada 6',
    time: '20:00 (09/12)',
    match: 'Arsenal vs Real Madrid',
    marketCategory: 'Golos / Pontos',
    selection: 'Ambas Marcam — Sim',
    odd: 1.62,
    modelProb: 78,
    safeSelection: 'Mais de 1.5 Golos (Total)',
    safeOdd: 1.24,
    safeProb: 90,
    statsBullets: [
      'Duelo entre equipas invictas na fase de liga (Real Madrid com 15 pts e Arsenal com 11 pts).',
      'Arsenal marcou em 100% dos encontros no Emirates esta época; Real Madrid apresenta transição ofensiva letal.',
      'Média combinada superior a 3.3 xG por encontro nos últimos cinco jogos europeus.'
    ],
    keyTags: ['Invictos UCL', 'xG Elevado'],
    aiVerdict: 'Confronto direto pelo Top 8 com enorme poder de fogo de ambos os lados.',
    verifiedSource: 'uefa.com'
  },
  {
    id: 'ucl-liverpool-porto',
    sport: 'Futebol',
    competition: 'UEFA Champions League • Jornada 6',
    time: '20:00 (09/12)',
    match: 'Liverpool vs FC Porto',
    marketCategory: 'Golos / Pontos',
    selection: 'Ambas Marcam — Sim',
    odd: 1.72,
    modelProb: 74,
    safeSelection: 'Liverpool ou Empate & +1.5 Golos',
    safeOdd: 1.32,
    safeProb: 85,
    statsBullets: [
      'Liverpool mantém forte volume ofensivo em Anfield mas pode apresentar rotação parcial no onze.',
      'FC Porto chega competitivo, com transições rápidas e eficácia nas bolas paradas.',
      'Histórico de ritmo intenso em Anfield favorece espaços para contra-ataques.'
    ],
    keyTags: ['Anfield', 'Transições Rápidas'],
    aiVerdict: 'O FC Porto tem argumentos para explorar eventual rotação defensiva do Liverpool.',
    verifiedSource: 'uefa.com'
  },
  {
    id: 'ucl-dortmund-inter',
    sport: 'Futebol',
    competition: 'UEFA Champions League • Jornada 6',
    time: '20:00 (09/12)',
    match: 'Borussia Dortmund vs Inter de Milão',
    marketCategory: 'Golos / Pontos',
    selection: 'Ambas Marcam — Sim',
    odd: 1.55,
    modelProb: 79,
    safeSelection: 'Dortmund ou Empate (1X)',
    safeOdd: 1.44,
    safeProb: 78,
    statsBullets: [
      'Inter viaja com baixas relevantes na linha defensiva (Bastoni e Carlos Augusto ausentes).',
      'Dortmund marca em mais de 90% dos jogos no Signal Iduna Park sob forte pressão inicial.',
      'Confronto direto pela parte alta da tabela da fase de liga.'
    ],
    keyTags: ['Baixas Defesa Inter', 'Muralha Amarela'],
    aiVerdict: 'As ausências na defesa italiana aumentam bastante a probabilidade de golos nas duas balizas.',
    verifiedSource: 'uefa.com'
  },
  {
    id: 'ucl-psv-atletico',
    sport: 'Futebol',
    competition: 'UEFA Champions League • Jornada 6',
    time: '20:00 (09/12)',
    match: 'PSV Eindhoven vs Atlético de Madrid',
    marketCategory: 'Golos / Pontos',
    selection: 'Mais de 2.5 Golos',
    odd: 1.65,
    modelProb: 75,
    safeSelection: 'Ambas Marcam — Sim',
    safeOdd: 1.54,
    safeProb: 77,
    statsBullets: [
      'PSV marca e sofre com facilidade no Philips Stadion (média de 2.6 golos marcados em casa).',
      'Atlético chega pressionado após perder por 6-5 no fim de semana e precisa pontuar pelo Top 8.',
      'Perfil aberto caso o primeiro golo surja ainda na primeira parte.'
    ],
    keyTags: ['Ritmo Alto', 'Pressão Pontual'],
    aiVerdict: 'A necessidade de pontos do Atlético encontra um PSV muito vertical em Eindhoven.',
    verifiedSource: 'uefa.com'
  },
  {
    id: 'ncaa-utahstate-byu',
    sport: 'Basquete',
    competition: 'NCAA Men’s Basketball • Divisão I',
    time: '02:00 (Madrug. 10/12)',
    match: 'BYU Cougars vs Utah State Aggies',
    marketCategory: 'Vencedor / DNB',
    selection: 'BYU Cougars Vencedor (Moneyline)',
    odd: 1.52,
    modelProb: 76,
    safeSelection: 'Utah State +7.5 (Handicap)',
    safeOdd: 1.42,
    safeProb: 82,
    statsBullets: [
      'Clássico estadual do Utah disputado na madrugada de 10/12 (horário WET) com forte intensidade.',
      'BYU apresenta superioridade física e eficácia ofensiva em casa perante os Aggies.',
      'Mercado Moneyline é a opção mais limpa e líquida para evitar variações de linhas de pontos.'
    ],
    keyTags: ['Clássico Utah', 'NCAA 10/12'],
    aiVerdict: 'Preferência pelo mercado Moneyline direto em vez de totais esticados.',
    verifiedSource: 'espn.com'
  },
  {
    id: 'ncaa-villanova-fairleigh',
    sport: 'Basquete',
    competition: 'NCAA Men’s Basketball • Divisão I',
    time: '00:00 (Madrug. 10/12)',
    match: 'Villanova Wildcats vs Fairleigh Dickinson',
    marketCategory: 'Vencedor / DNB',
    selection: 'Villanova Wildcats Vencedor (Moneyline)',
    odd: 1.06,
    modelProb: 94,
    safeSelection: 'Villanova -14.5 (Handicap)',
    safeOdd: 1.58,
    safeProb: 74,
    statsBullets: [
      'Encontro oficial da jornada noturna de 09/12 (00:00 WET de 10/12) no Finneran Pavilion.',
      'Ampla vantagem técnica e física de Villanova (Big East) frente a Fairleigh Dickinson.',
      'Excelente base de estabilidade para combinar com seleções principais.'
    ],
    keyTags: ['Big East', 'Fator Casa'],
    aiVerdict: 'Vitória direta altamente provável no Finneran Pavilion.',
    verifiedSource: 'espn.com'
  }
];

function buildFallbackCustomGame(query, context) {
  const lower = `${query} ${context}`.toLowerCase();
  const isBasket =
    lower.includes('nba') ||
    lower.includes('ncaa') ||
    lower.includes('celtics') ||
    lower.includes('lakers') ||
    lower.includes('spurs') ||
    lower.includes('duke') ||
    lower.includes('syracuse') ||
    lower.includes('usc') ||
    lower.includes('handicap') ||
    lower.includes('pontos') ||
    lower.includes('basquete');

  const isCorners = lower.includes('canto') || lower.includes('corner');
  const isGoals = lower.includes('golo') || lower.includes('ambas') || lower.includes('btts');

  const marketCategory = isCorners
    ? 'Cantos'
    : isGoals
    ? 'Golos / Pontos'
    : isBasket
    ? 'Handicaps'
    : 'Vencedor / DNB';

  const selection = isCorners
    ? 'Mais de 8.5 Cantos (Total)'
    : isGoals
    ? 'Ambas Marcam — Sim'
    : isBasket
    ? 'Favorito -4.5 (incl. OT)'
    : 'Casa Empate Anula (DNB)';

  const safeSelection = isCorners
    ? 'Mais de 7.5 Cantos (Total)'
    : isGoals
    ? 'Mais de 1.5 Golos (Total)'
    : isBasket
    ? 'Vitória Direta (Moneyline)'
    : 'Dupla Hipótese (1X)';

  return {
    id: `ai-custom-${Date.now()}`,
    sport: isBasket ? 'Basquete' : 'Futebol',
    competition: isBasket ? 'Basquete (NBA / NCAA)' : 'Futebol (Competição Oficial)',
    time: '20:00',
    match: query.trim(),
    marketCategory,
    selection,
    odd: 1.66,
    modelProb: 75,
    safeSelection,
    safeOdd: 1.32,
    safeProb: 85,
    statsBullets: [
      `Avaliação estatística gerada para "${query.trim()}" cruzando forma recente, eficiência ofensiva e fator casa.`,
      context.trim()
        ? `Foco solicitado considerado na leitura: "${context.trim()}".`
        : 'Equilíbrio ponderado entre retorno esperado e proteção contra variância.',
      'Linha alternativa preparada para reduzir exposição em bilhetes múltiplos.'
    ],
    keyTags: ['Análise Sob Pedido', isBasket ? 'Pace & Net Rating' : 'xG & Forma'],
    aiVerdict: 'Leitura quantitativa concluída; confirma a odd exata na tua casa antes de validar o bilhete.'
  };
}

function buildFallbackSlipAudit(slip, totalOdd, stake) {
  const highOddLeg = [...slip].sort((a, b) => {
    const oddA = a.useSafe ? a.safeOdd : a.odd;
    const oddB = b.useSafe ? b.safeOdd : b.odd;
    return oddB - oddA;
  })[0];

  const legOdd = highOddLeg ? (highOddLeg.useSafe ? highOddLeg.safeOdd : highOddLeg.odd) : 1.5;

  return {
    verdictBadge: slip.length >= 5 ? 'Atenção ao Risco' : 'Aprovado com Equilíbrio',
    overallComment: `Boletim com ${slip.length} seleções, odd combinada de ${totalOdd.toFixed(2)} e retorno potencial de ${(stake * totalOdd).toFixed(2)} €. A combinação apresenta boa coerência estatística.`,
    weakestLeg: highOddLeg
      ? `${highOddLeg.match} (${highOddLeg.useSafe ? highOddLeg.safeSelection : highOddLeg.selection} @ ${legOdd.toFixed(2)}) concentra a maior sensibilidade de margem do bilhete.`
      : 'Sem seleções ativas para auditar.',
    actionableTip:
      'Utiliza a opção "Trocar p/ Segura" na seleção de maior odd caso queiras proteger o retorno sem comprometer a estrutura.'
  };
}

// ============================================================================
// MAIN WEBSITE COMPONENT
// ============================================================================

const AUTH_STORAGE_KEY = 'proedge_auth_session_v2';

export default function App() {
  const [authUser, setAuthUser] = useState(() => {
    try {
      return window.localStorage?.getItem(AUTH_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const todayISO = useMemo(() => getTodayISOLisbon(), []);
  const [games, setGames] = useState([]);
  const [selectedDate, setSelectedDate] = useState(() => getTodayISOLisbon());
  const dailyCacheRef = useRef({});
  const initialAutoLoadRef = useRef(false);

  const [activeSection, setActiveSection] = useState('destaques-ia');
  const transitionControllerRef = useRef(null);
  const pageContentRef = useRef(null);

  const [marketFilter, setMarketFilter] = useState('Todos');
  const [expandedCards, setExpandedCards] = useState({});
  const [editingGameId, setEditingGameId] = useState(null);
  const [editDraft, setEditDraft] = useState({ selection: '', odd: '' });
  // Boletim inicia sempre vazio ao entrar no site
  const [slip, setSlip] = useState([]);
  const [stake, setStake] = useState(20);
  const [mobileSlipOpen, setMobileSlipOpen] = useState(false);

  const [isGeneratingDaily, setIsGeneratingDaily] = useState(false);
  const [isAnalyzingSingle, setIsAnalyzingSingle] = useState(false);
  const [isAuditingSlip, setIsAuditingSlip] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState(() => {
    const t = getTodayISOLisbon();
    const n = getNextDateISO(t);
    return `Jornada ${formatDatePT(t)} (Futebol) • Noite ${formatDatePT(t)} & Madrugada ${formatDatePT(n)} (Basquete)`;
  });
  const [aiError, setAiError] = useState('');
  const [slipAuditResult, setSlipAuditResult] = useState(null);

  const [matchQuery, setMatchQuery] = useState('');
  const [matchContext, setMatchContext] = useState('');

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword
        })
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Username ou senha incorretos.');
      }

      const authenticatedUser = data.user || loginUsername.trim();
      setAuthUser(authenticatedUser);
      setLoginPassword('');
      try {
        window.localStorage?.setItem(AUTH_STORAGE_KEY, authenticatedUser);
      } catch {
        // ignorar erro de storage
      }
    } catch (err) {
      setLoginError(err?.message || 'Erro ao validar acesso.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAuthUser('');
    setLoginUsername('');
    setLoginPassword('');
    setLoginError('');
    try {
      window.localStorage?.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignorar erro de storage
    }
  };

  const nextDateISO = useMemo(() => getNextDateISO(selectedDate), [selectedDate]);
  const selectedDayShort = useMemo(() => formatDatePT(selectedDate), [selectedDate]);
  const nextDayShort = useMemo(() => formatDatePT(nextDateISO), [nextDateISO]);

  const quickDateOptions = useMemo(() => {
    const d0 = todayISO;
    const d1 = getNextDateISO(d0);
    const d2 = getNextDateISO(d1);
    const d3 = getNextDateISO(d2);
    return [d0, d1, d2, d3].map((iso, idx) => ({
      id: iso,
      label:
        idx === 0
          ? `Hoje • ${formatDatePT(iso)}`
          : idx === 1
          ? `Amanhã • ${formatDatePT(iso)}`
          : formatDatePT(iso)
    }));
  }, [todayISO]);

  useEffect(() => {
    const styleId = 'reactbits-website-keyframes';
    if (document.getElementById(styleId)) return;
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      html {
        scroll-behavior: smooth;
      }
      @keyframes rbRippleExpand {
        0% {
          transform: scale(0);
          opacity: 0.62;
        }
        100% {
          transform: scale(1);
          opacity: 0;
        }
      }
      @keyframes rbShimmerSweep {
        0% {
          transform: translateX(-65%) skewX(-14deg);
          opacity: 0;
        }
        35% {
          opacity: 0.9;
        }
        65% {
          opacity: 0.9;
        }
        100% {
          transform: translateX(135%) skewX(-14deg);
          opacity: 0;
        }
      }
      @keyframes rbCardStagger {
        0% {
          opacity: 0;
          transform: translateY(14px);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .rb-stagger-item {
        animation: rbCardStagger 380ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  const scrollToSection = (sectionId, eventOrOrigin = null) => {
    if (sectionId === activeSection) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const origin =
      eventOrOrigin && typeof eventOrOrigin.clientX === 'number'
        ? { clientX: eventOrOrigin.clientX, clientY: eventOrOrigin.clientY }
        : eventOrOrigin?.currentTarget instanceof Element
        ? eventOrOrigin.currentTarget
        : null;

    if (transitionControllerRef.current) {
      transitionControllerRef.current.run(
        () => {
          setMarketFilter('Todos');
          setActiveSection(sectionId);
        },
        { origin, effect: 'liquid' }
      );
    } else {
      setMarketFilter('Todos');
      setActiveSection(sectionId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const footballGames = useMemo(
    () => games.filter((g) => g.sport === 'Futebol'),
    [games]
  );

  const basketballGames = useMemo(
    () => games.filter((g) => g.sport === 'Basquete'),
    [games]
  );

  const filteredFootballGames = useMemo(() => {
    return footballGames.filter(
      (g) => marketFilter === 'Todos' || g.marketCategory === marketFilter
    );
  }, [footballGames, marketFilter]);

  const filteredBasketballGames = useMemo(() => {
    return basketballGames.filter(
      (g) => marketFilter === 'Todos' || g.marketCategory === marketFilter
    );
  }, [basketballGames, marketFilter]);

  const parseAIJson = (rawText) => {
    const cleaned = (rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    try {
      return JSON.parse(cleaned);
    } catch {
      const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        return JSON.parse(arrayMatch[0]);
      }
      const objectMatch = cleaned.match(/\{[\s\S]*\}/);
      if (objectMatch) {
        return JSON.parse(objectMatch[0]);
      }
      throw new Error('JSON inválido retornado pela IA');
    }
  };

  const callGeminiAPI = async (payload, retries = 1) => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
          let apiErrMsg =
            res.status === 404
              ? 'Rota /api/gemini não encontrada (404)'
              : `HTTP ${res.status}`;
          if (data?.error && typeof data.error === 'string') {
            apiErrMsg = data.error;
          } else if (data?.error?.message) {
            apiErrMsg = data.error.message;
          } else if (data?.message) {
            apiErrMsg = data.message;
          }
          throw new Error(apiErrMsg);
        }

        const candidate = data?.candidates?.[0];
        const text = candidate?.content?.parts?.[0]?.text || '';
        if (!text) {
          const blockReason = data?.promptFeedback?.blockReason;
          throw new Error(blockReason ? `Bloqueado (${blockReason})` : 'Resposta vazia da IA');
        }

        const chunks = candidate?.groundingMetadata?.groundingChunks || [];
        const supports = candidate?.groundingMetadata?.groundingSupports || [];
        const webEntries = chunks
          .map((c) => {
            const uri = c?.web?.uri;
            if (!uri) return null;
            try {
              return {
                domain: new URL(uri).hostname.replace(/^www\./, ''),
                title: c?.web?.title || '',
                uri
              };
            } catch {
              return null;
            }
          })
          .filter(Boolean);

        const webSources = webEntries.map((e) => e.domain);
        const groundingSnippets = supports
          .map((s) => s?.segment?.text)
          .filter(Boolean);

        return {
          text,
          sources: [...new Set(webSources)],
          webEntries,
          groundingSnippets
        };
      } catch (err) {
        if (attempt === retries) throw err;
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    }
    throw new Error('Falha na ligação à IA');
  };

  const handleGenerateDailyAIPicks = async (targetDateISO = selectedDate, forceRefresh = false) => {
    const targetNextISO = getNextDateISO(targetDateISO);
    const d1Short = formatDatePT(targetDateISO);
    const d2Short = formatDatePT(targetNextISO);
    const d1Full = formatFullDatePT(targetDateISO);
    const d2Full = formatFullDatePT(targetNextISO);
    const d1Ctx = getDateSearchContext(targetDateISO);
    const d2Ctx = getDateSearchContext(targetNextISO);

    if (
      !forceRefresh &&
      Array.isArray(dailyCacheRef.current[targetDateISO]) &&
      dailyCacheRef.current[targetDateISO].length > 0
    ) {
      const cached = dailyCacheRef.current[targetDateISO];
      setGames(cached);
      setAiError('');
      setAiStatusMessage(
        `${cached.length} jogos verificados • Futebol ${d1Short} & Basquete ${d1Short}/${d2Short}`
      );
      return;
    }

    setIsGeneratingDaily(true);
    setAiError('');
    setAiStatusMessage(
      `A verificar calendário oficial (${d1Ctx.weekdayPT}, ${d1Full})...`
    );

    try {
      const factualSystemPrompt = `És um auditor de calendários desportivos oficiais com tolerância ZERO a alucinações.
Data alvo exata: ${d1Ctx.weekdayPT}, ${d1Ctx.ptLong} (${d1Full}) | Inglês: ${d1Ctx.weekdayEN}, ${d1Ctx.enLong}.
Dia seguinte (para madrugada NBA/NCAA WET): ${d2Ctx.weekdayPT}, ${d2Ctx.ptLong} (${d2Full}) | Inglês: ${d2Ctx.weekdayEN}, ${d2Ctx.enLong}.

REGRAS CRÍTICAS DE VERIFICAÇÃO:
1. Pesquisa na web os resultados/calendários REAIS das competições oficiais nessa data exata (ex: Liga Portugal, Premier League, La Liga, Serie A, Bundesliga, Ligue 1, NBA, NCAA).
2. NUNCA assumas ou inventes um jogo apenas porque é comum acontecer. Verifica explicitamente nos snippets de pesquisa que o confronto (Equipa Casa vs Equipa Fora) ocorreu ou está agendado para ${d1Ctx.enLong} / ${d1Ctx.ptLong} (ou ${d2Ctx.enLong} para NBA/NCAA madrugada WET).
3. Se um jogo não aparecer explicitamente confirmado nos resultados de pesquisa para essa data exata, EXCLUI-O.
4. Para cada jogo confirmado, indica: Desporto, Competição, Hora WET exata, Confronto exato (Equipa Casa vs Equipa Fora), Estado/Resultado se já ocorreu, e o domínio da fonte onde confirmaste.`;

      const factualUserPrompt = `Pesquisa no Google os jogos oficiais e calendários de:
1) Futebol (Liga Portugal, Premier League, La Liga, Serie A, Bundesliga, Ligue 1) em "${d1Ctx.enLong}" / "${d1Ctx.ptLong}".
2) Basquete (NBA e NCAA Men's Basketball) na noite de "${d1Ctx.enLong}" / madrugada de "${d2Ctx.enLong}".
Lista APENAS os confrontos que confirmaste nos resultados reais de pesquisa para esta data exata.`;

      const factualRes = await callGeminiAPI(
        {
          contents: [{ parts: [{ text: factualUserPrompt }] }],
          tools: [{ google_search: {} }],
          systemInstruction: { parts: [{ text: factualSystemPrompt }] },
          generationConfig: { temperature: 0 }
        },
        1
      );

      if (!factualRes.sources || factualRes.sources.length === 0) {
        throw new Error(
          'A pesquisa web não devolveu fontes verificadas para esta data. Tenta novamente.'
        );
      }

      const verifiedTitlesContext = (factualRes.webEntries || [])
        .slice(0, 12)
        .map((e) => `- [${e.domain}] ${e.title}`)
        .join('\n');

      const systemPrompt = `Editor quantitativo do ProEdge AI (pt-PT).
Converte EXCLUSIVAMENTE os jogos que estão confirmados na lista verificada abaixo para um array JSON válido.
REGRAS ESTRITAS:
- PROIBIDO adicionar qualquer jogo que não esteja explicitamente na lista verificada abaixo.
- PROIBIDO trocar o mandante (casa/fora) ou inventar horários diferentes dos confirmados.
- Sê conciso nos textos (máximo 12 palavras por bullet e 1 frase curta no aiVerdict).
- Responde APENAS com o array JSON:
[
  {
    "id": "string",
    "sport": "Futebol" ou "Basquete",
    "competition": "Competição",
    "time": "Hora WET ex: '18:00 (${d1Short})' ou '01:00 (Madrug. ${d2Short})'",
    "match": "Equipa Casa vs Equipa Fora",
    "marketCategory": "Vencedor / DNB" ou "Handicaps" ou "Golos / Pontos" ou "Cantos",
    "selection": "Aposta principal",
    "odd": número,
    "modelProb": número 65-94,
    "safeSelection": "Alternativa segura",
    "safeOdd": número,
    "safeProb": número 68-98,
    "statsBullets": ["dado curto 1", "dado curto 2"],
    "keyTags": ["Tag1", "Tag2"],
    "aiVerdict": "Parecer curto.",
    "verifiedSource": "domínio real da lista de fontes"
  }
]`;

      const userPrompt = `Fontes Web Consultadas:\n${verifiedTitlesContext}\n\nLista Factual Verificada para ${d1Ctx.weekdayPT}, ${d1Full}:\n\n${factualRes.text}\n\nGera o JSON estrito apenas com os jogos confirmados acima.`;

      const structuredRes = await callGeminiAPI(
        {
          contents: [{ parts: [{ text: userPrompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { temperature: 0 }
        },
        1
      );

      const parsed = parseAIJson(structuredRes.text);
      const allowedDomains = factualRes.sources || [];

      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed
          .filter((item) => item && typeof item.match === 'string' && item.match.includes(' vs '))
          .map((item, idx) => {
            const rawDomain = String(item.verifiedSource || '')
              .replace(/^https?:\/\//, '')
              .replace(/^www\./, '')
              .split('/')[0]
              .trim();
            const matchedDomain =
              allowedDomains.find(
                (d) => rawDomain && (d.includes(rawDomain) || rawDomain.includes(d))
              ) ||
              allowedDomains[0] ||
              'google.com';

            return {
              id: item.id || `ai-gen-${Date.now()}-${idx}`,
              sport: item.sport === 'Basquete' ? 'Basquete' : 'Futebol',
              competition: item.competition || 'Competição Oficial',
              time:
                item.time ||
                (item.sport === 'Basquete' ? `01:00 (Madrug. ${d2Short})` : `20:00 (${d1Short})`),
              match: item.match.trim(),
              marketCategory: ['Vencedor / DNB', 'Handicaps', 'Golos / Pontos', 'Cantos'].includes(
                item.marketCategory
              )
                ? item.marketCategory
                : 'Vencedor / DNB',
              selection: item.selection || 'Vencedor',
              odd: Number(item.odd) || 1.65,
              modelProb: Math.min(95, Math.max(58, Number(item.modelProb) || 75)),
              safeSelection: item.safeSelection || 'Linha Conservadora',
              safeOdd: Number(item.safeOdd) || 1.3,
              safeProb: Math.min(98, Math.max(68, Number(item.safeProb) || 85)),
              statsBullets: Array.isArray(item.statsBullets)
                ? item.statsBullets
                : ['Análise estatística concluída pela IA.'],
              keyTags: Array.isArray(item.keyTags) ? item.keyTags : ['Calendário Verificado'],
              aiVerdict: item.aiVerdict || 'Seleção fundamentada no calendário oficial.',
              verifiedSource: matchedDomain
            };
          });

        if (normalized.length === 0) {
          throw new Error('Nenhum confronto passou na validação estrita.');
        }

        dailyCacheRef.current[targetDateISO] = normalized;
        setGames(normalized);
        setAiStatusMessage(
          `${normalized.length} jogos confirmados • Futebol ${d1Short} & Basquete ${d1Short}/${d2Short}`
        );
      } else {
        throw new Error('Formato inesperado');
      }
    } catch (err) {
      const detail = err?.message ? ` (${err.message})` : '';
      setGames([]);
      setAiError(
        `Não foi possível confirmar o calendário oficial em tempo real para ${d1Short}${detail}. Clica em "Atualizar IA" para repetir a pesquisa.`
      );
      setAiStatusMessage(`Sem jogos validados para ${d1Short}`);
    } finally {
      setIsGeneratingDaily(false);
    }
  };

  const handleSelectDate = (newDateISO) => {
    if (!newDateISO || newDateISO === selectedDate) return;
    setSelectedDate(newDateISO);
    handleGenerateDailyAIPicks(newDateISO);
  };

  useEffect(() => {
    if (!authUser || initialAutoLoadRef.current) return;
    initialAutoLoadRef.current = true;
    handleGenerateDailyAIPicks(todayISO);
  }, [authUser, todayISO]);

  const handleAnalyzeCustomMatch = async (e) => {
    e.preventDefault();
    if (!matchQuery.trim()) return;

    setIsAnalyzingSingle(true);
    setAiError('');

    const systemPrompt = `És um analista quantitativo de apostas desportivas do portal ProEdge AI em Português de Portugal (pt-PT).
Contexto de data selecionada pelo utilizador:
- Futebol: dia ${formatFullDatePT(selectedDate)} (WET).
- Basquete (NBA/NCAA): noite de ${formatFullDatePT(selectedDate)} e madrugada/início de ${formatFullDatePT(nextDateISO)} (WET).
Usa o Google Search para pesquisar as linhas reais abertas hoje nas casas de apostas, estatísticas atuais, lesões, classificação e ritmo de jogo sobre o confronto pedido. NUNCA inventes linhas de pontos ou handicaps que não existam no mercado real.
Devolve APENAS um objeto JSON válido com a estrutura:
{
  "sport": "Futebol" ou "Basquete",
  "competition": "Nome da liga/torneio",
  "time": "Hora em WET incluindo dia (ex: '20:00 (${selectedDayShort})' ou '01:30 (Madrug. ${nextDayShort})')",
  "match": "Nome oficial do confronto",
  "marketCategory": "Vencedor / DNB" ou "Handicaps" ou "Golos / Pontos" ou "Cantos",
  "selection": "Melhor sugestão principal baseada nas estatísticas",
  "odd": número decimal estimado,
  "modelProb": número inteiro entre 62 e 92,
  "safeSelection": "Linha alternativa mais segura para múltiplas",
  "safeOdd": número decimal da alternativa segura,
  "safeProb": número inteiro da probabilidade segura,
  "statsBullets": ["Dado estatístico 1", "Dado de ausências/forma 2", "Leitura tática 3"],
  "keyTags": ["Tag1", "Tag2"],
  "aiVerdict": "Parecer direto sobre o risco e o valor desta entrada."
}`;

    const userPrompt = `Analisa estatisticamente o confronto: "${matchQuery}" (referência de jornada: ${formatFullDatePT(selectedDate)}). ${
      matchContext.trim() ? `Mercado ou foco adicional pedido: "${matchContext}".` : ''
    } Pesquisa dados reais recentes e devolve o relatório estruturado em JSON.`;

    try {
      const rawResponse = await callGeminiAPI({
        contents: [{ parts: [{ text: userPrompt }] }],
        tools: [{ google_search: {} }],
        systemInstruction: { parts: [{ text: systemPrompt }] }
      });

      const item = parseAIJson(rawResponse.text);
      const newGame = {
        id: `ai-custom-${Date.now()}`,
        sport: item.sport === 'Basquete' ? 'Basquete' : 'Futebol',
        competition: item.competition || 'Análise Sob Pedido',
        time: item.time || '20:00',
        match: item.match || matchQuery.trim(),
        marketCategory: ['Vencedor / DNB', 'Handicaps', 'Golos / Pontos', 'Cantos'].includes(
          item.marketCategory
        )
          ? item.marketCategory
          : 'Vencedor / DNB',
        selection: item.selection || 'Mercado Principal',
        odd: Number(item.odd) || 1.68,
        modelProb: Math.min(95, Math.max(58, Number(item.modelProb) || 75)),
        safeSelection: item.safeSelection || 'Proteção Conservadora',
        safeOdd: Number(item.safeOdd) || 1.34,
        safeProb: Math.min(98, Math.max(68, Number(item.safeProb) || 85)),
        statsBullets: Array.isArray(item.statsBullets)
          ? item.statsBullets
          : ['Relatório gerado com base em estatísticas recentes.'],
        keyTags: Array.isArray(item.keyTags) ? item.keyTags : ['Análise IA', 'Sob Pedido'],
        aiVerdict: item.aiVerdict || 'Análise concluída pelo motor estatístico.',
        verifiedSource: rawResponse.sources?.[0] || 'google.com'
      };

      setGames((prev) => [newGame, ...prev]);
      setExpandedCards((prev) => ({ ...prev, [newGame.id]: true }));
      setSlip((prev) => [...prev, { ...newGame, useSafe: false }]);
      setSlipAuditResult(null);
      setMatchQuery('');
      setMatchContext('');
      scrollToSection(newGame.sport === 'Basquete' ? 'basquete' : 'futebol');
    } catch {
      const fallbackGame = buildFallbackCustomGame(matchQuery, matchContext);
      setGames((prev) => [fallbackGame, ...prev]);
      setExpandedCards((prev) => ({ ...prev, [fallbackGame.id]: true }));
      setSlip((prev) => [...prev, { ...fallbackGame, useSafe: false }]);
      setSlipAuditResult(null);
      setMatchQuery('');
      setMatchContext('');
      scrollToSection(fallbackGame.sport === 'Basquete' ? 'basquete' : 'futebol');
    } finally {
      setIsAnalyzingSingle(false);
    }
  };

  const toggleSlipItem = (game, useSafe = false) => {
    setSlipAuditResult(null);
    setSlip((prev) => {
      const exists = prev.some((item) => item.id === game.id);
      if (exists) {
        return prev.filter((item) => item.id !== game.id);
      }
      return [...prev, { ...game, useSafe }];
    });
  };

  const toggleSafeModeInSlip = (id) => {
    setSlipAuditResult(null);
    setSlip((prev) =>
      prev.map((item) => (item.id === id ? { ...item, useSafe: !item.useSafe } : item))
    );
  };

  const removeSlipItem = (id) => {
    setSlipAuditResult(null);
    setSlip((prev) => prev.filter((item) => item.id !== id));
  };

  const startEditingGame = (game) => {
    setEditingGameId(game.id);
    setEditDraft({
      selection: game.selection,
      odd: String(game.odd)
    });
  };

  const saveEditedGame = (gameId) => {
    const parsedOdd = parseFloat(String(editDraft.odd).replace(',', '.'));
    const validOdd = !Number.isNaN(parsedOdd) && parsedOdd >= 1.01 ? parsedOdd : 1.5;
    const validSelection = editDraft.selection.trim() || 'Mercado Ajustado';

    setGames((prev) =>
      prev.map((g) =>
        g.id === gameId ? { ...g, selection: validSelection, odd: validOdd } : g
      )
    );
    setSlip((prev) =>
      prev.map((item) =>
        item.id === gameId ? { ...item, selection: validSelection, odd: validOdd } : item
      )
    );
    setSlipAuditResult(null);
    setEditingGameId(null);
  };

  const slipAnalytics = useMemo(() => {
    if (slip.length === 0) {
      return {
        totalOdd: 1,
        potentialReturn: 0,
        combinedProb: 0,
        impliedProb: 0,
        health: 'Neutro',
        healthColor: 'slate',
        alerts: []
      };
    }

    const totalOdd = slip.reduce((acc, item) => acc * (item.useSafe ? item.safeOdd : item.odd), 1);
    const combinedProb =
      slip.reduce((acc, item) => acc * ((item.useSafe ? item.safeProb : item.modelProb) / 100), 1) *
      100;
    const impliedProb = (1 / totalOdd) * 100;
    const potentialReturn = stake * totalOdd;

    const alerts = [];

    if (slip.length > 4) {
      alerts.push({
        title: `Variância Elevada (${slip.length} pernas)`,
        message: 'Múltiplas com mais de 4 seleções ampliam a probabilidade de falha num evento isolado.'
      });
    }

    const lowOddItems = slip.filter((item) => (item.useSafe ? item.safeOdd : item.odd) < 1.18);
    if (lowOddItems.length > 0 && slip.length > 1) {
      alerts.push({
        title: 'Odd Curta (< 1.18)',
        message: `${lowOddItems.map((i) => i.match).join(', ')} acrescenta pouco multiplicador face ao risco adicional.`
      });
    }

    const timeCounts = {};
    slip.forEach((item) => {
      if (item.time) timeCounts[item.time] = (timeCounts[item.time] || 0) + 1;
    });
    const overlappingTimes = Object.entries(timeCounts).filter(([, count]) => count >= 2);
    if (overlappingTimes.length > 0) {
      alerts.push({
        title: 'Bloco Horário Simultâneo',
        message: `Tens ${overlappingTimes.map(([t, c]) => `${c} jogos às ${t} WET`).join(', ')} ao mesmo tempo.`
      });
    }

    let health = 'Baixo Risco';
    let healthColor = 'emerald';
    if (slip.length >= 5 || combinedProb < 32) {
      health = 'Alto Risco';
      healthColor = 'rose';
    } else if (slip.length >= 3 || combinedProb < 54) {
      health = 'Risco Moderado';
      healthColor = 'amber';
    }

    return {
      totalOdd,
      potentialReturn,
      combinedProb,
      impliedProb,
      health,
      healthColor,
      alerts
    };
  }, [slip, stake]);

  const handleAuditSlipWithAI = async () => {
    if (slip.length === 0) return;
    setIsAuditingSlip(true);
    setSlipAuditResult(null);

    const selectionsSummary = slip
      .map((item, index) => {
        const activeSel = item.useSafe ? item.safeSelection : item.selection;
        const activeOdd = item.useSafe ? item.safeOdd : item.odd;
        const activeProb = item.useSafe ? item.safeProb : item.modelProb;
        return `${index + 1}. [${item.sport} - ${item.time}] ${item.match} -> Seleção: "${activeSel}" @ ${activeOdd.toFixed(2)} (Confiança IA: ${activeProb}%)`;
      })
      .join('\n');

    const systemPrompt = `És um consultor especialista em gestão de risco de apostas desportivas do portal ProEdge AI (pt-PT), direto e pragmático.
Avalia o boletim múltiplo enviado pelo utilizador. Identifica:
1. Qual é a seleção mais sensível ou exposta do bilhete.
2. Se existem odds muito curtas (< 1.18) que acrescentam pouco retorno.
3. Uma sugestão prática de otimização.
Responde APENAS com um objeto JSON válido:
{
  "verdictBadge": "Aprovado com Valor" ou "Atenção ao Risco" ou "Muito Arriscado",
  "overallComment": "Análise geral em 2 frases diretas sobre o equilíbrio e odd total do bilhete.",
  "weakestLeg": "Nome do jogo e seleção que representa o maior ponto de atenção.",
  "actionableTip": "Sugestão prática exata para proteger ou otimizar o bilhete."
}`;

    const userPrompt = `Audita este boletim múltiplo (Odd Total: ${slipAnalytics.totalOdd.toFixed(2)}, Montante: ${stake}€):\n${selectionsSummary}`;

    try {
      const rawResponse = await callGeminiAPI({
        contents: [{ parts: [{ text: userPrompt }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] }
      });
      const audit = parseAIJson(rawResponse.text);
      setSlipAuditResult(audit);
    } catch {
      setSlipAuditResult(buildFallbackSlipAudit(slip, slipAnalytics.totalOdd, stake));
    } finally {
      setIsAuditingSlip(false);
    }
  };

  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#120f17] text-[#f0e1ff] font-sans antialiased selection:bg-[#a855f7]/35 selection:text-[#f0e1ff] flex items-center justify-center p-4 relative overflow-hidden">
        <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none">
          <EtherFabric
            colors={['#120f17', '#2b1650', '#a855f7', '#f0e1ff']}
            speed={0.5}
            scale={1.15}
            warp={1}
            detail={6}
            bands={0.9}
            angle={25}
            sheen={0.8}
            softness={1}
            grain={0.5}
            mouseInfluence={0.6}
            intro={true}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-[#120f17]/45" />
        </div>

        <div className="relative z-10 w-full max-w-md rb-stagger-item">
          <SpotlightCard
            spotlightColor="rgba(168, 85, 247, 0.28)"
            className="bg-[#120f17]/92 border border-[#a855f7]/40 p-7 sm:p-9 shadow-[0_28px_70px_rgba(18,15,23,0.85)] space-y-6"
          >
            <div className="text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#a855f7] via-[#c084fc] to-[#f0e1ff] flex items-center justify-center shadow-[0_0_32px_rgba(168,85,247,0.5)]">
                <Cpu className="w-7 h-7 text-[#120f17] stroke-[2.5]" />
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-tight text-[#f0e1ff]">
                  ProEdge{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] via-[#a855f7] to-[#f0e1ff]">
                    AI
                  </span>
                </h1>
                <p className="text-xs text-[#d8c7eb]/75 mt-1">
                  Acesso restrito ao painel de inteligência estatística
                </p>
              </div>
            </div>

            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-400/40 flex items-center gap-2.5 text-xs text-rose-100">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-[#f0e1ff] mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#c084fc] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Introduz o teu username"
                    className="w-full bg-[#2b1650]/50 border border-[#a855f7]/35 focus:border-[#c084fc] transition-colors rounded-2xl pl-10 pr-4 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#f0e1ff] mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#c084fc] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#2b1650]/50 border border-[#a855f7]/35 focus:border-[#c084fc] transition-colors rounded-2xl pl-10 pr-11 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#d8c7eb]/70 hover:text-[#f0e1ff] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <ReactBitsButton
                type="submit"
                disabled={isLoggingIn}
                shimmer={true}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] text-sm font-black shadow-[0_0_28px_rgba(168,85,247,0.45)] hover:shadow-[0_0_38px_rgba(240,225,255,0.45)] disabled:opacity-60 mt-2"
              >
                <Lock className="w-4 h-4" />
                <span>{isLoggingIn ? 'A Validar Acesso...' : 'Entrar no Portal'}</span>
              </ReactBitsButton>
            </form>
          </SpotlightCard>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#120f17] text-[#f0e1ff] font-sans antialiased selection:bg-[#a855f7]/35 selection:text-[#f0e1ff] overflow-x-hidden">
      {/* Transição Líquida Roxa Nítida entre Secções */}
      <ShaderTransitionOverlay
        controllerRef={transitionControllerRef}
        contentRef={pageContentRef}
        colors={['#a855f7', '#2b1650']}
        duration={1.25}
        layerDelay={0.28}
        softness={0}
        depth={0.35}
      />

      {/* Fundo WebGL 2 EtherFabric Fixo em Tela Cheia */}
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none">
        <EtherFabric
          colors={['#120f17', '#2b1650', '#a855f7', '#f0e1ff']}
          speed={0.5}
          scale={1.15}
          warp={1}
          detail={6}
          bands={0.9}
          angle={25}
          sheen={0.8}
          softness={1}
          grain={0.5}
          mouseInfluence={0.6}
          intro={true}
          className="h-full w-full"
        />
        <div className="absolute inset-0 bg-[#120f17]/45" />
      </div>

      <ScrollProgressBar />

      {/* ====================================================================
          1. NAVEGAÇÃO SUPERIOR DE WEBSITE (TOP NAVBAR 3D NÍTIDA)
         ==================================================================== */}
      <header className="sticky top-0 z-40 bg-[#120f17] border-b border-[#c084fc]/35 shadow-[0_12px_36px_rgba(18,15,23,0.9)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={(e) => scrollToSection('destaques-ia', e)}
            className="flex items-center gap-2.5 shrink-0 group focus:outline-none cursor-pointer text-left"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#a855f7] via-[#c084fc] to-[#f0e1ff] flex items-center justify-center border border-[#f0e1ff]/60 shadow-[0_6px_20px_rgba(168,85,247,0.5)] transition-transform duration-300 group-hover:scale-105">
              <Cpu className="w-5 h-5 text-[#120f17] stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black tracking-tight text-[#f0e1ff] whitespace-nowrap">
                  ProEdge{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] via-[#a855f7] to-[#f0e1ff]">
                    AI
                  </span>
                </span>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#d8c7eb]/75 hidden sm:block whitespace-nowrap">
                Sports Intelligence Portal
              </span>
            </div>
          </button>

          {/* Trilho 3D de Navegação das Secções (sem escala distorcida na fonte) */}
          <nav
            style={{ perspective: '1000px' }}
            className="hidden lg:flex items-center gap-1.5 bg-gradient-to-b from-[#2b1650] to-[#190d2e] border border-[#c084fc]/35 px-2 py-1.5 rounded-2xl shadow-[inset_0_1px_0_rgba(240,225,255,0.18),0_10px_26px_rgba(10,6,18,0.85)] overflow-visible shrink-0"
          >
            {[
              { id: 'destaques-ia', label: 'Destaques IA' },
              { id: 'futebol', label: `⚽ Futebol (${footballGames.length})` },
              { id: 'basquete', label: `🏀 Basquete (${basketballGames.length})` },
              { id: 'analisar-jogo', label: 'Analisar Jogo' },
              { id: 'como-funciona', label: 'Como Funciona' }
            ].map((nav) => {
              const isActive = activeSection === nav.id;
              return (
                <ReactBitsButton
                  key={nav.id}
                  onClick={(e) => scrollToSection(nav.id, e)}
                  shimmer={isActive}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black tracking-tight whitespace-nowrap shrink-0 transition-all duration-300 ${
                    isActive
                      ? 'z-30 [transform:perspective(800px)_translate3d(0,-5px,24px)_rotateX(6deg)] bg-gradient-to-b from-[#f0e1ff] via-[#c084fc] to-[#9333ea] text-[#120f17] border border-[#f0e1ff] ring-2 ring-[#a855f7]/80 shadow-[0_14px_28px_rgba(168,85,247,0.65),0_4px_0_#4c1d95]'
                      : 'z-10 [transform:perspective(800px)_translate3d(0,0,0)] bg-[#160b29] text-[#e9d8ff]/85 border border-[#a855f7]/25 hover:text-[#f0e1ff] hover:border-[#c084fc]/50 hover:bg-[#2b1650] hover:-translate-y-0.5 shadow-[inset_0_1px_0_rgba(240,225,255,0.08)]'
                  }`}
                >
                  {nav.label}
                </ReactBitsButton>
              );
            })}
          </nav>

          {/* Estado Gemini, Boletim & Botão Sair Enquadrados */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <div
              title={aiStatusMessage}
              className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#2b1650] border border-[#c084fc]/35 shadow-[inset_0_1px_0_rgba(240,225,255,0.14)] text-[11px] font-bold text-[#f0e1ff] max-w-[180px] min-w-0"
            >
              <span className="w-2 h-2 rounded-full bg-[#c084fc] animate-ping shrink-0" />
              <span className="truncate">{aiStatusMessage}</span>
            </div>

            <ReactBitsButton
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSlipOpen(true);
                } else if (activeSection !== 'futebol' && activeSection !== 'basquete') {
                  scrollToSection('futebol');
                } else {
                  const el = document.getElementById('boletim-multiplo');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="px-3 py-2 rounded-2xl bg-gradient-to-b from-[#2b1650] to-[#170b2b] hover:from-[#3b1e6e] hover:to-[#22103f] border border-[#c084fc]/40 shadow-[inset_0_1px_0_rgba(240,225,255,0.15),0_6px_16px_rgba(10,6,18,0.75)] text-xs font-extrabold text-[#f0e1ff] whitespace-nowrap shrink-0"
            >
              <Layers className="w-4 h-4 text-[#c084fc] shrink-0" />
              <span>Boletim</span>
              <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-gradient-to-r from-[#a855f7] to-[#f0e1ff] text-[#120f17]">
                {slip.length}
              </span>
            </ReactBitsButton>

            <ReactBitsButton
              onClick={handleLogout}
              title={`Terminar sessão (${authUser})`}
              className="px-3 py-2 rounded-2xl bg-[#2b1650] hover:bg-rose-500/25 border border-[#c084fc]/45 hover:border-rose-400/50 text-xs font-extrabold text-[#f0e1ff] hover:text-rose-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
              <span>Sair</span>
            </ReactBitsButton>
          </div>
        </div>

        {/* Barra de Navegação Mobile / Tablet 3D Nítida */}
        <div
          style={{ perspective: '800px' }}
          className="lg:hidden border-t border-[#c084fc]/25 bg-[#120f17] px-4 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {[
            { id: 'destaques-ia', label: 'Destaques' },
            { id: 'futebol', label: `⚽ Futebol (${footballGames.length})` },
            { id: 'basquete', label: `🏀 Basquete (${basketballGames.length})` },
            { id: 'analisar-jogo', label: 'Analisar' },
            { id: 'como-funciona', label: 'Metodologia' }
          ].map((nav) => {
            const isActive = activeSection === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={(e) => scrollToSection(nav.id, e)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer transition-all duration-300 ${
                  isActive
                    ? 'z-30 [transform:perspective(700px)_translate3d(0,-3px,16px)_rotateX(5deg)] bg-gradient-to-b from-[#f0e1ff] via-[#c084fc] to-[#9333ea] text-[#120f17] border border-[#f0e1ff] ring-2 ring-[#a855f7]/75 shadow-[0_10px_22px_rgba(168,85,247,0.6),0_3px_0_#4c1d95]'
                    : 'bg-[#2b1650]/85 text-[#e9d8ff]/85 border border-[#a855f7]/30'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Wrapper controlado pela transição Liquid */}
      <div
        ref={pageContentRef}
        style={{ filter: 'none' }}
        className="relative z-10 origin-center"
      >
        {/* ====================================================================
            SECÇÃO 1: DESTAQUES IA (VISÃO GERAL & RADAR QUANTITATIVO)
           ==================================================================== */}
        {activeSection === 'destaques-ia' && (
          <section
            id="destaques-ia"
            className="min-h-[calc(100vh-8rem)] flex items-center border-b border-[#a855f7]/20 bg-gradient-to-b from-[#120f17]/65 via-[#2b1650]/30 to-[#120f17]/75"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-5 rb-stagger-item">
                  <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#a855f7]/20 border border-[#c084fc]/40 text-[#f0e1ff] text-xs font-extrabold uppercase tracking-wider shadow-[0_0_20px_rgba(168,85,247,0.22)]">
                    <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                    <span>
                      Jornada {formatFullDatePT(selectedDate)} • Futebol ({selectedDayShort}) & Basquete (Noite {selectedDayShort} / Madrug. {nextDayShort})
                    </span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#f0e1ff] leading-[1.12]">
                    Inteligência Estatística para{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] via-[#a855f7] to-[#f0e1ff]">
                      Futebol e Basquete
                    </span>{' '}
                    em Tempo Real.
                  </h1>

                  <p className="text-sm sm:text-base text-[#e6d5ff]/85 leading-relaxed max-w-2xl">
                    Explora secções dedicadas para Futebol e Basquete com transição fluida em tempo real. No basquetebol, o motor IA agrupa automaticamente os jogos da noite do dia escolhido e da madrugada/manhã do dia seguinte (WET).
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-xl">
                    <ReactBitsButton
                      onClick={(e) => scrollToSection('futebol', e)}
                      shimmer={true}
                      className="px-5 py-3.5 rounded-2xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] text-xs sm:text-sm font-black shadow-[0_0_30px_rgba(168,85,247,0.45)]"
                    >
                      <span>⚽ Entrar em Futebol ({footballGames.length})</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </ReactBitsButton>

                    <ReactBitsButton
                      onClick={(e) => scrollToSection('basquete', e)}
                      className="px-5 py-3.5 rounded-2xl bg-[#2b1650]/85 hover:bg-[#2b1650] border border-[#c084fc]/45 text-[#f0e1ff] text-xs sm:text-sm font-black"
                    >
                      <span>🏀 Entrar em Basquete ({basketballGames.length})</span>
                      <ArrowUpRight className="w-4 h-4 text-[#c084fc]" />
                    </ReactBitsButton>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <ReactBitsButton
                      onClick={() => handleGenerateDailyAIPicks(selectedDate, true)}
                      disabled={isGeneratingDaily}
                      className="px-4 py-2.5 rounded-2xl bg-[#120f17]/85 hover:bg-[#2b1650]/80 border border-[#a855f7]/35 text-[#e6d5ff] text-xs font-extrabold disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-[#c084fc] ${isGeneratingDaily ? 'animate-spin' : ''}`} />
                      <span>
                        {isGeneratingDaily
                          ? `A Pesquisar Jornada ${selectedDayShort}...`
                          : `Atualizar Jogos de ${selectedDayShort} com IA`}
                      </span>
                    </ReactBitsButton>

                    <ReactBitsButton
                      onClick={(e) => scrollToSection('analisar-jogo', e)}
                      className="px-4 py-2.5 rounded-2xl bg-[#120f17]/85 hover:bg-[#2b1650]/80 border border-[#a855f7]/35 text-[#e6d5ff] text-xs font-extrabold"
                    >
                      <Search className="w-3.5 h-3.5 text-[#c084fc]" />
                      <span>Analisar Confronto Sob Pedido</span>
                    </ReactBitsButton>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <SpotlightCard
                    spotlightColor="rgba(168, 85, 247, 0.28)"
                    className="bg-[#120f17]/88 border border-[#a855f7]/35 p-6 shadow-[0_20px_50px_rgba(18,15,23,0.65)] space-y-5"
                  >
                    <div className="flex items-center justify-between border-b border-[#a855f7]/25 pb-3.5">
                      <div className="flex items-center gap-2">
                        <BarChart2 className="w-4 h-4 text-[#c084fc]" />
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#f0e1ff]">
                          Radar Quantitativo • {selectedDayShort}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#a855f7]/20 text-[#f0e1ff] border border-[#c084fc]/35">
                        {games.length} Jogos Ativos
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={(e) => scrollToSection('futebol', e)}
                        className="text-left bg-[#2b1650]/65 hover:bg-[#2b1650]/90 border border-[#a855f7]/25 hover:border-[#c084fc] rounded-2xl p-3.5 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer"
                      >
                        <div className="text-[11px] font-bold text-[#d8c7eb]/80">Futebol ({selectedDayShort})</div>
                        <div className="text-2xl font-black text-[#c084fc] mt-1">
                          {footballGames.length}
                        </div>
                        <div className="text-[10px] text-[#d8c7eb]/70 mt-0.5">Ver Secção →</div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => scrollToSection('basquete', e)}
                        className="text-left bg-[#2b1650]/65 hover:bg-[#2b1650]/90 border border-[#a855f7]/25 hover:border-[#c084fc] rounded-2xl p-3.5 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer"
                      >
                        <div className="text-[11px] font-bold text-[#d8c7eb]/80">Basquete</div>
                        <div className="text-2xl font-black text-[#f0e1ff] mt-1">
                          {basketballGames.length}
                        </div>
                        <div className="text-[10px] text-[#c084fc] mt-0.5">Ver Secção →</div>
                      </button>

                      <div className="bg-[#2b1650]/65 border border-[#a855f7]/25 rounded-2xl p-3.5">
                        <div className="text-[11px] font-bold text-[#d8c7eb]/80">Confiança Média</div>
                        <div className="text-2xl font-black text-[#f0e1ff] mt-1">
                          {Math.round(
                            games.reduce((acc, g) => acc + g.modelProb, 0) / Math.max(1, games.length)
                          )}
                          %
                        </div>
                        <div className="text-[10px] text-[#c084fc] mt-0.5">Score Modelo</div>
                      </div>
                    </div>

                    <div className="bg-[#120f17]/85 border border-[#a855f7]/25 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                      <div className="text-xs text-[#d8c7eb]/80">
                        <span className="font-bold text-[#f0e1ff] block">Regra Horária WET Ativa:</span>
                        Futebol dia {selectedDayShort} • NBA/NCAA noite de {selectedDayShort} até madrugada de {nextDayShort}
                      </div>
                      <ReactBitsButton
                        onClick={(e) => scrollToSection('futebol', e)}
                        className="px-3 py-2 rounded-xl bg-[#2b1650]/90 hover:bg-[#a855f7]/35 border border-[#a855f7]/35 text-[#f0e1ff] text-xs font-extrabold shrink-0"
                      >
                        <span>Explorar</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#c084fc]" />
                      </ReactBitsButton>
                    </div>
                  </SpotlightCard>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ====================================================================
            SECÇÕES 2 & 3: FUTEBOL (DEDICADA) OU BASQUETE (DEDICADA) + BOLETIM
           ==================================================================== */}
        {(activeSection === 'futebol' || activeSection === 'basquete') && (() => {
          const isFootballSection = activeSection === 'futebol';
          const sectionGames = isFootballSection ? filteredFootballGames : filteredBasketballGames;
          const totalSportGames = isFootballSection ? footballGames.length : basketballGames.length;
          const sportMarketOptions = isFootballSection
            ? ['Todos', 'Vencedor / DNB', 'Golos / Pontos', 'Cantos', 'Handicaps']
            : ['Todos', 'Vencedor / DNB', 'Handicaps', 'Golos / Pontos'];

          return (
            <main
              id={activeSection}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[calc(100vh-8rem)]"
            >
              {aiError && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-between gap-3 text-xs text-rose-100">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                    <span>{aiError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAiError('')}
                    className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Seletor de Data da Jornada */}
              <div className="bg-[#120f17]/90 border border-[#a855f7]/30 rounded-3xl p-4 sm:p-5 mb-6 shadow-[0_14px_40px_rgba(18,15,23,0.6)]">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#c084fc]">
                      <Calendar className="w-4 h-4" />
                      <span>
                        {isFootballSection
                          ? `Calendário de Futebol • Dia ${formatFullDatePT(selectedDate)} (WET)`
                          : `Calendário de Basquete • Noite ${selectedDayShort} & Madrugada ${nextDayShort} (WET)`}
                      </span>
                    </div>
                    <p className="text-xs text-[#e6d5ff]/85">
                      {isFootballSection ? (
                        <>
                          A exibir exclusivamente jogos oficiais de <span className="font-bold text-[#f0e1ff]">Futebol</span> agendados para{' '}
                          <span className="text-[#c084fc] font-bold">{formatFullDatePT(selectedDate)}</span>.
                        </>
                      ) : (
                        <>
                          A exibir exclusivamente jogos de <span className="font-bold text-[#f0e1ff]">Basquete (NBA & NCAA)</span> da noite de{' '}
                          <span className="text-[#c084fc] font-bold">{selectedDayShort}</span> e madrugada/manhã de{' '}
                          <span className="text-[#f0e1ff] font-bold">{nextDayShort}</span>.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {quickDateOptions.map((opt) => {
                      const active = selectedDate === opt.id;
                      return (
                        <ReactBitsButton
                          key={opt.id}
                          disabled={isGeneratingDaily}
                          onClick={() => handleSelectDate(opt.id)}
                          shimmer={active}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold ${
                            active
                              ? 'bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] shadow-[0_0_22px_rgba(168,85,247,0.45)]'
                              : 'bg-[#2b1650]/55 hover:bg-[#2b1650]/90 text-[#f0e1ff] border border-[#a855f7]/30'
                          }`}
                        >
                          {opt.label}
                        </ReactBitsButton>
                      );
                    })}

                    <div className="relative flex items-center">
                      <input
                        type="date"
                        aria-label="Escolher data personalizada"
                        value={selectedDate}
                        disabled={isGeneratingDaily}
                        onChange={(e) => {
                          if (e.target.value) handleSelectDate(e.target.value);
                        }}
                        className="bg-[#2b1650]/65 hover:bg-[#2b1650]/90 border border-[#c084fc]/40 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[#f0e1ff] outline-none cursor-pointer [color-scheme:dark]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Cabeçalho Exclusivo da Secção + Botão Rápido para Trocar entre Futebol e Basquete */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-widest text-[#c084fc]">
                    {isFootballSection
                      ? `Secção Exclusiva de Futebol • ${selectedDayShort}`
                      : `Secção Exclusiva de Basquete • ${selectedDayShort} / ${nextDayShort}`}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-[#f0e1ff] mt-1 flex items-center gap-2.5">
                    <span>{isFootballSection ? '⚽ Futebol — Análises & Linhas' : '🏀 Basquete — NBA & NCAA'}</span>
                    <span className="text-xs font-black px-2.5 py-1 rounded-full bg-[#2b1650]/80 border border-[#c084fc]/40 text-[#c084fc]">
                      {totalSportGames} jogos
                    </span>
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ReactBitsButton
                    onClick={() => handleGenerateDailyAIPicks(selectedDate, true)}
                    disabled={isGeneratingDaily}
                    className="px-3.5 py-2 rounded-2xl bg-[#2b1650]/70 hover:bg-[#2b1650] border border-[#a855f7]/35 text-xs font-extrabold text-[#f0e1ff] disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#c084fc] ${isGeneratingDaily ? 'animate-spin' : ''}`} />
                    <span>Atualizar IA</span>
                  </ReactBitsButton>

                  <ReactBitsButton
                    onClick={(e) => scrollToSection(isFootballSection ? 'basquete' : 'futebol', e)}
                    shimmer={true}
                    className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] text-xs font-black shadow-[0_0_24px_rgba(168,85,247,0.4)]"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>
                      {isFootballSection
                        ? `Ir para Basquete (${basketballGames.length})`
                        : `Ir para Futebol (${footballGames.length})`}
                    </span>
                  </ReactBitsButton>
                </div>
              </div>

              {/* Barra Secundária de Filtros por Mercado da Modalidade */}
              <div className="bg-[#120f17]/88 border border-[#a855f7]/25 rounded-2xl p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#d8c7eb]/80">
                  <Filter className="w-3.5 h-3.5 text-[#c084fc]" />
                  <span>Filtrar Mercado ({isFootballSection ? 'Futebol' : 'Basquete'}):</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {sportMarketOptions.map((mkt) => {
                    const active = marketFilter === mkt;
                    return (
                      <ReactBitsButton
                        key={mkt}
                        onClick={() => setMarketFilter(mkt)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                          active
                            ? 'bg-[#a855f7]/30 text-[#f0e1ff] border border-[#c084fc]/60 shadow-[0_0_20px_rgba(168,85,247,0.35)]'
                            : 'bg-[#2b1650]/45 text-[#d8c7eb]/75 border border-[#a855f7]/20 hover:text-[#f0e1ff] hover:border-[#a855f7]/45'
                        }`}
                      >
                        {mkt}
                      </ReactBitsButton>
                    );
                  })}
                </div>
              </div>

              {/* Layout: Grelha de Jogos da Modalidade (8 cols) + Boletim Sticky (4 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  {isGeneratingDaily ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="bg-[#120f17]/85 border border-[#a855f7]/25 rounded-3xl p-5 animate-pulse space-y-3"
                        >
                          <div className="flex justify-between">
                            <div className="h-5 w-28 bg-[#2b1650]/70 rounded-lg" />
                            <div className="h-5 w-20 bg-[#2b1650]/70 rounded-lg" />
                          </div>
                          <div className="h-6 w-48 bg-[#2b1650]/70 rounded-lg" />
                          <div className="h-20 w-full bg-[#2b1650]/70 rounded-2xl" />
                        </div>
                      ))}
                    </div>
                  ) : sectionGames.length === 0 ? (
                    <SpotlightCard className="bg-[#120f17]/88 border border-[#a855f7]/30 p-10 text-center space-y-3">
                      <p className="text-sm text-[#d8c7eb]/80">
                        Nenhum jogo de {isFootballSection ? 'Futebol' : 'Basquete'} corresponde ao filtro atual para {selectedDayShort}.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {marketFilter !== 'Todos' && (
                          <ReactBitsButton
                            onClick={() => setMarketFilter('Todos')}
                            className="px-4 py-2 rounded-xl bg-[#2b1650]/75 border border-[#a855f7]/35 text-xs font-bold text-[#f0e1ff]"
                          >
                            Mostrar Todos os Mercados
                          </ReactBitsButton>
                        )}
                        <ReactBitsButton
                          onClick={() => handleGenerateDailyAIPicks(selectedDate, true)}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#a855f7] to-[#f0e1ff] text-[#120f17] text-xs font-black"
                        >
                          Pesquisar Jogos Reais de {selectedDayShort}
                        </ReactBitsButton>
                      </div>
                    </SpotlightCard>
                  ) : (
                    <div
                      key={`${activeSection}-${marketFilter}`}
                      className="grid grid-cols-1 md:grid-cols-2 gap-4"
                    >
                      {sectionGames.map((game, index) => {
                        const slipItem = slip.find((item) => item.id === game.id);
                        const inSlip = Boolean(slipItem);
                        const isExpanded = Boolean(expandedCards[game.id]);

                        return (
                          <div
                            key={game.id}
                            style={{ animationDelay: `${Math.min(index * 55, 330)}ms` }}
                            className="rb-stagger-item flex"
                          >
                            <SpotlightCard
                              spotlightColor={
                                game.sport === 'Futebol'
                                  ? 'rgba(168, 85, 247, 0.25)'
                                  : 'rgba(240, 225, 255, 0.22)'
                              }
                              className={`w-full flex flex-col justify-between bg-[#120f17]/88 border p-5 shadow-[0_14px_38px_rgba(18,15,23,0.55)] ${
                                inSlip
                                  ? 'border-[#c084fc] shadow-[0_0_30px_rgba(168,85,247,0.3)]'
                                  : 'border-[#a855f7]/25 hover:border-[#c084fc]/55'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2 mb-3">
                                  <span
                                    className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold uppercase tracking-wide ${
                                      game.sport === 'Futebol'
                                        ? 'bg-[#a855f7]/20 text-[#f0e1ff] border border-[#c084fc]/35'
                                        : 'bg-[#2b1650]/85 text-[#e6d5ff] border border-[#a855f7]/40'
                                    }`}
                                  >
                                    {game.sport === 'Futebol' ? '⚽ Futebol' : '🏀 Basquete'}
                                  </span>

                                  <div className="flex items-center gap-1.5">
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#d8c7eb]/85 bg-[#2b1650]/55 px-2.5 py-1 rounded-xl border border-[#a855f7]/25">
                                      <Clock className="w-3 h-3 text-[#c084fc]" />
                                      {game.time}
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-[#2b1650]/65 text-[#f0e1ff] border border-[#c084fc]/30">
                                      <Sparkles className="w-3 h-3 text-[#c084fc]" />
                                      {game.modelProb}%
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#d8c7eb]/70 mb-1">
                                  <span className="truncate">{game.competition}</span>
                                  {game.verifiedSource && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#c084fc] bg-[#2b1650]/75 px-2 py-0.5 rounded-md border border-[#a855f7]/30 shrink-0">
                                      <ShieldCheck className="w-3 h-3" />
                                      {game.verifiedSource}
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-[#f0e1ff] tracking-tight mb-3 group-hover:text-white transition-colors duration-200">
                                  {game.match}
                                </h3>

                                {editingGameId === game.id ? (
                                  <div className="bg-[#2b1650]/85 border border-[#c084fc] rounded-2xl p-3.5 space-y-2.5 mb-3">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#c084fc]">
                                        Ajustar Linha / Odd Real da Tua Casa
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setEditingGameId(null)}
                                        className="text-[#d8c7eb]/70 hover:text-[#f0e1ff] cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                      <input
                                        type="text"
                                        value={editDraft.selection}
                                        onChange={(e) =>
                                          setEditDraft((prev) => ({
                                            ...prev,
                                            selection: e.target.value
                                          }))
                                        }
                                        placeholder="Ex.: BYU Vencedor ou Mais de 156.5 pts"
                                        className="flex-1 bg-[#120f17]/85 border border-[#a855f7]/40 rounded-xl px-3 py-1.5 text-xs font-bold text-[#f0e1ff] outline-none"
                                      />
                                      <input
                                        type="number"
                                        step="0.01"
                                        min="1.01"
                                        value={editDraft.odd}
                                        onChange={(e) =>
                                          setEditDraft((prev) => ({ ...prev, odd: e.target.value }))
                                        }
                                        className="w-24 bg-[#120f17]/85 border border-[#a855f7]/40 rounded-xl px-2.5 py-1.5 text-xs font-black text-[#c084fc] text-right outline-none"
                                      />
                                    </div>
                                    <div className="flex justify-end gap-2">
                                      <ReactBitsButton
                                        onClick={() => saveEditedGame(game.id)}
                                        className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#a855f7] to-[#f0e1ff] text-[#120f17] text-[11px] font-black"
                                      >
                                        Guardar Linha
                                      </ReactBitsButton>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="bg-[#2b1650]/65 border border-[#a855f7]/25 group-hover:border-[#c084fc]/50 transition-colors duration-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 mb-3">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#d8c7eb]/75">
                                          Sugestão Principal IA
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => startEditingGame(game)}
                                          title="Ajustar linha ou odd conforme a tua casa de apostas"
                                          className="text-[10px] font-bold text-[#c084fc] hover:text-[#f0e1ff] underline cursor-pointer"
                                        >
                                          Ajustar
                                        </button>
                                      </div>
                                      <span className="text-xs sm:text-sm font-extrabold text-[#f0e1ff] mt-0.5 block">
                                        {game.selection}
                                      </span>
                                    </div>

                                    <div className="bg-[#120f17]/80 border border-[#a855f7]/35 px-3 py-1.5 rounded-xl text-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                                      <span className="text-[9px] uppercase font-bold text-[#d8c7eb]/70 block">
                                        Odd
                                      </span>
                                      <span className="text-sm font-black text-[#c084fc]">
                                        {game.odd.toFixed(2)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="space-y-3 pt-2 border-t border-[#a855f7]/20">
                                <div className="flex items-center justify-between gap-2">
                                  <ReactBitsButton
                                    onClick={() =>
                                      setExpandedCards((prev) => ({
                                        ...prev,
                                        [game.id]: !isExpanded
                                      }))
                                    }
                                    className="px-2.5 py-1.5 rounded-xl bg-[#2b1650]/55 hover:bg-[#2b1650]/85 border border-[#a855f7]/25 text-[11px] font-bold text-[#d8c7eb] hover:text-[#f0e1ff]"
                                  >
                                    <Bot className="w-3.5 h-3.5 text-[#c084fc]" />
                                    <span>{isExpanded ? 'Ocultar Dados' : 'Dados IA'}</span>
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 transition-transform duration-300 ${
                                        isExpanded ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </ReactBitsButton>

                                  <ReactBitsButton
                                    onClick={() => toggleSlipItem(game, false)}
                                    shimmer={!inSlip}
                                    className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold ${
                                      inSlip
                                        ? 'bg-[#a855f7]/30 text-[#f0e1ff] border border-[#c084fc]/60 shadow-[0_0_20px_rgba(168,85,247,0.3)]'
                                        : 'bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] shadow-[0_0_22px_rgba(168,85,247,0.35)]'
                                    }`}
                                  >
                                    {inSlip ? (
                                      <>
                                        <CheckCircle2 className="w-3.5 h-3.5 text-[#f0e1ff]" />
                                        <span>No Boletim</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Adicionar</span>
                                      </>
                                    )}
                                  </ReactBitsButton>
                                </div>

                                {isExpanded && (
                                  <div className="bg-[#120f17]/90 border border-[#a855f7]/25 rounded-2xl p-3.5 space-y-2.5 text-xs rb-stagger-item">
                                    <p className="text-[#f0e1ff] font-bold leading-relaxed">
                                      {game.aiVerdict}
                                    </p>

                                    <ul className="space-y-1.5 text-[#e6d5ff]/85">
                                      {game.statsBullets.map((bullet, bIdx) => (
                                        <li key={bIdx} className="flex items-start gap-2">
                                          <span className="w-1.5 h-1.5 rounded-full bg-[#c084fc] mt-1.5 shrink-0" />
                                          <span>{bullet}</span>
                                        </li>
                                      ))}
                                    </ul>

                                    {game.keyTags?.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5 pt-1">
                                        {game.keyTags.map((tag) => (
                                          <span
                                            key={tag}
                                            className="px-2 py-0.5 rounded-lg bg-[#2b1650]/70 border border-[#a855f7]/30 text-[10px] font-extrabold text-[#e6d5ff]"
                                          >
                                            #{tag}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    <div className="pt-2 border-t border-[#a855f7]/20 flex items-center justify-between gap-2">
                                      <div>
                                        <span className="text-[10px] font-extrabold uppercase text-[#c084fc] block">
                                          Alternativa Segura ({game.safeProb}%)
                                        </span>
                                        <span className="text-xs font-bold text-[#f0e1ff]">
                                          {game.safeSelection} (@{game.safeOdd.toFixed(2)})
                                        </span>
                                      </div>

                                      <ReactBitsButton
                                        onClick={() => {
                                          if (!inSlip) {
                                            toggleSlipItem(game, true);
                                          } else {
                                            toggleSafeModeInSlip(game.id);
                                          }
                                        }}
                                        className="px-2.5 py-1.5 rounded-xl bg-[#2b1650]/80 hover:bg-[#a855f7]/35 border border-[#c084fc]/40 text-[11px] font-extrabold text-[#f0e1ff] shrink-0"
                                      >
                                        <ShieldCheck className="w-3.5 h-3.5 text-[#c084fc]" />
                                        <span>
                                          {inSlip && slipItem?.useSafe ? 'Ativa' : 'Usar Segura'}
                                        </span>
                                      </ReactBitsButton>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </SpotlightCard>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Painel Lateral Sticky: Boletim Múltiplo & Auditor IA */}
                <aside
                  id="boletim-multiplo"
                  className="lg:col-span-4 lg:sticky lg:top-20 hidden lg:block"
                >
                  <SpotlightCard
                    spotlightColor="rgba(168, 85, 247, 0.24)"
                    className="bg-[#120f17]/90 border border-[#a855f7]/35 shadow-[0_24px_60px_rgba(18,15,23,0.75)]"
                  >
                    <div className="p-4 bg-[#2b1650]/55 border-b border-[#a855f7]/25 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-2xl bg-[#a855f7]/20 border border-[#c084fc]/40 flex items-center justify-center">
                          <Layers className="w-4 h-4 text-[#c084fc]" />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-[#f0e1ff]">Boletim & Auditor IA</h3>
                          <p className="text-[11px] text-[#d8c7eb]/75">
                            {slip.length} {slip.length === 1 ? 'seleção ativa' : 'seleções ativas'}
                          </p>
                        </div>
                      </div>

                      {slip.length > 0 && (
                        <ReactBitsButton
                          onClick={() => {
                            setSlip([]);
                            setSlipAuditResult(null);
                          }}
                          className="px-2.5 py-1 rounded-xl text-xs font-bold text-[#d8c7eb]/80 hover:text-rose-200 hover:bg-rose-500/15"
                        >
                          Limpar
                        </ReactBitsButton>
                      )}
                    </div>

                    {slip.length > 0 && (
                      <div className="px-4 py-2.5 bg-[#120f17]/60 border-b border-[#a855f7]/20 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#d8c7eb]/80">
                          Nível de Exposição:
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                            slipAnalytics.healthColor === 'emerald'
                              ? 'bg-[#a855f7]/25 text-[#f0e1ff] border border-[#c084fc]/45'
                              : slipAnalytics.healthColor === 'amber'
                              ? 'bg-[#2b1650]/80 text-[#e6d5ff] border border-[#a855f7]/45'
                              : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                          }`}
                        >
                          {slipAnalytics.health}
                        </span>
                      </div>
                    )}

                    <div className="p-4 space-y-2.5 max-h-[340px] overflow-y-auto">
                      {slip.length === 0 ? (
                        <div className="py-10 text-center space-y-2">
                          <Layers className="w-8 h-8 text-[#c084fc]/60 mx-auto" />
                          <p className="text-sm font-extrabold text-[#f0e1ff]">Boletim Vazio</p>
                          <p className="text-xs text-[#d8c7eb]/75 max-w-[230px] mx-auto">
                            Adiciona seleções de Futebol ou Basquete para calcular a odd combinada e auditar o risco.
                          </p>
                        </div>
                      ) : (
                        slip.map((item) => {
                          const activeSel = item.useSafe ? item.safeSelection : item.selection;
                          const activeOdd = item.useSafe ? item.safeOdd : item.odd;
                          const activeProb = item.useSafe ? item.safeProb : item.modelProb;

                          return (
                            <div
                              key={`${item.id}-${item.useSafe ? 'safe' : 'main'}`}
                              style={{ animationDuration: '300ms' }}
                              className="bg-[#2b1650]/65 border border-[#a855f7]/25 hover:border-[#c084fc]/50 transition-colors duration-200 rounded-2xl p-3 space-y-2 rb-stagger-item"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#120f17]/80 text-[#e6d5ff] border border-[#a855f7]/25">
                                      {item.sport}
                                    </span>
                                    <span className="text-[11px] text-[#d8c7eb]/75">
                                      {item.time} WET
                                    </span>
                                  </div>
                                  <div className="text-xs font-extrabold text-[#f0e1ff] mt-1">
                                    {item.match}
                                  </div>
                                  <div
                                    className={`text-xs font-bold mt-0.5 ${
                                      item.useSafe ? 'text-[#c084fc]' : 'text-[#f0e1ff]'
                                    }`}
                                  >
                                    {activeSel}
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1">
                                  <ReactBitsButton
                                    onClick={() => removeSlipItem(item.id)}
                                    className="p-1 rounded-lg text-[#d8c7eb]/75 hover:text-rose-300"
                                    title="Remover seleção"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </ReactBitsButton>
                                  <span className="px-2.5 py-0.5 rounded-lg bg-[#120f17]/85 border border-[#c084fc]/35 text-xs font-black text-[#c084fc]">
                                    {activeOdd.toFixed(2)}
                                  </span>
                                  <span className="text-[10px] text-[#d8c7eb]/75">
                                    IA {activeProb}%
                                  </span>
                                </div>
                              </div>

                              <div className="pt-1.5 border-t border-[#a855f7]/20 flex items-center justify-between">
                                <ReactBitsButton
                                  onClick={() => toggleSafeModeInSlip(item.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                    item.useSafe
                                      ? 'bg-[#a855f7]/25 text-[#f0e1ff] border border-[#c084fc]/45'
                                      : 'text-[#d8c7eb]/80 hover:text-[#f0e1ff] hover:bg-[#120f17]/60'
                                  }`}
                                >
                                  <ArrowRightLeft className="w-3 h-3 text-[#c084fc]" />
                                  <span>
                                    {item.useSafe
                                      ? `Voltar p/ Principal (@${item.odd.toFixed(2)})`
                                      : `Trocar p/ Segura (@${item.safeOdd.toFixed(2)})`}
                                  </span>
                                </ReactBitsButton>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {slip.length > 0 && (
                      <div className="px-4 pb-4 space-y-3">
                        <ReactBitsButton
                          onClick={handleAuditSlipWithAI}
                          disabled={isAuditingSlip}
                          shimmer={true}
                          className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#2b1650]/90 via-[#a855f7]/45 to-[#2b1650]/90 hover:from-[#a855f7]/45 hover:to-[#a855f7]/60 border border-[#c084fc]/45 text-[#f0e1ff] text-xs font-extrabold disabled:opacity-60"
                        >
                          <Bot
                            className={`w-4 h-4 text-[#f0e1ff] ${
                              isAuditingSlip ? 'animate-spin' : ''
                            }`}
                          />
                          <span>
                            {isAuditingSlip ? 'A Auditar Boletim...' : 'Auditar Boletim com IA'}
                          </span>
                        </ReactBitsButton>

                        {slipAuditResult && (
                          <div className="p-3.5 rounded-2xl bg-[#120f17]/92 border border-[#c084fc]/45 space-y-2 text-xs rb-stagger-item">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-[#f0e1ff] flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                                Parecer do Auditor IA
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#a855f7]/30 text-[#f0e1ff] text-[10px] font-bold border border-[#c084fc]/35">
                                {slipAuditResult.verdictBadge}
                              </span>
                            </div>
                            <p className="text-[#e6d5ff]/90 leading-relaxed">
                              {slipAuditResult.overallComment}
                            </p>
                            <div className="pt-1.5 border-t border-[#a855f7]/25 space-y-1">
                              <div className="text-[#c084fc] font-bold">
                                Ponto sensível:{' '}
                                <span className="font-normal text-[#e6d5ff]">
                                  {slipAuditResult.weakestLeg}
                                </span>
                              </div>
                              <div className="text-[#f0e1ff] font-bold">
                                Recomendação:{' '}
                                <span className="font-normal text-[#e6d5ff]">
                                  {slipAuditResult.actionableTip}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {slipAnalytics.alerts.map((alert, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-2xl bg-[#2b1650]/65 border border-[#c084fc]/35 text-[#f0e1ff] text-[11px]"
                          >
                            <span className="font-extrabold text-[#c084fc]">{alert.title}:</span>{' '}
                            {alert.message}
                          </div>
                        ))}
                      </div>
                    )}

                    {slip.length > 0 && (
                      <div className="p-4 bg-[#2b1650]/55 border-t border-[#a855f7]/25 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-[#d8c7eb]/85">Montante (€)</label>
                          <div className="flex items-center gap-1.5">
                            {[10, 20, 50].map((val) => (
                              <ReactBitsButton
                                key={val}
                                onClick={() => setStake(val)}
                                className={`px-2.5 py-1 rounded-xl text-xs font-extrabold ${
                                  stake === val
                                    ? 'bg-gradient-to-r from-[#a855f7] to-[#f0e1ff] text-[#120f17]'
                                    : 'bg-[#120f17]/75 text-[#d8c7eb]/80 hover:text-[#f0e1ff] border border-[#a855f7]/25'
                                }`}
                              >
                                {val}€
                              </ReactBitsButton>
                            ))}
                            <input
                              type="number"
                              min="1"
                              value={stake}
                              onChange={(e) =>
                                setStake(Math.max(0, parseFloat(e.target.value) || 0))
                              }
                              className="w-16 bg-[#120f17]/85 border border-[#a855f7]/35 rounded-xl px-2 py-1 text-right text-sm font-extrabold text-[#f0e1ff] outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-[#a855f7]/25 text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#d8c7eb]/80">Odd Combinada:</span>
                            <span className="font-black text-base text-[#c084fc]">
                              {slipAnalytics.totalOdd.toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#d8c7eb]/80">Confiança Combinada IA:</span>
                            <span className="font-extrabold text-[#f0e1ff]">
                              {slipAnalytics.combinedProb.toFixed(1)}%
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#d8c7eb]/80">Probabilidade Implícita:</span>
                            <span className="text-[#e6d5ff]/85">
                              {slipAnalytics.impliedProb.toFixed(1)}%
                            </span>
                          </div>
                          <div className="flex justify-between items-center pt-2 border-t border-[#a855f7]/25">
                            <span className="text-sm font-bold text-[#f0e1ff]">
                              Retorno Potencial:
                            </span>
                            <span className="text-xl font-black text-[#f0e1ff] drop-shadow-[0_0_12px_rgba(168,85,247,0.55)]">
                              {slipAnalytics.potentialReturn.toFixed(2)} €
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </SpotlightCard>
                </aside>
              </div>
            </main>
          );
        })()}

        {/* ====================================================================
            SECÇÃO 4: ANALISAR JOGO SOB PEDIDO COM IA
           ==================================================================== */}
        {activeSection === 'analisar-jogo' && (
          <section
            id="analisar-jogo"
            className="min-h-[calc(100vh-8rem)] flex items-center border-t border-[#a855f7]/25 bg-[#120f17]/70 py-12 sm:py-16"
          >
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <SpotlightCard
                spotlightColor="rgba(168, 85, 247, 0.28)"
                className="bg-[#120f17]/90 border border-[#a855f7]/35 p-6 sm:p-10 shadow-[0_24px_64px_rgba(18,15,23,0.7)]"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#a855f7]/20 border border-[#c084fc]/35 text-[#f0e1ff] text-xs font-extrabold">
                      <Bot className="w-3.5 h-3.5 text-[#c084fc]" />
                      <span>Scouting Sob Pedido</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-[#f0e1ff]">
                      Analisar Qualquer Confronto com IA
                    </h2>
                    <p className="text-xs sm:text-sm text-[#e6d5ff]/80 leading-relaxed">
                      Escreve o nome de qualquer jogo de Futebol ou Basquete (NBA ou NCAA). A Gemini AI pesquisa estatísticas reais via Google Search e encaminha-te automaticamente para a respetiva secção.
                    </p>
                  </div>

                  <form onSubmit={handleAnalyzeCustomMatch} className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold text-[#f0e1ff] mb-1.5">
                          Confronto (Futebol ou Basquete) *
                        </label>
                        <input
                          type="text"
                          required
                          value={matchQuery}
                          onChange={(e) => setMatchQuery(e.target.value)}
                          placeholder="Ex.: Celtics vs Spurs ou Benfica vs Sporting"
                          className="w-full bg-[#2b1650]/65 border border-[#a855f7]/30 focus:border-[#c084fc] transition-colors duration-200 rounded-2xl px-4 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold text-[#f0e1ff] mb-1.5">
                          Mercado Preferencial (opcional)
                        </label>
                        <input
                          type="text"
                          value={matchContext}
                          onChange={(e) => setMatchContext(e.target.value)}
                          placeholder="Ex.: Vitória Simples, Cantos ou Handicap"
                          className="w-full bg-[#2b1650]/65 border border-[#a855f7]/30 focus:border-[#c084fc] transition-colors duration-200 rounded-2xl px-4 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#d8c7eb]/75">
                        <span>Sugestões rápidas:</span>
                        {['Boston Celtics vs San Antonio Spurs', 'Real Madrid vs Arsenal', 'Duke Blue Devils'].map(
                          (sample) => (
                            <button
                              key={sample}
                              type="button"
                              onClick={() => setMatchQuery(sample)}
                              className="px-2.5 py-1 rounded-lg bg-[#2b1650]/55 hover:bg-[#a855f7]/25 transition-all duration-200 active:scale-95 border border-[#a855f7]/25 text-[#f0e1ff] font-semibold cursor-pointer"
                            >
                              {sample}
                            </button>
                          )
                        )}
                      </div>

                      <ReactBitsButton
                        type="submit"
                        disabled={isAnalyzingSingle}
                        shimmer={true}
                        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] text-xs sm:text-sm font-black shadow-[0_0_28px_rgba(168,85,247,0.42)] hover:shadow-[0_0_38px_rgba(240,225,255,0.4)] disabled:opacity-60"
                      >
                        {isAnalyzingSingle ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>A Pesquisar Estatísticas...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 transition-transform duration-300 group-hover:rotate-12" />
                            <span>Gerar Relatório & Adicionar</span>
                          </>
                        )}
                      </ReactBitsButton>
                    </div>
                  </form>
                </div>
              </SpotlightCard>
            </div>
          </section>
        )}

        {/* ====================================================================
            SECÇÃO 5: METODOLOGIA & PROTEÇÃO DE RISCO
           ==================================================================== */}
        {activeSection === 'como-funciona' && (
          <section
            id="como-funciona"
            className="min-h-[calc(100vh-8rem)] flex items-center border-t border-[#a855f7]/20 bg-[#120f17]/65 py-12 sm:py-16"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 w-full">
              <div className="max-w-2xl">
                <span className="text-xs font-extrabold uppercase tracking-widest text-[#c084fc]">
                  Arquitetura de Decisão
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-[#f0e1ff] mt-1">
                  Metodologia & Proteção de Risco
                </h2>
                <p className="text-xs sm:text-sm text-[#e6d5ff]/80 mt-2 leading-relaxed">
                  Cada sugestão apresentada no portal segue três camadas de validação estatística para reduzir variância em apostas simples e múltiplas.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <SpotlightCard
                  spotlightColor="rgba(168, 85, 247, 0.24)"
                  className="bg-[#120f17]/88 border border-[#a855f7]/25 p-6 space-y-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[#a855f7]/20 border border-[#c084fc]/35 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                    <Compass className="w-5 h-5 text-[#c084fc]" />
                  </div>
                  <h3 className="text-base font-black text-[#f0e1ff]">
                    1. Pesquisa em Tempo Real
                  </h3>
                  <p className="text-xs text-[#e6d5ff]/80 leading-relaxed">
                    O motor Gemini consulta relatórios atualizados de lesões, calendário, descansos acumulados e tendências de golos/cantos antes de emitir qualquer leitura.
                  </p>
                </SpotlightCard>

                <SpotlightCard
                  spotlightColor="rgba(240, 225, 255, 0.18)"
                  className="bg-[#120f17]/88 border border-[#a855f7]/25 p-6 space-y-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[#2b1650]/80 border border-[#c084fc]/35 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                    <Sliders className="w-5 h-5 text-[#f0e1ff]" />
                  </div>
                  <h3 className="text-base font-black text-[#f0e1ff]">
                    2. Linhas Alternativas Seguras
                  </h3>
                  <p className="text-xs text-[#e6d5ff]/80 leading-relaxed">
                    Para cada entrada principal (como handicaps esticados ou linhas altas de cantos), o sistema calcula uma alternativa protegida com maior taxa de acerto.
                  </p>
                </SpotlightCard>

                <SpotlightCard
                  spotlightColor="rgba(168, 85, 247, 0.24)"
                  className="bg-[#120f17]/88 border border-[#a855f7]/25 p-6 space-y-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-[#a855f7]/20 border border-[#c084fc]/35 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                    <Shield className="w-5 h-5 text-[#c084fc]" />
                  </div>
                  <h3 className="text-base font-black text-[#f0e1ff]">
                    3. Auditoria de Múltiplas
                  </h3>
                  <p className="text-xs text-[#e6d5ff]/80 leading-relaxed">
                    O boletim lateral deteta acumulação excessiva de pernas, sobreposição de horários e odds curtas que aumentam o risco sem compensação proporcional.
                  </p>
                </SpotlightCard>
              </div>
            </div>
          </section>
        )}

        {/* Drawer Mobile do Boletim */}
        {mobileSlipOpen && (
          <div className="fixed inset-0 z-50 bg-[#120f17]/95 p-4 overflow-y-auto lg:hidden">
            <SpotlightCard
              spotlightColor="rgba(168, 85, 247, 0.24)"
              className="bg-[#120f17]/95 border border-[#a855f7]/35 shadow-2xl max-w-lg mx-auto"
            >
              <div className="p-4 bg-[#2b1650]/55 border-b border-[#a855f7]/25 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-[#c084fc]" />
                  <h3 className="text-sm font-black text-[#f0e1ff]">
                    Boletim ({slip.length})
                  </h3>
                </div>
                <ReactBitsButton
                  onClick={() => setMobileSlipOpen(false)}
                  className="p-1.5 rounded-xl bg-[#2b1650] text-[#f0e1ff]"
                >
                  <X className="w-4 h-4" />
                </ReactBitsButton>
              </div>

              <div className="p-4 space-y-2.5">
                {slip.length === 0 ? (
                  <p className="text-xs text-center text-[#d8c7eb]/75 py-8">
                    Boletim vazio. Adiciona jogos nas secções de Futebol ou Basquete.
                  </p>
                ) : (
                  <>
                    {slip.map((item) => {
                      const activeSel = item.useSafe ? item.safeSelection : item.selection;
                      const activeOdd = item.useSafe ? item.safeOdd : item.odd;
                      return (
                        <div
                          key={`mob-${item.id}`}
                          className="bg-[#2b1650]/50 border border-[#a855f7]/25 rounded-2xl p-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-extrabold text-[#f0e1ff]">{item.match}</div>
                            <div className="text-xs text-[#c084fc] font-bold">{activeSel}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-1 rounded-lg bg-[#120f17] text-xs font-black text-[#c084fc]">
                              {activeOdd.toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeSlipItem(item.id)}
                              className="p-1 text-rose-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    <div className="pt-3 border-t border-[#a855f7]/25 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#f0e1ff]">
                        Odd Total: <strong className="text-[#c084fc]">{slipAnalytics.totalOdd.toFixed(2)}</strong>
                      </span>
                      <span className="font-black text-base text-[#f0e1ff]">
                        {slipAnalytics.potentialReturn.toFixed(2)} €
                      </span>
                    </div>
                  </>
                )}
              </div>
            </SpotlightCard>
          </div>
        )}
      </div>

      {/* ====================================================================
          6. FOOTER INSTITUCIONAL DE WEBSITE
         ==================================================================== */}
      <footer className="relative z-10 border-t border-[#a855f7]/25 bg-[#120f17]/92 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#d8c7eb]/75">
          <div className="flex items-center gap-2.5">
            <span className="font-black text-[#f0e1ff]">ProEdge AI</span>
            <span>•</span>
            <span>Portal de Análise Estatística Desportiva</span>
          </div>

          <div className="flex items-center gap-3 text-center sm:text-right">
            <span className="px-2 py-0.5 rounded-md bg-[#2b1650]/75 border border-[#c084fc]/35 font-extrabold text-[#f0e1ff]">
              18+
            </span>
            <span>
              As análises baseiam-se em modelos estatísticos e não garantem resultados. Jogue com moderação.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}