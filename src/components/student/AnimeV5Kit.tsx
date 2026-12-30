import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  createDraggable,
  createScope,
  scrambleText,
  splitText,
  spring,
  stagger,
  svg,
} from 'animejs';
import { Move } from 'lucide-react';
import { cn } from '../../utils/format';

/* ======================== 1. ANIME.JS v5.1 SPLIT-TEXT HEADLINE ======================== */

export const AnimeSplitHeadline: React.FC<{
  text: string;
  className?: string;
}> = ({ text, className }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrMobile =
      typeof window !== 'undefined' &&
      (!window.matchMedia('(pointer: fine)').matches || window.innerWidth < 768);
    if (reduceMotion || isTouchOrMobile) return undefined;

    const scope = createScope({ root: el }).add(() => {
      const split = splitText(el, {
        chars: { wrap: 'clip' },
        words: false,
      });

      if (split.chars.length > 0) {
        animate(split.chars, {
          y: ['115%', '0%'],
          opacity: [0, 1],
          duration: 720,
          delay: stagger(32),
          ease: spring({ bounce: 0.34, duration: 640 }),
        });
      }

      return () => {
        split.revert();
      };
    });

    return () => {
      scope.revert();
    };
  }, [text]);

  return (
    <span ref={ref} className={cn('inline-block', className)}>
      {text}
    </span>
  );
};

/* ======================== 2. ANIME.JS v5.1 CYBER SCRAMBLE CODE ======================== */

export const AnimeScrambleCode: React.FC<{
  value: string;
  className?: string;
}> = ({ value, className }) => {
  const ref = useRef<HTMLSpanElement>(null);

  const runScramble = () => {
    const el = ref.current;
    if (!el) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrMobile =
      typeof window !== 'undefined' &&
      (!window.matchMedia('(pointer: fine)').matches || window.innerWidth < 768);
    if (reduceMotion || isTouchOrMobile) {
      el.textContent = value;
      return;
    }

    animate(el, {
      textContent: scrambleText({
        text: value,
        chars: 'A-Z0-9',
        from: 'left',
      }),
      duration: 680,
      ease: 'outQuad',
    });
  };

  useEffect(() => {
    runScramble();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span
      ref={ref}
      onMouseEnter={runScramble}
      title="Rê chuột để chạy hiệu ứng giải mã Anime.js v5.1"
      className={cn('cursor-pointer', className)}
    >
      {value}
    </span>
  );
};

/* ======================== 3. ANIME.JS v5.1 SPRING-DRAGGABLE NFC CARD ======================== */

export const AnimeDraggableStage: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrMobile =
      typeof window !== 'undefined' &&
      (!window.matchMedia('(pointer: fine)').matches || window.innerWidth < 768);
    if (reduceMotion || isTouchOrMobile) return undefined;

    const draggable = createDraggable(el, {
      container: [0, 0, 0, 0],
      containerFriction: 0.78,
      dragSpeed: 0.85,
      dragThreshold: 6,
      releaseEase: spring({ bounce: 0.45, duration: 600 }),
      cursor: true,
      onGrab: () => setDragging(true),
      onRelease: () => setDragging(false),
    });

    return () => {
      draggable.revert();
    };
  }, []);

  return (
    <div className={cn('relative select-none', className)}>
      <div
        ref={cardRef}
        className={cn(
          'relative rounded-2xl transition-shadow duration-200',
          dragging && 'z-30 shadow-[0_32px_70px_-12px_rgba(56,189,248,0.58)] ring-1 ring-sky-300/60'
        )}
      >
        {children}
      </div>

      <div className="pointer-events-none mt-2 hidden items-center justify-end gap-1.5 text-[10px] font-medium text-sky-200/75 md:flex">
        <Move className="h-3 w-3 text-sky-300" />
        <span>
          {dragging
            ? 'Đang kéo vật lý đàn hồi · Thả tay để bật về!'
            : 'Kéo thả thẻ đàn hồi · Anime.js v5.1'}
        </span>
      </div>
    </div>
  );
};

/* ======================== 4. ANIME.JS v5.1 RADIAL LAUNCHPAD WAVE HOOK ======================== */

