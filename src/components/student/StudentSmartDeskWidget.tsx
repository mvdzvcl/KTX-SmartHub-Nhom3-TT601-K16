import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CloudRain,
  Coffee,
  Droplets,
  Flame,
  Gauge,
  LampDesk,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Thermometer,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { cn, formatCurrency } from '../../utils/format';
import { useDorm } from '../../context/DormContext';
import { AnimatedNumber, EASE_UNSLOP } from '../motion/MotionPrimitives';
import { Badge } from '../ui';
import { AnimatedBorderCard, RadarPulseBadge } from './StudentFx';
import { ThreeUIButton, ThreeUISpringToggle } from './ThreeUIShowcaseKit';
import { AnimeIoTCircuitSvg } from './AnimeV5Kit';
import ElectricBorder from '../reactbits/ElectricBorder';

type FocusPreset = 'exam25' | 'deep50' | 'break5';
type SoundscapeMode = 'off' | 'rain' | 'alpha' | 'cafe';

const FOCUS_PRESETS: Record<
  FocusPreset,
  { label: string; minutes: number; desc: string }
> = {
  exam25: { label: 'Ôn thi 25p', minutes: 25, desc: 'Tập trung chuẩn Pomodoro' },
  deep50: { label: 'Đồ án 50p', minutes: 50, desc: 'Chuyên sâu không gián đoạn' },
  break5: { label: 'Giải lao 5p', minutes: 5, desc: 'Thư giãn mắt & giãn cơ' },
};

interface StudentSmartDeskWidgetProps {
  roomId?: string;
  roomCode?: string;
  onSessionComplete?: (minutes: number) => void;
}

