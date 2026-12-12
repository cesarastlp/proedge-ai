import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  TrendingUp,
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
  Zap,
  Target,
  Activity,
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
// REACT BITS INSPIRED INTERACTION COMPONENTS (Spring Click, Ripple, Spotlight, Dock)
// ============================================================================

/**
 * EtherFabric: Fundo fluido interativo WebGL 2 com deformação sinusoidal, brilho acetinado e resposta ao ponteiro.
 */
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

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      resize();
      draw();
    }) : null;
    if (observer) observer.observe(host);

    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) start();
    }) : null;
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

/**
 * ScrollProgressBar: Indicador fluido de progresso de leitura ao longo do topo do website.
 */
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
      className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[#120f17]/75 pointer-events-none"
    >
      <div
        style={{
          width: `${progress}%`,
          transition: 'width 130ms cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        className="h-full bg-gradient-to-r from-[#2b1650] via-[#a855f7] to-[#f0e1ff] shadow-[0_0_14px_rgba(168,85,247,0.75)]"
      />
    </div>
  );
}

/**
 * ScrollReveal: Revela secções ou blocos com mola suave e entrada em cascata ao entrar no ecrã.
 */
function ScrollReveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0px) scale(1)' : 'translateY(22px) scale(0.985)',
        transition: `opacity 680ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, transform 720ms cubic-bezier(0.34, 1.45, 0.64, 1) ${delay}ms`
      }}
      className={className}
    >
      {children}
    </div>
  );
}

/**
 * ReactBitsButton: Botão com compressão elástica (spring scale), brilho shimmer opcional e onda radial (ripple).
 */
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
        transform: isPressed && !disabled ? 'scale(0.945)' : 'scale(1)',
        transition:
          'transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 220ms ease, border-color 220ms ease, box-shadow 260ms ease'
      }}
      className={`group relative inline-flex items-center justify-center gap-1.5 overflow-hidden select-none will-change-transform cursor-pointer ${className}`}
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

/**
 * SpotlightCard: Superfície translúcida de vidro violeta-nocturno com halo de luz no ponteiro e mola ao clique.
 */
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
          ? 'scale(0.985)'
          : spot.active
          ? 'translateY(-4px) scale(1.006)'
          : 'translateY(0px) scale(1)',
        transition:
          'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1), border-color 260ms ease, box-shadow 300ms ease'
      }}
      className={`relative overflow-hidden rounded-3xl will-change-transform ${className}`}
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

/**
 * AnimatedSegmentedPill: Seletor segmentado com polegar deslizante em violeta luminoso e mola suave.
 */