export function useAnimeLaunchpadWave() {
  const containerRef = useRef<HTMLDivElement>(null);

  const triggerWave = (originIndex: number) => {
    const container = containerRef.current;
    if (!container) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const orbs = container.querySelectorAll<HTMLElement>('[data-anime-orb]');
    if (orbs.length === 0) return;

    animate(orbs, {
      y: [
        { to: -9, duration: 190, ease: 'outQuad' },
        { to: 0, duration: 480, ease: spring({ bounce: 0.48, duration: 480 }) },
      ],
      scale: [
        { to: 1.12, duration: 190, ease: 'outQuad' },
        { to: 1, duration: 480, ease: spring({ bounce: 0.42, duration: 480 }) },
      ],
      delay: stagger(44, { from: originIndex }),
      composition: 'replace',
    });
  };

  return { containerRef, triggerWave };
}

/* ======================== 5. ANIME.JS v5.1 SVG DRAWABLE IOT ENERGY CIRCUIT ======================== */

export interface IoTCircuitBranch {
  id: string;
  label: string;
  active: boolean;
  color: string;
}

export const AnimeIoTCircuitSvg: React.FC<{
  branches: IoTCircuitBranch[];
  totalWatts: number;
}> = ({ branches, totalWatts }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  const activeKey = branches.map((b) => (b.active ? '1' : '0')).join('');

  useEffect(() => {
    const root = svgRef.current;
    if (!root) return undefined;

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouchOrMobile =
      typeof window !== 'undefined' &&
      (!window.matchMedia('(pointer: fine)').matches || window.innerWidth < 768);
    if (reduceMotion || isTouchOrMobile) return undefined;

    const scope = createScope({ root }).add(() => {
      const activePaths = root.querySelectorAll<SVGPathElement>(
        'path[data-circuit-active="true"]'
      );

      if (activePaths.length > 0) {
        const drawables = svg.createDrawable(activePaths);
        animate(drawables, {
          draw: ['0 0', '0 0.72', '1 1'],
          duration: 1850,
          delay: stagger(240),
          ease: 'inOutSine',
          loop: true,
        });
      }

      const activeNodes = root.querySelectorAll<SVGCircleElement>(
        'circle[data-node-active="true"]'
      );
      if (activeNodes.length > 0) {
        animate(activeNodes, {
          scale: [0.85, 1.38, 0.85],
          opacity: [0.55, 1, 0.55],
          duration: 1500,
          delay: stagger(180),
          ease: 'inOutSine',
          loop: true,
        });
      }
    });

    return () => {
      scope.revert();
    };
  }, [activeKey]);

  const pathDefs = [
    'M 34 30 C 90 30, 110 12, 180 12 L 290 12',
    'M 34 30 L 290 30',
    'M 34 30 C 90 30, 110 48, 180 48 L 290 48',
  ];
  const nodeY = [12, 30, 48];

  return (
    <div className="relative mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#050d24]/75 px-3.5 py-2.5">
      <div className="mb-1 flex items-center justify-between text-[10px]">
        <span className="font-semibold text-sky-200">
          Mạch phân phối điện SVG động · Anime.js v5.1
        </span>
        <span className="font-mono text-emerald-300">
          {branches.filter((b) => b.active).length}/{branches.length} nhánh đang cấp điện ·{' '}
          {totalWatts}W
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 320 60"
        className="h-12 w-full overflow-visible"
        aria-label="Mạch phân phối điện phòng KTX mô phỏng bằng Anime.js"
      >
        {/* Source power bus node */}
        <circle cx="22" cy="30" r="10" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="1.5" />
        <circle cx="22" cy="30" r="4" fill="#38bdf8" />

        {branches.slice(0, 3).map((b, idx) => {
          const d = pathDefs[idx];
          const y = nodeY[idx];
          return (
            <g key={b.id}>
              {/* Base dim wire */}
              <path
                d={d}
                fill="none"
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Animated Anime.js Drawable Energy Beam */}
              <path
                d={d}
                fill="none"
                stroke={b.color}
                strokeWidth={b.active ? '2.8' : '0'}
                strokeLinecap="round"
                data-circuit-active={b.active ? 'true' : 'false'}
                style={{
                  filter:
                    b.active && typeof window !== 'undefined' && window.innerWidth >= 768
                      ? `drop-shadow(0 0 6px ${b.color})`
                      : undefined,
                  opacity: b.active ? 1 : 0,
                }}
              />
              {/* Endpoint status node */}
              <circle
                cx="298"
                cy={y}
                r="4.5"
                fill={b.active ? b.color : '#334155'}
                data-node-active={b.active ? 'true' : 'false'}
                style={{ transformOrigin: `298px ${y}px` }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
