import React, { Component, lazy, Suspense, useEffect, useRef } from 'react';
import './threeui-student.css';
import { cn } from '../../utils/format';

/* ======================== SAFE WEBGL ERROR BOUNDARY ======================== */

class WebGLShaderBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

/* ======================== CUSTOM 60FPS GLSL SILK AURORA SHADER ======================== */
/* Ultra-smooth flowing multi-layered aurora curtains + soft luminous bokeh — zero harsh lines */

const AURORA_VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const AURORA_FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;
  uniform float u_hueShift;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  vec3 hueRotate(vec3 col, float angle) {
    const vec3 k = vec3(0.57735, 0.57735, 0.57735);
    float cosA = cos(angle);
    return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(1.0, u_resolution.y);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    float t = u_time * 0.22;
    vec2 mOffset = (u_mouse - 0.5) * 0.28;

    // Domain-warped silky liquid silk field
    vec2 q = vec2(
      fbm(p * 1.45 + vec2(t * 0.45, -t * 0.25) + mOffset),
      fbm(p * 1.45 + vec2(-t * 0.35, t * 0.40) + vec2(4.2, 1.9))
    );
    vec2 r = vec2(
      fbm(p * 1.85 + 2.1 * q + vec2(1.7, 9.2) + t * 0.18),
      fbm(p * 1.85 + 2.1 * q + vec2(8.3, 2.8) - t * 0.14)
    );
    float f = fbm(p * 1.65 + 1.85 * r);

    // Smooth curved aurora ribbon wave sweeping across right/top
    float wave1 = sin(p.x * 2.1 + t * 1.2 + q.x * 2.6) * 0.22;
    float band1 = exp(-pow((p.y - wave1 - 0.08) * 3.1, 2.0));

    float wave2 = cos(p.x * 1.65 - t * 0.95 + r.y * 2.8) * 0.26;
    float band2 = exp(-pow((p.y - wave2 + 0.12) * 2.8, 2.0));

    // Deep luxury midnight-sapphire base
    vec3 deepBase = vec3(0.025, 0.055, 0.165);
    vec3 royalBlue = vec3(0.09, 0.26, 0.68);
    vec3 electricCyan = vec3(0.08, 0.72, 0.94);
    vec3 softViolet = vec3(0.39, 0.28, 0.88);
    vec3 emeraldMint = vec3(0.08, 0.82, 0.66);

    vec3 col = mix(deepBase, royalBlue, smoothstep(0.18, 0.82, f));
    col = mix(col, softViolet, smoothstep(0.35, 0.88, q.y) * 0.58);
    col += electricCyan * band1 * (0.42 + 0.35 * r.x);
    col += emeraldMint * band2 * (0.28 + 0.32 * q.x);

    // Soft interactive mouse aura glow
    vec2 mPos = vec2((u_mouse.x - 0.5) * aspect, u_mouse.y - 0.5);
    float mouseGlow = exp(-dot(p - mPos, p - mPos) * 2.8);
    col += vec3(0.18, 0.58, 0.95) * mouseGlow * 0.28;

    // Gentle radial vignette so edges stay sleek & glossy
    float vig = 1.0 - smoothstep(0.45, 1.35, length(p * vec2(0.72, 1.05)));
    col *= mix(0.68, 1.08, vig);

    // Optional subtle hue shift for subpage themes
    if (abs(u_hueShift) > 0.001) {
      col = hueRotate(col, u_hueShift);
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

export const SilkAuroraCanvas: React.FC<{
  hueShift?: number;
  className?: string;
}> = ({ hueShift = 0, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hueRef = useRef(hueShift);

  useEffect(() => {
    hueRef.current = hueShift;
  }, [hueShift]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return undefined;

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, AURORA_VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, AURORA_FRAGMENT_SHADER);
    if (!vs || !fs) return undefined;

    const program = gl.createProgram();
    if (!program) return undefined;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return undefined;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const mouseLoc = gl.getUniformLocation(program, 'u_mouse');
    const hueLoc = gl.getUniformLocation(program, 'u_hueShift');

    let targetMouseX = 0.72;
    let targetMouseY = 0.56;
    let mouseX = 0.72;
    let mouseY = 0.56;

    const resize = () => {
      // Soft aurora waves look identical at lower scale while cutting GPU fragment load drastically
      const scale = window.innerWidth < 768 ? 0.36 : 0.72;
      const w = Math.max(1, Math.floor(canvas.clientWidth * scale));
      const h = Math.max(1, Math.floor(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let inView = true;
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    let docHidden = document.hidden;
    const onVisChange = () => {
      docHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisChange);

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        targetMouseX = (e.clientX - rect.left) / rect.width;
        targetMouseY = 1.0 - (e.clientY - rect.top) / rect.height;
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render);
      if (!inView || docHidden) return;
      // Smooth 30fps cap for slow ambient aurora waves (cuts GPU load in half with zero visual drop)
      if (now - lastDraw < 33) return;
      lastDraw = now;

      mouseX += (targetMouseX - mouseX) * 0.06;
      mouseY += (targetMouseY - mouseY) * 0.06;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(timeLoc, (now - start) / 1000);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(mouseLoc, mouseX, mouseY);
      gl.uniform1f(hueLoc, hueRef.current);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={cn('block h-full w-full', className)}
      aria-hidden="true"
    />
  );
};

/* ======================== LAZY SMOOTH THREEUI WEBGL SHADERS ======================== */

const LazyRibbonField = lazy(() =>
  import('@designcodeio/threeui/components/RibbonFieldBackground').then((m) => ({
    default: m.RibbonFieldBackground,
  }))
);

const LazyStreamConvergence = lazy(() =>
  import('@designcodeio/threeui/components/StreamConvergenceBackground').then((m) => ({
    default: m.StreamConvergenceBackground,
  }))
);

const LazyEmeraldHorizon = lazy(() =>
  import('@designcodeio/threeui/components/EmeraldHorizonBackground').then((m) => ({
    default: m.EmeraldHorizonBackground,
  }))
);

const LazyLiquidForm = lazy(() =>
  import('@designcodeio/threeui/components/LiquidFormBackground').then((m) => ({
    default: m.LiquidFormBackground,
  }))
);

const LazyLightRays = lazy(() => import('../reactbits/LightRays'));

export type ThreeUIShaderVariant =
  | 'aurora'
  | 'rays'
  | 'ribbon'
  | 'stream'
  | 'horizon'
  | 'liquid';

const MobileCssAurora: React.FC<{
  variant: ThreeUIShaderVariant;
  hue?: number;
}> = ({ variant, hue = 0 }) => {
  const meshStyle =
    variant === 'horizon'
      ? 'radial-gradient(120% 85% at 88% 12%, rgba(16,185,129,0.42), transparent 58%), radial-gradient(95% 75% at 15% 88%, rgba(56,189,248,0.34), transparent 56%), radial-gradient(85% 65% at 55% 42%, rgba(37,99,235,0.32), transparent 62%)'
      : variant === 'liquid'
        ? 'radial-gradient(110% 80% at 85% 18%, rgba(129,140,248,0.44), transparent 58%), radial-gradient(95% 75% at 16% 84%, rgba(56,189,248,0.36), transparent 56%), radial-gradient(80% 60% at 52% 45%, rgba(99,102,241,0.30), transparent 62%)'
        : variant === 'rays'
          ? 'conic-gradient(from 195deg at 50% -10%, transparent 0deg, rgba(56,189,248,0.36) 24deg, transparent 54deg, rgba(99,102,241,0.30) 82deg, transparent 118deg), radial-gradient(90% 70% at 85% 20%, rgba(14,165,233,0.36), transparent 60%)'
          : 'radial-gradient(115% 85% at 86% 14%, rgba(14,165,233,0.46), transparent 58%), radial-gradient(95% 75% at 14% 86%, rgba(52,211,153,0.28), transparent 58%), radial-gradient(85% 65% at 56% 42%, rgba(99,102,241,0.34), transparent 62%)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        backgroundImage: meshStyle,
        filter: hue ? `hue-rotate(${Math.round(hue)}deg)` : undefined,
      }}
    />
  );
};

export const ThreeUIHeroShader: React.FC<{
  variant?: ThreeUIShaderVariant;
  hue?: number;
  opacity?: number;
  allowMobileWebGL?: boolean;
  className?: string;
}> = ({ variant = 'rays', hue = 0, opacity = 0.92, allowMobileWebGL = false, className }) => {
  const isNativeBase = variant === 'aurora';
  const isMobileScreen =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || !window.matchMedia('(pointer: fine)').matches);

  if (isMobileScreen && !allowMobileWebGL) {
    return (
      <div
        aria-hidden="true"
        style={{ opacity }}
        className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      >
        <MobileCssAurora variant={variant} hue={hue} />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{ opacity }}
      className={cn(
        'tui-webgl-fill pointer-events-none absolute inset-0 overflow-hidden',
        !isNativeBase && 'mix-blend-screen',
        className
      )}
    >
      <WebGLShaderBoundary>
        {variant === 'aurora' ? (
          <SilkAuroraCanvas hueShift={(hue * Math.PI) / 180} />
        ) : (
          <Suspense fallback={null}>
            {variant === 'rays' && (
              <LazyLightRays
                raysOrigin="top-center"
                raysColor="#38bdf8"
                raysSpeed={1.15}
                lightSpread={1.15}
                rayLength={2.1}
                rayDensity={1.05}
                glow={0.95}
                haze={0.55}
                atmosphere={0.48}
                pulsating
                followMouse
                mouseInfluence={0.22}
                clickPulse
                className="h-full w-full"
              />
            )}
            {variant === 'ribbon' && (
              <LazyRibbonField
                speed={0.85}
                pointerAmount={1.35}
                brightness={1.18}
                saturation={1.25}
                hue={hue}
                opacity={0.96}
              />
            )}
            {variant === 'stream' && (
              <LazyStreamConvergence
                speed={0.8}
                fidelity={0.75}
                scale={1.15}
                brightness={1.22}
                saturation={1.28}
                hue={hue}
                opacity={0.95}
              />
            )}
            {variant === 'horizon' && (
              <LazyEmeraldHorizon
                speed={0.85}
                waveScale={1.12}
                glow={1.3}
                vignette={0.55}
                hue={hue}
              />
            )}
            {variant === 'liquid' && (
              <LazyLiquidForm
                speed={0.8}
                morph={1.2}
                noiseScale={1.12}
                mouseAmount={0.28}
                metal={1.22}
                tintHue={215}
                tintAmount={0.58}
              />
            )}
          </Suspense>
        )}
      </WebGLShaderBoundary>
    </div>
  );
};