export const StudentSmartDeskWidget: React.FC<StudentSmartDeskWidgetProps> = ({
  roomId = 'r-a1-101',
  roomCode = 'A1-101',
  onSessionComplete,
}) => {
  const { roomIotStates, updateRoomIotState } = useDorm();
  const iotCardRef = useRef<HTMLDivElement>(null);
  const [iotVisible, setIotVisible] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const node = iotCardRef.current;
    if (!node) return undefined;
    const io = new IntersectionObserver(
      (entries) => setIotVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.05 }
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const iotRow = useMemo(
    () => roomIotStates.find((s) => s.roomId === roomId),
    [roomIotStates, roomId]
  );

  /* ---- 1. Smart Room IoT Devices & Live Power Telemetry (Synced to Supabase!) ---- */
  const acOn = iotRow?.acOn ?? true;
  const acTemp = iotRow?.acTemp ?? 26;
  const deskLampOn = iotRow?.deskLampOn ?? true;
  const heaterOn = iotRow?.heaterOn ?? false;
  const completedSessions = iotRow?.pomodoroSessions ?? 2;

  const setAcOn = (next: boolean) => updateRoomIotState(roomId, { acOn: next });
  const setDeskLampOn = (next: boolean) => updateRoomIotState(roomId, { deskLampOn: next });
  const setHeaterOn = (next: boolean) => updateRoomIotState(roomId, { heaterOn: next });
  const incrementPomodoro = () =>
    updateRoomIotState(roomId, { pomodoroSessions: completedSessions + 1 });

  const devices = useMemo(
    () => [
      {
        id: 'ac',
        name: `Điều hòa Inverter ${acTemp}°C`,
        sub: 'Chế độ Eco tiết kiệm điện',
        watts: 820,
        on: acOn,
        toggle: setAcOn,
        icon: Snowflake,
        tone: 'from-sky-400 to-blue-600',
      },
      {
        id: 'lamp',
        name: 'Đèn bàn học LED 5000K',
        sub: 'Ánh sáng chống mỏi mắt',
        watts: 24,
        on: deskLampOn,
        toggle: setDeskLampOn,
        icon: LampDesk,
        tone: 'from-amber-400 to-orange-500',
      },
      {
        id: 'heater',
        name: 'Bình nóng lạnh thông minh',
        sub: heaterOn ? 'Đang đun · Nên tắt sau 15p' : 'Đang ở chế độ chờ an toàn',
        watts: 1250,
        on: heaterOn,
        toggle: setHeaterOn,
        icon: Flame,
        tone: 'from-rose-400 to-pink-600',
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [acOn, acTemp, deskLampOn, heaterOn, roomId]
  );

  const baseStandbyWatts = 48; // Wifi router + fridge standby
  const liveWatts =
    baseStandbyWatts +
    devices.reduce((sum, d) => sum + (d.on ? d.watts : 0), 0);
  const maxWatts = 2200;
  const loadPct = Math.min(100, Math.round((liveWatts / maxWatts) * 100));
  const dailyEstVnd = Math.round(((liveWatts / 1000) * 6.5) * 3500);
  const roomTemp = acOn ? 25.2 : 28.6;

  const powerRadius = 42;
  const powerCirc = 2 * Math.PI * powerRadius;
  const powerOffset = powerCirc * (1 - loadPct / 100);
  const loadTone =
    loadPct >= 75 ? '#fb7185' : loadPct >= 45 ? '#38bdf8' : '#34d399';

  /* ---- 2. KTX Pomodoro Focus Studio + Optional Gentle WebAudio ---- */
  const [preset, setPreset] = useState<FocusPreset>('exam25');
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [soundscape, setSoundscape] = useState<SoundscapeMode>('off');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioCleanupRef = useRef<(() => void) | null>(null);

  const totalPresetSeconds = FOCUS_PRESETS[preset].minutes * 60;
  const focusProgress = Math.max(
    0,
    Math.min(1, 1 - secondsLeft / Math.max(1, totalPresetSeconds))
  );
  const focusRadius = 48;
  const focusCirc = 2 * Math.PI * focusRadius;
  const focusOffset = focusCirc * (1 - focusProgress);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          incrementPomodoro();
          onSessionComplete?.(FOCUS_PRESETS[preset].minutes);
          return FOCUS_PRESETS[preset].minutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, preset, onSessionComplete]);

  // Clean gentle synthesized focus soundscape (strictly user-activated, zero external files)
  useEffect(() => {
    if (audioCleanupRef.current) {
      audioCleanupRef.current();
      audioCleanupRef.current = null;
    }
    if (soundscape === 'off') return undefined;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return undefined;

      const ctx = audioCtxRef.current ?? new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const master = ctx.createGain();
      master.gain.value = 0.035;
      master.connect(ctx.destination);

      if (soundscape === 'alpha') {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.value = 216;
        osc2.frequency.value = 226; // 10Hz Alpha binaural beat
        osc1.connect(master);
        osc2.connect(master);
        osc1.start();
        osc2.start();
        audioCleanupRef.current = () => {
          try {
            osc1.stop();
            osc2.stop();
            osc1.disconnect();
            osc2.disconnect();
            master.disconnect();
          } catch {
            // ignore
          }
        };
      } else {
        // Soft filtered brown-like noise for gentle rain / cozy cafe ambience
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = soundscape === 'rain' ? 620 : 380;

        source.connect(filter);
        filter.connect(master);
        source.start();

        audioCleanupRef.current = () => {
          try {
            source.stop();
            source.disconnect();
            filter.disconnect();
            master.disconnect();
          } catch {
            // ignore
          }
        };
      }
    } catch {
      // gracefully ignore audio errors
    }

    return () => {
      if (audioCleanupRef.current) {
        audioCleanupRef.current();
        audioCleanupRef.current = null;
      }
    };
  }, [soundscape]);

  useEffect(() => {
    return () => {
      if (audioCleanupRef.current) audioCleanupRef.current();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleSelectPreset = (next: FocusPreset) => {
    setPreset(next);
    setRunning(false);
    setSecondsLeft(FOCUS_PRESETS[next].minutes * 60);
  };

  const minsText = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsText = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* ================= LEFT (6 COLS): SMART ROOM IOT & LIVE ENERGY METER (ELECTRIC BORDER PAUSES OFFSCREEN / MOBILE) ================= */}
      <div ref={iotCardRef} className="xl:col-span-6 h-full">
        {isDesktop ? (
          <ElectricBorder
            active={iotVisible}
            color={loadPct >= 75 ? '#fb7185' : '#38bdf8'}
            glowColor={loadPct >= 75 ? '#f43f5e' : '#0ea5e9'}
            speed={loadPct >= 75 ? 1.35 : 0.8}
            chaos={loadPct >= 75 ? 0.5 : 0.28}
            thickness={1.4}
            borderRadius={16}
            interactive
            className="h-full rounded-2xl shadow-[0_22px_50px_-18px_rgba(6,18,52,0.55)]"
          >
            <div className="relative h-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#08132e] via-[#0d1d46] to-[#060f26] p-5 sm:p-6 text-white">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(14,165,233,0.26) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-[0_8px_22px_-4px_rgba(56,189,248,0.65)]">
                <Gauge className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Trạm IoT Phòng {roomCode}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-200">
                    <RadarPulseBadge active tone="blue" />
                    LIVE
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">
                  Bật/tắt thiết bị mô phỏng để xem tải điện &amp; ước tính chi phí tức thời
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.07] px-2.5 py-1 font-mono text-[11px] text-sky-200">
                <Thermometer className="h-3.5 w-3.5 text-sky-300" />
                {roomTemp.toFixed(1)}°C
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.07] px-2.5 py-1 font-mono text-[11px] text-emerald-200">
                <Droplets className="h-3.5 w-3.5 text-emerald-300" />
                61%
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
            {/* Live Power Gauge Ring */}
            <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-white/[0.12] bg-white/[0.05] p-4 backdrop-blur-md">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104">
                  <circle
                    cx="52"
                    cy="52"
                    r={powerRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="7.5"
                  />
                  <motion.circle
                    cx="52"
                    cy="52"
                    r={powerRadius}
                    fill="none"
                    stroke={loadTone}
                    strokeWidth="7.5"
                    strokeLinecap="round"
                    strokeDasharray={powerCirc}
                    animate={{ strokeDashoffset: powerOffset }}
                    transition={{ duration: 0.65, ease: EASE_UNSLOP }}
                  />
                </svg>
                <div className="absolute text-center">
                  <div className="flex items-center justify-center gap-0.5 text-amber-300">
                    <Zap className="h-3.5 w-3.5" />
                    <span className="font-mono text-xl font-bold leading-none text-white">
                      <AnimatedNumber value={liveWatts} />
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-300">Watt · {loadPct}%</p>
                </div>
              </div>

              <div className="mt-3 w-full rounded-xl border border-white/10 bg-[#050d24]/75 px-3 py-2 text-center">
                <p className="text-[10px] text-slate-400">Ước tính tiền điện / ngày</p>
                <p className="mt-0.5 font-mono text-sm font-bold text-sky-300">
                  ~<AnimatedNumber value={dailyEstVnd} formatter={formatCurrency} />
                </p>
              </div>
            </div>

            {/* 3 Interactive IoT Switches */}
            <div className="sm:col-span-7 space-y-2.5">
              {devices.map((dev) => {
                const Icon = dev.icon;
                return (
                  <motion.div
                    key={dev.id}
                    whileHover={{ x: 2 }}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                      dev.on
                        ? 'border-sky-400/35 bg-white/[0.09]'
                        : 'border-white/10 bg-white/[0.04]'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md transition-opacity',
                          dev.tone,
                          !dev.on && 'opacity-40 grayscale'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {dev.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-300">
                          {dev.sub} ·{' '}
                          <span className="font-mono text-sky-300">{dev.watts}W</span>
                        </p>
                      </div>
                    </div>
                    <ThreeUISpringToggle
                      checked={dev.on}
                      onChange={dev.toggle}
                      ariaLabel={`Bật tắt ${dev.name}`}
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>

            {/* Live Anime.js v5.1 SVG Drawable Electric Energy Flow Circuit */}
            <div className="relative z-10">
              <AnimeIoTCircuitSvg
                totalWatts={liveWatts}
                branches={[
                  { id: 'ac', label: 'Điều hòa', active: acOn, color: '#38bdf8' },
                  { id: 'lamp', label: 'Đèn bàn', active: deskLampOn, color: '#fbbf24' },
                  { id: 'heater', label: 'Nóng lạnh', active: heaterOn, color: '#fb7185' },
                ]}
              />
            </div>
          </div>
        </ElectricBorder>
        ) : (
          <div
            className={cn(
              'relative h-full overflow-hidden rounded-2xl border bg-gradient-to-br from-[#08132e] via-[#0d1d46] to-[#060f26] p-5 text-white shadow-[0_18px_40px_-16px_rgba(6,18,52,0.55)]',
              loadPct >= 75 ? 'border-rose-400/60' : 'border-sky-400/40'
            )}
          >
            <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white">
                  <Gauge className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-white">Trạm IoT Phòng {roomCode}</h2>
                  <p className="text-[11px] text-slate-300">
                    {roomTemp.toFixed(1)}°C · {liveWatts}W ({loadPct}%) · ~{formatCurrency(dailyEstVnd)}/ngày
                  </p>
                </div>
              </div>
              <Badge variant={loadPct >= 75 ? 'danger' : 'indigo'}>{liveWatts}W</Badge>
            </div>
            <div className="mt-4 space-y-2">
              {devices.map((dev) => {
                const Icon = dev.icon;
                return (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white', dev.tone, !dev.on && 'opacity-40 grayscale')}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{dev.name}</p>
                        <p className="truncate font-mono text-[10px] text-sky-300">{dev.watts}W</p>
                      </div>
                    </div>
                    <ThreeUISpringToggle checked={dev.on} onChange={dev.toggle} ariaLabel={`Bật tắt ${dev.name}`} />
                  </div>
                );
              })}
            </div>
            <AnimeIoTCircuitSvg
              totalWatts={liveWatts}
              branches={[
                { id: 'ac', label: 'Điều hòa', active: acOn, color: '#38bdf8' },
                { id: 'lamp', label: 'Đèn bàn', active: deskLampOn, color: '#fbbf24' },
                { id: 'heater', label: 'Nóng lạnh', active: heaterOn, color: '#fb7185' },
              ]}
            />
          </div>
        )}
      </div>

      {/* ================= RIGHT (6 COLS): KTX POMODORO FOCUS STUDIO ================= */}
      <AnimatedBorderCard
        tone="violet"
        className="xl:col-span-6 shadow-[0_22px_50px_-18px_rgba(16,12,56,0.5)]"
        innerClassName="p-0 bg-[#121036]"
      >
        <div className="relative h-full overflow-hidden rounded-[14.5px] bg-gradient-to-br from-[#121036] via-[#1a174c] to-[#0a0f29] p-6 text-white">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(99,102,241,0.28) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-600 text-white shadow-[0_8px_22px_-4px_rgba(129,140,248,0.65)]">
                <Timer className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white">
                    Góc Tự Học Pomodoro KTX
                  </h2>
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                    {completedSessions} phiên hôm nay
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-300">
                  {FOCUS_PRESETS[preset].desc} · Kèm âm thanh tập trung không gian
                </p>
              </div>
            </div>

            {/* Preset Switcher */}
            <div className="inline-flex rounded-xl border border-white/[0.12] bg-white/[0.06] p-1">
              {(Object.keys(FOCUS_PRESETS) as FocusPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectPreset(key)}
                  className={cn(
                    'rounded-lg px-2 py-1 text-[11px] font-medium transition-colors',
                    preset === key
                      ? 'bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  )}
                >
                  {FOCUS_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
            {/* Glowing Circular Countdown Ring */}
            <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-white/[0.12] bg-white/[0.05] p-4 backdrop-blur-md">
              <div className="relative flex h-32 w-32 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 116 116">
                  <defs>
                    <linearGradient id="ktxFocusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#f472b6" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="58"
                    cy="58"
                    r={focusRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="7"
                  />
                  <motion.circle
                    cx="58"
                    cy="58"
                    r={focusRadius}
                    fill="none"
                    stroke="url(#ktxFocusGrad)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={focusCirc}
                    animate={{ strokeDashoffset: focusOffset }}
                    transition={{ duration: 0.4 }}
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="font-mono text-2xl font-bold tracking-tight text-white tabular-nums">
                    {minsText}:{secsText}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-indigo-200">
                    {running ? 'Đang tập trung...' : 'Sẵn sàng học'}
                  </p>
                </div>
              </div>
            </div>

            {/* Timer Controls + Ambient Focus Soundscape */}
            <div className="sm:col-span-7 space-y-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <ThreeUIButton
                  variant="meridian"
                  icon={running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  onClick={() => setRunning((r) => !r)}
                  className="h-10 px-4 text-xs"
                >
                  {running ? 'Tạm dừng' : 'Bắt đầu học'}
                </ThreeUIButton>

                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(FOCUS_PRESETS[preset].minutes * 60);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-3 text-xs font-medium text-slate-200 hover:bg-white/15"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Đặt lại</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    incrementPomodoro();
                    setSecondsLeft(FOCUS_PRESETS[preset].minutes * 60);
                    onSessionComplete?.(FOCUS_PRESETS[preset].minutes);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Xong phiên</span>
                </button>
              </div>

              {/* Ambient Soundscape Chips */}
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium text-white">
                    {soundscape === 'off' ? (
                      <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-sky-300" />
                    )}
                    Âm thanh tập trung không gian
                  </span>
                  <span className="font-mono text-[10px] text-indigo-300">
                    {soundscape === 'off' ? 'Đang tắt' : 'Đang phát êm dịu'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {(
                    [
                      { id: 'off' as const, label: 'Yên tĩnh', icon: VolumeX },
                      { id: 'rain' as const, label: 'Mưa KTX', icon: CloudRain },
                      { id: 'alpha' as const, label: 'Sóng Alpha', icon: Waves },
                      { id: 'cafe' as const, label: 'Cafe ấm', icon: Coffee },
                    ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = soundscape === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSoundscape(item.id)}
                        className={cn(
                          'flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all',
                          active
                            ? 'border-sky-400/50 bg-sky-500/25 text-white shadow-sm'
                            : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10'
                        )}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-indigo-200/90">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Hoàn thành 1 phiên tự học để ghi nhận chuỗi chăm chỉ cùng bạn phòng!</span>
              </div>
            </div>
          </div>
        </div>
      </AnimatedBorderCard>
    </div>
  );
};