function AnimatedSegmentedPill({ options, value, onChange }) {
  const containerRef = useRef(null);
  const btnRefs = useRef({});
  const [thumbStyle, setThumbStyle] = useState({ left: 4, width: 0, opacity: 0 });

  useEffect(() => {
    const activeEl = btnRefs.current[value];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) return;

    const containerRect = containerEl.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();

    setThumbStyle({
      left: activeRect.left - containerRect.left,
      width: activeRect.width,
      opacity: 1
    });
  }, [value, options]);

  useEffect(() => {
    const handleResize = () => {
      const activeEl = btnRefs.current[value];
      const containerEl = containerRef.current;
      if (!activeEl || !containerEl) return;
      const containerRect = containerEl.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setThumbStyle({
        left: activeRect.left - containerRect.left,
        width: activeRect.width,
        opacity: 1
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [value]);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#120f17]/85 backdrop-blur-md border border-[#a855f7]/25 shadow-inner"
    >
      <div
        aria-hidden="true"
        style={{
          transform: `translateX(${thumbStyle.left - 4}px)`,
          width: `${thumbStyle.width}px`,
          opacity: thumbStyle.opacity,
          transition:
            'transform 360ms cubic-bezier(0.34, 1.56, 0.64, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease'
        }}
        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] shadow-[0_0_24px_rgba(168,85,247,0.48)] z-0"
      />

      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            ref={(node) => {
              btnRefs.current[opt.id] = node;
            }}
            type="button"
            onClick={() => onChange(opt.id)}
            style={{
              transform: active ? 'scale(1)' : 'scale(0.97)',
              transition: 'transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1), color 200ms ease'
            }}
            className={`relative z-10 rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
              active
                ? 'text-[#120f17]'
                : 'text-[#d8c7eb]/75 hover:text-[#f0e1ff]'
            }`}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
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

// ============================================================================
// JOGOS REAIS DE HOJE (09 DE DEZEMBRO DE 2026 — WET)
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
  const [games, setGames] = useState(INITIAL_AI_GAMES);
  const [selectedDate, setSelectedDate] = useState(() => getTodayISOLisbon());
  const dailyCacheRef = useRef({});
  const initialAutoLoadRef = useRef(false);
  const [sportFilter, setSportFilter] = useState('Todos');
  const [marketFilter, setMarketFilter] = useState('Todos');
  const [expandedCards, setExpandedCards] = useState({});
  const [editingGameId, setEditingGameId] = useState(null);
  const [editDraft, setEditDraft] = useState({ selection: '', odd: '' });
  const [slip, setSlip] = useState([
    { ...INITIAL_AI_GAMES[0], useSafe: false },
    { ...INITIAL_AI_GAMES[4], useSafe: false }
  ]);
  const [stake, setStake] = useState(20);
  const [mobileSlipOpen, setMobileSlipOpen] = useState(false);

  // Estados de IA e Pesquisa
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

  // Estados do Formulário Sob Pedido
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

  // Gerar datas rápidas dinamicamente a partir de HOJE (Hoje, Amanhã, +2 dias, +3 dias)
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

  // Keyframes React Bits (Ripple, Shimmer Sweep, Stagger Reveal & Glow Pulse)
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
        70% {
          opacity: 0;
        }
        100% {
          transform: translateX(65%) skewX(-14deg);
          opacity: 0;
        }
      }
      @keyframes rbStaggerEnter {
        0% {
          opacity: 0;
          transform: translateY(18px) scale(0.972);
        }
        100% {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      @keyframes rbAuraPulse {
        0%, 100% {
          opacity: 0.45;
          transform: scale(1);
        }
        50% {
          opacity: 0.75;
          transform: scale(1.03);
        }
      }
      .rb-stagger-item {
        animation: rbStaggerEnter 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      const sportOk = sportFilter === 'Todos' || g.sport === sportFilter;
      const marketOk = marketFilter === 'Todos' || g.marketCategory === marketFilter;
      return sportOk && marketOk;
    });
  }, [games, sportFilter, marketFilter]);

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

  // Chamada resiliente à API Gemini através do endpoint serverless /api/gemini na Vercel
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
        const webSources = chunks
          .map((c) => c?.web?.uri)
          .filter(Boolean)
          .map((uri) => {
            try {
              return new URL(uri).hostname.replace(/^www\./, '');
            } catch {
              return null;
            }
          })
          .filter(Boolean);

        return { text, sources: [...new Set(webSources)] };
      } catch (err) {
        if (attempt === retries) throw err;
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    }
    throw new Error('Falha na ligação à IA');
  };

  // Gerar sugestões do dia com Gemini + Google Search (1 única chamada por data + cache)
  const handleGenerateDailyAIPicks = async (targetDateISO = selectedDate, forceRefresh = false) => {
    const targetNextISO = getNextDateISO(targetDateISO);
    const d1Short = formatDatePT(targetDateISO);
    const d2Short = formatDatePT(targetNextISO);
    const d1Full = formatFullDatePT(targetDateISO);
    const d2Full = formatFullDatePT(targetNextISO);

    if (!forceRefresh && Array.isArray(dailyCacheRef.current[targetDateISO]) && dailyCacheRef.current[targetDateISO].length > 0) {
      const cached = dailyCacheRef.current[targetDateISO];
      setGames(cached);
      setAiError('');
      setAiStatusMessage(
        `${cached.length} jogos em cache • Futebol ${d1Short} & Basquete ${d1Short}/${d2Short}`
      );
      return;
    }

    setIsGeneratingDaily(true);
    setAiError('');
    setAiStatusMessage(
      `A pesquisar calendário real de Futebol (${d1Short}) e Basquete (Noite ${d1Short} / Madrug. ${d2Short})...`
    );

    try {
      // Passo 1: Pesquisa factual livre no Google Search (sem restrição de JSON) para evitar jogos inventados
      const factualSystemPrompt = `És um verificador rigoroso de calendários desportivos oficiais.
Data atual de referência: ${formatFullDatePT(targetDateISO)}.
Regras absolutas:
- Pesquisa na web os jogos OFICIAIS marcados EXATAMENTE para:
  1) FUTEBOL: dia ${d1Full} (fuso horário WET / Lisboa / Londres).
  2) BASQUETE (NBA / NCAA): noite de ${d1Full} e madrugada/manhã de ${d2Full} (WET).
- NÃO inventes clássicos nem jogos de outras datas. Se uma competição não tiver jogos nesse dia, não a incluas.
- Lista apenas jogos cujo confronto e data confirmaste nos resultados de pesquisa, indicando para cada um: Desporto, Competição, Hora WET e Confronto exato (Equipa Casa vs Equipa Fora).`;

      const factualUserPrompt = `Pesquisa no Google o calendário oficial de jogos de Futebol de ${d1Full} e de Basquete (NBA e NCAA) da noite de ${d1Full} / madrugada de ${d2Full} (WET). Lista apenas os jogos reais confirmados.`;

      const factualRes = await callGeminiAPI(
        {
          contents: [{ parts: [{ text: factualUserPrompt }] }],
          tools: [{ google_search: {} }],
          systemInstruction: { parts: [{ text: factualSystemPrompt }] },
          generationConfig: { temperature: 0 }
        },
        1
      );

      // Passo 2: Estruturar exclusivamente os jogos confirmados no Passo 1 em JSON conciso
      const systemPrompt = `Editor quantitativo do ProEdge AI (pt-PT).
Converte EXCLUSIVAMENTE os jogos reais listados abaixo para um array JSON válido.
PROIBIDO adicionar, inventar ou substituir equipas que não estejam na lista verificada.
Sê conciso nos textos (máximo 12 palavras por bullet e 1 frase curta no aiVerdict).
Responde APENAS com o array JSON:
[
  {
    "id": "string",
    "sport": "Futebol" ou "Basquete",
    "competition": "Competição",
    "time": "Hora WET ex: '20:00 (${d1Short})'",
    "match": "Equipa A vs Equipa B",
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
    "verifiedSource": "domínio real da fonte"
  }
]`;

      const userPrompt = `Calendário real verificado para ${d1Full}:\n\n${factualRes.text}\n\nGera o JSON estrito apenas com estes jogos.`;

      const structuredRes = await callGeminiAPI(
        {
          contents: [{ parts: [{ text: userPrompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { temperature: 0.1 }
        },
        1
      );

      const parsed = parseAIJson(structuredRes.text);
      const allSources = [...new Set([...(factualRes.sources || []), ...(structuredRes.sources || [])])];

      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed.map((item, idx) => ({
          id: item.id || `ai-gen-${Date.now()}-${idx}`,
          sport: item.sport === 'Basquete' ? 'Basquete' : 'Futebol',
          competition: item.competition || 'Competição Oficial',
          time:
            item.time ||
            (item.sport === 'Basquete' ? `01:00 (Madrug. ${d2Short})` : `20:00 (${d1Short})`),
          match: item.match || 'Jogo Verificado',
          marketCategory: ['Vencedor / DNB', 'Handicaps', 'Golos / Pontos', 'Cantos'].includes(
            item.marketCategory
          )
            ? item.marketCategory
            : 'Vencedor / DNB',
          selection: item.selection || 'Vencedor',
          odd: Number(item.odd) || 1.65,
          modelProb: Math.min(95, Math.max(58, Number(item.modelProb) || 75)),
          safeSelection: item.safeSelection || 'Linha Conservadora',
          safeOdd: Number(item.safeOdd) || 1.30,
          safeProb: Math.min(98, Math.max(68, Number(item.safeProb) || 85)),
          statsBullets: Array.isArray(item.statsBullets)
            ? item.statsBullets
            : ['Análise estatística concluída pela IA.'],
          keyTags: Array.isArray(item.keyTags) ? item.keyTags : ['Calendário Verificado'],
          aiVerdict: item.aiVerdict || 'Seleção fundamentada no calendário oficial.',
          verifiedSource: item.verifiedSource || allSources[0] || 'espn.com'
        }));

        dailyCacheRef.current[targetDateISO] = normalized;
        setGames(normalized);
        setAiStatusMessage(
          `${normalized.length} jogos reais confirmados • Futebol ${d1Short} & Basquete ${d1Short}/${d2Short}`
        );
      } else {
        throw new Error('Formato inesperado');
      }
    } catch (err) {
      const detail = err?.message ? ` (${err.message})` : '';
      setAiError(
        `Não foi possível atualizar o calendário em tempo real para ${d1Short}${detail}.`
      );
      setAiStatusMessage(
        `Jornada ${d1Short} (Futebol) • Noite ${d1Short} & Madrug. ${d2Short} (Basquete)`
      );
    } finally {
      setIsGeneratingDaily(false);
    }
  };

  // Trocar data e disparar atualização inteligente
  const handleSelectDate = (newDateISO) => {
    if (!newDateISO || newDateISO === selectedDate) return;
    setSelectedDate(newDateISO);
    handleGenerateDailyAIPicks(newDateISO);
  };

  // Carrega automaticamente a jornada real de hoje assim que o utilizador entra no painel
  useEffect(() => {
    if (!authUser || initialAutoLoadRef.current) return;
    initialAutoLoadRef.current = true;
    handleGenerateDailyAIPicks(todayISO);
  }, [authUser, todayISO]);

  // Analisar jogo específico pedido pelo utilizador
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
      scrollToSection('jogos-analises');
    } catch {
      const fallbackGame = buildFallbackCustomGame(matchQuery, matchContext);
      setGames((prev) => [fallbackGame, ...prev]);
      setExpandedCards((prev) => ({ ...prev, [fallbackGame.id]: true }));
      setSlip((prev) => [...prev, { ...fallbackGame, useSafe: false }]);
      setSlipAuditResult(null);
      setMatchQuery('');
      setMatchContext('');
      scrollToSection('jogos-analises');
    } finally {
      setIsAnalyzingSingle(false);
    }
  };

  // Operações no boletim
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

  // Análise de risco e métricas da múltipla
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

  // Auditar boletim com Gemini IA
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
        {/* Fundo WebGL 2 EtherFabric */}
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
          <div className="absolute inset-0 bg-[#120f17]/45 backdrop-blur-[1px]" />
        </div>

        <div className="relative z-10 w-full max-w-md rb-stagger-item">
          <SpotlightCard
            spotlightColor="rgba(168, 85, 247, 0.28)"
            className="bg-[#120f17]/85 backdrop-blur-2xl border border-[#a855f7]/40 p-7 sm:p-9 shadow-[0_28px_70px_rgba(18,15,23,0.85)] space-y-6"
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
        {/* Véu etéreo para reforçar a legibilidade dos cartões em vidro escuro */}
        <div className="absolute inset-0 bg-[#120f17]/40 backdrop-blur-[1px]" />
      </div>

      {/* Barra de Progresso de Scroll */}
      <ScrollProgressBar />

      {/* ====================================================================
          1. NAVEGAÇÃO SUPERIOR DE WEBSITE (TOP NAVBAR)
         ==================================================================== */}
      <header className="sticky top-0 z-40 bg-[#120f17]/75 backdrop-blur-xl border-b border-[#a855f7]/25 shadow-[0_8px_32px_rgba(18,15,23,0.55)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Identidade Editorial */}
          <a
            href="#destaques-ia"
            className="flex items-center gap-3 group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#a855f7] via-[#c084fc] to-[#f0e1ff] flex items-center justify-center shadow-[0_0_26px_rgba(168,85,247,0.45)] transition-transform duration-300 group-hover:scale-105">
              <Cpu className="w-5 h-5 text-[#120f17] stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black tracking-tight text-[#f0e1ff]">
                  ProEdge{' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c084fc] via-[#a855f7] to-[#f0e1ff]">
                    AI
                  </span>
                </span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#d8c7eb]/70 hidden sm:block">
                Sports Intelligence Portal
              </span>
            </div>
          </a>

          {/* Links de Navegação do Website */}
          <nav className="hidden md:flex items-center gap-1 bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 px-2 py-1.5 rounded-2xl">
            {[
              { id: 'destaques-ia', label: 'Destaques IA' },
              { id: 'jogos-analises', label: 'Jogos & Análises' },
              { id: 'analisar-jogo', label: 'Analisar Jogo' },
              { id: 'como-funciona', label: 'Como Funciona' }
            ].map((nav) => (
              <ReactBitsButton
                key={nav.id}
                onClick={() => scrollToSection(nav.id)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-[#d8c7eb]/80 hover:text-[#f0e1ff] hover:bg-[#a855f7]/20"
              >
                {nav.label}
              </ReactBitsButton>
            ))}
          </nav>

          {/* Estado Gemini & Acesso Rápido ao Boletim */}
          <div className="flex items-center gap-2.5">
            <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#2b1650]/55 backdrop-blur-md border border-[#a855f7]/30 text-[11px] font-semibold text-[#e9d8ff]">
              <span className="w-2 h-2 rounded-full bg-[#c084fc] animate-ping" />
              <span>{aiStatusMessage}</span>
            </div>

            <ReactBitsButton
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileSlipOpen(true);
                } else {
                  scrollToSection('boletim-multiplo');
                }
              }}
              className="px-3.5 py-2 rounded-2xl bg-[#2b1650]/65 hover:bg-[#2b1650]/90 backdrop-blur-md border border-[#a855f7]/35 text-xs font-extrabold text-[#f0e1ff]"
            >
              <Layers className="w-4 h-4 text-[#c084fc]" />
              <span>Boletim</span>
              <span className="px-2 py-0.5 text-[11px] font-black rounded-full bg-gradient-to-r from-[#a855f7] to-[#f0e1ff] text-[#120f17]">
                {slip.length}
              </span>
            </ReactBitsButton>

            <ReactBitsButton
              onClick={handleLogout}
              title={`Terminar sessão (${authUser})`}
              className="px-3 py-2 rounded-2xl bg-[#2b1650]/55 hover:bg-rose-500/20 backdrop-blur-md border border-[#a855f7]/30 hover:border-rose-400/45 text-xs font-bold text-[#d8c7eb] hover:text-rose-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </ReactBitsButton>
          </div>
        </div>
      </header>

      {/* ====================================================================
          2. HERO SECTION EDITORIAL DE WEBSITE DESPORTIVO
         ==================================================================== */}
      <section
        id="destaques-ia"
        className="relative z-10 border-b border-[#a855f7]/20 bg-gradient-to-b from-[#120f17]/55 via-[#2b1650]/25 to-[#120f17]/65 backdrop-blur-sm"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Texto Editorial e Ações */}
            <div className="lg:col-span-7 space-y-5 rb-stagger-item">
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#a855f7]/20 backdrop-blur-md border border-[#c084fc]/40 text-[#f0e1ff] text-xs font-extrabold uppercase tracking-wider shadow-[0_0_20px_rgba(168,85,247,0.22)]">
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
                Escolhe o dia da jornada para Futebol e Basquete. No basquetebol, o motor IA agrupa automaticamente os jogos da noite do dia escolhido e da madrugada/manhã do dia seguinte (WET).
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <ReactBitsButton
                  onClick={() => handleGenerateDailyAIPicks(selectedDate, true)}
                  disabled={isGeneratingDaily}
                  shimmer={true}
                  className="px-5 py-3 rounded-2xl bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#f0e1ff] text-[#120f17] text-xs sm:text-sm font-black shadow-[0_0_30px_rgba(168,85,247,0.45)] hover:shadow-[0_0_40px_rgba(240,225,255,0.4)] disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${isGeneratingDaily ? 'animate-spin' : ''}`} />
                  <span>
                    {isGeneratingDaily
                      ? `A Pesquisar Jornada ${selectedDayShort}...`
                      : `Atualizar Jogos de ${selectedDayShort} com IA`}
                  </span>
                </ReactBitsButton>

                <ReactBitsButton
                  onClick={() => scrollToSection('analisar-jogo')}
                  className="px-5 py-3 rounded-2xl bg-[#2b1650]/65 hover:bg-[#2b1650]/90 backdrop-blur-md border border-[#a855f7]/40 hover:border-[#f0e1ff]/60 text-[#f0e1ff] text-xs sm:text-sm font-extrabold"
                >
                  <Search className="w-4 h-4 text-[#c084fc] transition-transform duration-300 group-hover:scale-110" />
                  <span>Analisar Confronto Sob Pedido</span>
                </ReactBitsButton>
              </div>
            </div>

            {/* Painel Destaque Editorial (Cartaz do Dia) */}
            <div className="lg:col-span-5">
              <SpotlightCard
                spotlightColor="rgba(168, 85, 247, 0.28)"
                className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/35 p-6 shadow-[0_20px_50px_rgba(18,15,23,0.65)] space-y-5"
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
                  <div className="bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 rounded-2xl p-3.5 transition-transform duration-300 hover:-translate-y-0.5">
                    <div className="text-[11px] font-bold text-[#d8c7eb]/80">Futebol ({selectedDayShort})</div>
                    <div className="text-2xl font-black text-[#c084fc] mt-1">
                      {games.filter((g) => g.sport === 'Futebol').length}
                    </div>
                    <div className="text-[10px] text-[#d8c7eb]/70 mt-0.5">Golos & Cantos</div>
                  </div>

                  <div className="bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 rounded-2xl p-3.5 transition-transform duration-300 hover:-translate-y-0.5">
                    <div className="text-[11px] font-bold text-[#d8c7eb]/80">Basquete</div>
                    <div className="text-2xl font-black text-[#f0e1ff] mt-1">
                      {games.filter((g) => g.sport === 'Basquete').length}
                    </div>
                    <div className="text-[10px] text-[#c084fc] mt-0.5">
                      Noite {selectedDayShort} / Madrug. {nextDayShort}
                    </div>
                  </div>

                  <div className="bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 rounded-2xl p-3.5 transition-transform duration-300 hover:-translate-y-0.5">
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

                <div className="bg-[#120f17]/75 backdrop-blur-md border border-[#a855f7]/25 rounded-2xl p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#d8c7eb]/80">
                    <span className="font-bold text-[#f0e1ff] block">Regra Horária WET Ativa:</span>
                    Futebol dia {selectedDayShort} • NBA/NCAA noite de {selectedDayShort} até madrugada de {nextDayShort}
                  </div>
                  <ReactBitsButton
                    onClick={() => scrollToSection('jogos-analises')}
                    className="px-3 py-2 rounded-xl bg-[#2b1650]/80 hover:bg-[#a855f7]/35 border border-[#a855f7]/35 text-[#f0e1ff] text-xs font-extrabold shrink-0"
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

      {/* ====================================================================
          3. SECÇÃO PRINCIPAL: JOGOS & ANÁLISES + BOLETIM MÚLTIPLO STICKY
         ==================================================================== */}
      <main id="jogos-analises" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {aiError && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-500/15 backdrop-blur-md border border-rose-400/40 flex items-center justify-between gap-3 text-xs text-rose-100">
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

        {/* Seletor de Data da Jornada (Futebol + Noite/Madrugada no Basquete) */}
        <div className="bg-[#120f17]/80 backdrop-blur-xl border border-[#a855f7]/30 rounded-3xl p-4 sm:p-5 mb-6 shadow-[0_14px_40px_rgba(18,15,23,0.6)]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#c084fc]">
                <Calendar className="w-4 h-4" />
                <span>Seleção de Dia da Jornada (Horário WET)</span>
              </div>
              <p className="text-xs text-[#e6d5ff]/85">
                <span className="font-bold text-[#f0e1ff]">⚽ Futebol:</span> jogos de{' '}
                <span className="text-[#c084fc] font-bold">{formatFullDatePT(selectedDate)}</span>
                {'  •  '}
                <span className="font-bold text-[#f0e1ff]">🏀 Basquete:</span> noite de{' '}
                <span className="text-[#c084fc] font-bold">{selectedDayShort}</span> e madrugada/manhã de{' '}
                <span className="text-[#f0e1ff] font-bold">{nextDayShort}</span>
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

        {/* Cabeçalho da Secção + Filtros */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-[#c084fc]">
              Painel Estatístico • Jornada {selectedDayShort}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#f0e1ff] mt-1">
              Jogos & Análises Selecionadas
            </h2>
          </div>

          <AnimatedSegmentedPill
            value={sportFilter}
            onChange={setSportFilter}
            options={[
              { id: 'Todos', label: `Todos (${games.length})` },
              {
                id: 'Futebol',
                label: `Futebol (${games.filter((g) => g.sport === 'Futebol').length})`,
                icon: <span>⚽</span>
              },
              {
                id: 'Basquete',
                label: `Basquete (${games.filter((g) => g.sport === 'Basquete').length})`,
                icon: <span>🏀</span>
              }
            ]}
          />
        </div>

        {/* Barra Secundária de Filtros por Mercado */}
        <div className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/25 rounded-2xl p-3.5 mb-6 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#d8c7eb]/80">
            <Filter className="w-3.5 h-3.5 text-[#c084fc]" />
            <span>Filtrar Mercado:</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['Todos', 'Vencedor / DNB', 'Handicaps', 'Golos / Pontos', 'Cantos'].map((mkt) => {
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

        {/* Layout de Website: 2 Colunas de Cartões (8 cols) + Boletim Sticky (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Grelha de Jogos (2 colunas em ecrãs médios/grandes) */}
          <div className="lg:col-span-8">
            {isGeneratingDaily ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/25 rounded-3xl p-5 animate-pulse space-y-3"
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
            ) : filteredGames.length === 0 ? (
              <SpotlightCard className="bg-[#120f17]/80 backdrop-blur-xl border border-[#a855f7]/30 p-10 text-center space-y-3">
                <p className="text-sm text-[#d8c7eb]/80">
                  Nenhum jogo corresponde aos filtros atuais.
                </p>
                <ReactBitsButton
                  onClick={() => {
                    setSportFilter('Todos');
                    setMarketFilter('Todos');
                  }}
                  className="mx-auto px-4 py-2 rounded-xl bg-[#2b1650]/75 border border-[#a855f7]/35 text-xs font-bold text-[#f0e1ff]"
                >
                  Limpar Filtros
                </ReactBitsButton>
              </SpotlightCard>
            ) : (
              <div
                key={`${sportFilter}-${marketFilter}`}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {filteredGames.map((game, index) => {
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
                        className={`w-full flex flex-col justify-between bg-[#120f17]/75 backdrop-blur-xl border p-5 shadow-[0_14px_38px_rgba(18,15,23,0.55)] ${
                          inSlip
                            ? 'border-[#c084fc] shadow-[0_0_30px_rgba(168,85,247,0.3)]'
                            : 'border-[#a855f7]/25 hover:border-[#c084fc]/55'
                        }`}
                      >
                        <div>
                          {/* Topo do Cartão */}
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

                          {/* Competição e Confronto */}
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

                          {/* Caixa de Sugestão Principal com Transição Suave e Edição Rápida */}
                          {editingGameId === game.id ? (
                            <div className="bg-[#2b1650]/70 backdrop-blur-md border border-[#c084fc] rounded-2xl p-3.5 space-y-2.5 mb-3">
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
                                    setEditDraft((prev) => ({ ...prev, selection: e.target.value }))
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
                            <div className="bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 group-hover:border-[#c084fc]/50 transition-colors duration-300 rounded-2xl p-3.5 flex items-center justify-between gap-3 mb-3">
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

                        {/* Ações e Detalhes Estatísticos */}
                        <div className="space-y-3 pt-2 border-t border-[#a855f7]/20">
                          <div className="flex items-center justify-between gap-2">
                            <ReactBitsButton
                              onClick={() =>
                                setExpandedCards((prev) => ({ ...prev, [game.id]: !isExpanded }))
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

                          {/* Painel Expansível com Estatísticas & Alternativa Segura */}
                          {isExpanded && (
                            <div className="bg-[#120f17]/80 backdrop-blur-md border border-[#a855f7]/25 rounded-2xl p-3.5 space-y-2.5 text-xs rb-stagger-item">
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
                                  <span>{inSlip && slipItem?.useSafe ? 'Ativa' : 'Usar Segura'}</span>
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
            className={`lg:col-span-4 lg:sticky lg:top-20 ${
              mobileSlipOpen
                ? 'fixed inset-0 z-50 bg-[#120f17]/95 backdrop-blur-xl p-4 overflow-y-auto lg:static lg:bg-transparent lg:p-0'
                : 'hidden lg:block'
            }`}
          >
            <SpotlightCard
              spotlightColor="rgba(168, 85, 247, 0.24)"
              className="bg-[#120f17]/80 backdrop-blur-xl border border-[#a855f7]/35 shadow-[0_24px_60px_rgba(18,15,23,0.75)]"
            >
              {/* Cabeçalho do Boletim */}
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

                <div className="flex items-center gap-1.5">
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
                  <ReactBitsButton
                    onClick={() => setMobileSlipOpen(false)}
                    className="lg:hidden p-1.5 rounded-xl bg-[#2b1650] text-[#f0e1ff]"
                  >
                    <X className="w-4 h-4" />
                  </ReactBitsButton>
                </div>
              </div>

              {/* Perfil de Risco */}
              {slip.length > 0 && (
                <div className="px-4 py-2.5 bg-[#120f17]/60 border-b border-[#a855f7]/20 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#d8c7eb]/80">Nível de Exposição:</span>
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

              {/* Seleções do Bilhete */}
              <div className="p-4 space-y-2.5 max-h-[340px] overflow-y-auto">
                {slip.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <Layers className="w-8 h-8 text-[#c084fc]/60 mx-auto" />
                    <p className="text-sm font-extrabold text-[#f0e1ff]">Boletim Vazio</p>
                    <p className="text-xs text-[#d8c7eb]/75 max-w-[230px] mx-auto">
                      Adiciona seleções dos jogos ao lado para calcular a odd combinada e auditar o risco.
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
                        className="bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/25 hover:border-[#c084fc]/50 transition-colors duration-200 rounded-2xl p-3 space-y-2 rb-stagger-item"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#120f17]/80 text-[#e6d5ff] border border-[#a855f7]/25">
                                {item.sport}
                              </span>
                              <span className="text-[11px] text-[#d8c7eb]/75">{item.time} WET</span>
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
                            <span className="text-[10px] text-[#d8c7eb]/75">IA {activeProb}%</span>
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

              {/* Auditoria IA & Alertas Automáticos */}
              {slip.length > 0 && (
                <div className="px-4 pb-4 space-y-3">
                  <ReactBitsButton
                    onClick={handleAuditSlipWithAI}
                    disabled={isAuditingSlip}
                    shimmer={true}
                    className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#2b1650]/90 via-[#a855f7]/45 to-[#2b1650]/90 hover:from-[#a855f7]/45 hover:to-[#a855f7]/60 border border-[#c084fc]/45 text-[#f0e1ff] text-xs font-extrabold disabled:opacity-60"
                  >
                    <Bot
                      className={`w-4 h-4 text-[#f0e1ff] ${isAuditingSlip ? 'animate-spin' : ''}`}
                    />
                    <span>{isAuditingSlip ? 'A Auditar Boletim...' : 'Auditar Boletim com IA'}</span>
                  </ReactBitsButton>

                  {slipAuditResult && (
                    <div className="p-3.5 rounded-2xl bg-[#120f17]/85 backdrop-blur-md border border-[#c084fc]/45 space-y-2 text-xs rb-stagger-item">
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

              {/* Resumo Financeiro da Múltipla */}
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
                        onChange={(e) => setStake(Math.max(0, parseFloat(e.target.value) || 0))}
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
                      <span className="text-sm font-bold text-[#f0e1ff]">Retorno Potencial:</span>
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

      {/* ====================================================================
          4. SECÇÃO DEDICADA: ANALISAR JOGO SOB PEDIDO COM IA
         ==================================================================== */}
      <ScrollReveal>
        <section
          id="analisar-jogo"
          className="relative z-10 border-t border-[#a855f7]/25 bg-[#120f17]/60 backdrop-blur-md py-12 sm:py-16"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <SpotlightCard
              spotlightColor="rgba(168, 85, 247, 0.28)"
              className="bg-[#120f17]/80 backdrop-blur-xl border border-[#a855f7]/35 p-6 sm:p-10 shadow-[0_24px_64px_rgba(18,15,23,0.7)]"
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
                    Escreve o nome de qualquer jogo de Futebol ou Basquete (NBA ou NCAA). A Gemini AI pesquisa estatísticas reais via Google Search e adiciona o relatório diretamente ao painel e ao teu boletim.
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
                        placeholder="Ex.: USC Trojans vs San Diego"
                        className="w-full bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/30 focus:border-[#c084fc] transition-colors duration-200 rounded-2xl px-4 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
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
                        className="w-full bg-[#2b1650]/45 backdrop-blur-md border border-[#a855f7]/30 focus:border-[#c084fc] transition-colors duration-200 rounded-2xl px-4 py-3 text-sm text-[#f0e1ff] placeholder-[#d8c7eb]/45 outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#d8c7eb]/75">
                      <span>Sugestões rápidas:</span>
                      {['USC Trojans vs San Diego', 'VfB Stuttgart vs Lille', 'Arkansas Razorbacks'].map(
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
      </ScrollReveal>

      {/* ====================================================================
          5. SECÇÃO EDITORIAL: METODOLOGIA & PROTEÇÃO DE RISCO
         ==================================================================== */}
      <ScrollReveal delay={80}>
        <section
          id="como-funciona"
          className="relative z-10 border-t border-[#a855f7]/20 bg-[#120f17]/50 backdrop-blur-sm py-12 sm:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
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
                className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/25 p-6 space-y-3"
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
                className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/25 p-6 space-y-3"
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
                className="bg-[#120f17]/75 backdrop-blur-xl border border-[#a855f7]/25 p-6 space-y-3"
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
      </ScrollReveal>

      {/* ====================================================================
          6. FOOTER INSTITUCIONAL DE WEBSITE
         ==================================================================== */}
      <footer className="relative z-10 border-t border-[#a855f7]/25 bg-[#120f17]/85 backdrop-blur-xl py-8">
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