/* ======================== THREEUI SIGNATURE BUTTONS ======================== */

export type ThreeUIButtonVariant =
  | 'meridian'
  | 'aster'
  | 'lumen'
  | 'trochil'
  | 'attune';

export interface ThreeUIButtonProps {
  variant?: ThreeUIButtonVariant;
  children: React.ReactNode;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  badge?: React.ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  className?: string;
}

export const ThreeUIButton: React.FC<ThreeUIButtonProps> = ({
  variant = 'meridian',
  children,
  icon,
  trailingIcon,
  badge,
  onClick,
  type = 'button',
  disabled = false,
  className,
}) => {
  if (variant === 'meridian') {
    return (
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={cn('tui-btn tui-btn--meridian', className)}
      >
        <span className="tui-btn__led" aria-hidden="true" />
        <span className="tui-btn__content">
          {icon}
          <span>{children}</span>
          {badge}
        </span>
      </button>
    );
  }

  if (variant === 'aster') {
    return (
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={cn('tui-btn tui-btn--aster', className)}
      >
        <span className="inline-flex items-center gap-2">
          {icon}
          <span>{children}</span>
          {badge}
        </span>
        {trailingIcon && <span className="tui-btn__chip">{trailingIcon}</span>}
      </button>
    );
  }

  if (variant === 'lumen') {
    return (
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={cn('tui-btn tui-btn--lumen', className)}
      >
        {icon}
        <span>{children}</span>
        {badge}
        <i className="tui-btn__ring" aria-hidden="true" />
      </button>
    );
  }

  if (variant === 'trochil') {
    return (
      <button
        type={type}
        disabled={disabled}
        onClick={onClick}
        className={cn('tui-btn tui-btn--trochil', className)}
      >
        <span className="relative z-10 inline-flex items-center gap-2">
          {icon}
          <span>{children}</span>
          {trailingIcon}
          {badge}
        </span>
      </button>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn('tui-btn tui-btn--attune', className)}
    >
      {icon}
      <span>{children}</span>
      {badge}
    </button>
  );
};

/* ======================== THREEUI SPRING SQUASH-STRETCH TOGGLE ======================== */

export const ThreeUISpringToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  className?: string;
}> = ({ checked, onChange, ariaLabel, className }) => {
  const switchRef = useRef<HTMLButtonElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const control = switchRef.current;
    const thumb = thumbRef.current;
    if (!control || !thumb) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const target = checked ? 1 : 0;
    let value = Number(thumb.dataset.progress ?? (checked ? 1 : 0));
    let velocity = Number(thumb.dataset.velocity ?? 0);
    let handle = 0;
    let last = performance.now();

    const apply = (progress: number, speed: number) => {
      const travel = Math.max(0, control.clientWidth - 6 - thumb.offsetWidth);
      const lean = Math.min(1, Math.abs(speed) / 6);
      const scaleX = 1 + lean * 0.18;
      const scaleY = 1 - lean * 0.11;
      thumb.style.transformOrigin = speed >= 0 ? 'right center' : 'left center';
      thumb.style.transform = `translate3d(${(progress * travel).toFixed(2)}px, 0, 0) scale(${scaleX.toFixed(
        4
      )}, ${scaleY.toFixed(4)})`;
    };

    if (reduceMotion) {
      thumb.dataset.progress = String(target);
      thumb.dataset.velocity = '0';
      apply(target, 0);
      return undefined;
    }

    const step = (now: number) => {
      const delta = Math.min(0.032, (now - last) / 1000);
      last = now;
      const stiffness = 215;
      const damping = 19.5;
      velocity += ((target - value) * stiffness - velocity * damping) * delta;
      value += velocity * delta;
      thumb.dataset.progress = String(value);
      thumb.dataset.velocity = String(velocity);
      apply(value, velocity);
      if (Math.abs(target - value) < 0.0006 && Math.abs(velocity) < 0.006) {
        value = target;
        velocity = 0;
        thumb.dataset.progress = String(target);
        thumb.dataset.velocity = '0';
        apply(target, 0);
        return;
      }
      handle = window.requestAnimationFrame(step);
    };

    handle = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(handle);
  }, [checked]);

  return (
    <button
      ref={switchRef}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-state={checked ? 'on' : 'off'}
      onClick={() => onChange(!checked)}
      className={cn('tui-toggle', className)}
    >
      <span className="tui-toggle__track" aria-hidden="true" />
      <span ref={thumbRef} className="tui-toggle__thumb" aria-hidden="true">
        <span className="tui-toggle__mark">
          <svg viewBox="0 0 24 24" data-mark="check" aria-hidden="true">
            <path d="M5 12.8 9.6 17.4 19 8" />
          </svg>
          <svg viewBox="0 0 24 24" data-mark="dash" aria-hidden="true">
            <path d="M6.5 12h11" />
          </svg>
        </span>
      </span>
    </button>
  );
};
