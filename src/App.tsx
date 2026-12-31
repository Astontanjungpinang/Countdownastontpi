import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine, type SoundMode } from './audio/soundEngine';
import {
  Canvas3DBackground,
  type Canvas3DBackgroundHandle,
} from './components/Canvas3DBackground';
import { CountdownCard } from './components/CountdownCard';
import { FinalTenOverlay } from './components/FinalTenOverlay';

interface TimeBreakdown {
  daysNum: number;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  totalSeconds: number;
  remainingMs: number;
}

const SOUND_MODE_OPTIONS: { id: SoundMode; label: string }[] = [
  { id: 'tick', label: 'Detak Jam' },
  { id: 'beep', label: 'Beep' },
  { id: 'both', label: 'Keduanya' },
];

const ASTON_LOGO_URL = '/assets/aistudio/Aston_df09b55c.PNG';

function getTimezoneLabel(): string {
  const offsetMinutes = -new Date().getTimezoneOffset();
  if (offsetMinutes === 420) return 'WIB';
  if (offsetMinutes === 480) return 'WITA';
  if (offsetMinutes === 540) return 'WIT';
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(
      new Date()
    );
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? 'Local';
  } catch {
    return 'Local';
  }
}

function formatTargetDateLine(targetMs: number, tzLabel: string): string {
  try {
    const dateStr = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(targetMs));
    return `${dateStr} · pukul 00:00 ${tzLabel}`;
  } catch {
    return `1 Jan ${new Date(targetMs).getFullYear()} · pukul 00:00 ${tzLabel}`;
  }
}

function formatLiveClock(nowMs: number, tzLabel: string): string {
  const d = new Date(nowMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss} ${tzLabel}`;
}

function computeBreakdown(remainingMs: number): TimeBreakdown {
  const safeMs = Math.max(0, remainingMs);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const daysNum = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    daysNum,
    days: String(daysNum).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    totalSeconds,
    remainingMs: safeMs,
  };
}

export default function App() {
  const targetYear = useMemo(() => new Date().getFullYear() + 1, []);
  const realTargetMs = useMemo(
    () => new Date(`Jan 1, ${targetYear} 00:00:00`).getTime(),
    [targetYear]
  );
  const tzLabel = useMemo(() => getTimezoneLabel(), []);
  const targetDateLabel = useMemo(
    () => formatTargetDateLine(realTargetMs, tzLabel),
    [realTargetMs, tzLabel]
  );

  const [isSimulation, setIsSimulation] = useState(false);
  const [simulationTargetMs, setSimulationTargetMs] = useState<number | null>(null);
  const [isCelebration, setIsCelebration] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [userMuted, setUserMuted] = useState(false);
  const [soundMode, setSoundMode] = useState<SoundMode>('tick');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [liveClock, setLiveClock] = useState(() => formatLiveClock(Date.now(), tzLabel));

  const [time, setTime] = useState<TimeBreakdown>(() =>
    computeBreakdown(realTargetMs - Date.now())
  );

  const canvasRef = useRef<Canvas3DBackgroundHandle | null>(null);
  const lastSecondRef = useRef<number | null>(null);
  const celebrationTimersRef = useRef<number[]>([]);
  const idleTimerRef = useRef<number | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  const soundModeRef = useRef(soundMode);
  soundEnabledRef.current = soundEnabled;
  soundModeRef.current = soundMode;

  const isUrgent = !isCelebration && time.totalSeconds <= 10 && time.totalSeconds >= 1;
  const isCritical = isUrgent && time.totalSeconds <= 3;
  const showDaysCard = time.daysNum > 0;

  const clearCelebrationTimers = useCallback(() => {
    celebrationTimersRef.current.forEach((id) => window.clearTimeout(id));
    celebrationTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearCelebrationTimers();
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    };
  }, [clearCelebrationTimers]);

  // Live PC clock readout updated every second
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(formatLiveClock(Date.now(), tzLabel));
    }, 500);
    return () => window.clearInterval(id);
  }, [tzLabel]);

  // Fullscreen listener and subtle auto-hide for operator controls while fullscreen/presentation mode
  useEffect(() => {
    const startIdleHide = () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000);
    };

    const handleFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      setControlsVisible(true);
      if (active) startIdleHide();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        setIsFullscreen(false);
        setControlsVisible(true);
        if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Auto-hide controls after mouse idle whenever fullscreen/display mode is active
  useEffect(() => {
    if (!isFullscreen) {
      setControlsVisible(true);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      return;
    }

    setControlsVisible(false);
    const handleActivity = () => {
      setControlsVisible(true);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000);
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    };
  }, [isFullscreen]);

  // Countdown loop with silky requestAnimationFrame during final 10 seconds
  useEffect(() => {
    if (isCelebration) return;

    const targetMs = isSimulation && simulationTargetMs !== null ? simulationTargetMs : realTargetMs;
    let rafId = 0;
    let intervalId = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const remainingMs = targetMs - Date.now();

      if (remainingMs <= 0) {
        setIsCelebration(true);
        setTime(computeBreakdown(0));
        if (soundEnabledRef.current) {
          soundEngine.playCelebration(false);
        }
        clearCelebrationTimers();
        for (let i = 0; i < 4; i++) {
          const timerId = window.setTimeout(() => {
            canvasRef.current?.launchFirework();
          }, i * 280);
          celebrationTimersRef.current.push(timerId);
        }
        return;
      }

      const next = computeBreakdown(remainingMs);
      setTime(next);

      if (next.totalSeconds <= 10 && next.totalSeconds >= 1) {
        if (lastSecondRef.current !== next.totalSeconds) {
          lastSecondRef.current = next.totalSeconds;
          canvasRef.current?.triggerPulse(next.totalSeconds <= 3);
          if (soundEnabledRef.current) {
            soundEngine.playCountdownCue(next.totalSeconds, soundModeRef.current);
          }
        }
      } else {
        lastSecondRef.current = next.totalSeconds;
      }

      if (next.totalSeconds <= 11) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();
    intervalId = window.setInterval(() => {
      if (cancelled) return;
      const rem = targetMs - Date.now();
      if (rem <= 11500 && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      } else if (rem > 11500) {
        tick();
      }
    }, 100);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
    };
  }, [isCelebration, isSimulation, simulationTargetMs, realTargetMs, clearCelebrationTimers]);

  const handleToggleSound = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!soundEnabled) {
      await soundEngine.init();
      setSoundEnabled(true);
      setUserMuted(false);
      soundEngine.playClockTick(10, 0.9);
    } else {
      setSoundEnabled(false);
      setUserMuted(true);
    }
  };

  const handleSelectSoundMode = async (e: React.MouseEvent, mode: SoundMode) => {
    e.stopPropagation();
    setSoundMode(mode);
    soundModeRef.current = mode;

    if (!userMuted) {
      await soundEngine.init();
      setSoundEnabled(true);
      soundEngine.playCountdownCue(mode === 'beep' ? 5 : 10, mode);
    }
  };

  const handleToggleSimulation = async (e: React.MouseEvent) => {
    e.stopPropagation();
    clearCelebrationTimers();
    canvasRef.current?.clearFireworks();
    lastSecondRef.current = null;

    if (!isSimulation) {
      if (!userMuted) {
        await soundEngine.init();
        setSoundEnabled(true);
        soundEnabledRef.current = true;
      }
      const nextTarget = Date.now() + 10000;
      setIsCelebration(false);
      setSimulationTargetMs(nextTarget);
      setIsSimulation(true);
      setTime(computeBreakdown(10000));
    } else {
      setIsCelebration(false);
      setSimulationTargetMs(null);
      setIsSimulation(false);
      setTime(computeBreakdown(realTargetMs - Date.now()));
    }
  };

  const handleToggleFullscreen = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fallback: stays in clean full-screen presentation mode inside embedded preview
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Already exited presentation mode
      }
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isCelebration) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a')) return;
    canvasRef.current?.launchFirework(e.clientX, e.clientY);
  };

  return (
    <div
      onClick={handleStageClick}
      className="perspective-stage relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden px-4 py-8 sm:px-8"
    >
      <Canvas3DBackground
        ref={canvasRef}
        isCelebration={isCelebration}
        isUrgent={isUrgent}
        isCritical={isCritical}
        soundEnabled={soundEnabled}
      />

      <main className="preserve-3d relative z-10 flex w-full max-w-[1040px] flex-col items-center text-center">
        {/* ASTON Tanjung Pinang Logo Emblem */}
        <div
          className={`flex items-center justify-center transition-all duration-300 ${
            isUrgent ? 'mb-3 scale-90 sm:mb-4' : 'mb-5 sm:mb-6'
          }`}
        >
          <div className="rounded-2xl bg-white px-4 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.45)] ring-1 ring-amber-200/35 sm:px-5 sm:py-2.5">
            <img
              src={ASTON_LOGO_URL}
              alt="ASTON Tanjung Pinang Hotel & Conference Center"
              className="block h-11 w-auto object-contain sm:h-14"
            />
          </div>
        </div>

        {/* Kicker & Serif Hero Headline (hidden during enlarged 10s spotlight & celebration) */}
        {!isCelebration && !isUrgent && (
          <>
            <div className="mb-2.5 flex items-center gap-2.5 text-[0.72rem] font-medium tracking-[0.28em] text-blue-100/75 uppercase sm:text-xs">
              <span>{isSimulation ? 'Simulasi' : "New Year's Eve"}</span>
              <span aria-hidden="true" className="text-amber-300/60">
                ·
              </span>
              <span>Trans Convention Center</span>
            </div>

            <h1
              className="font-display-serif mb-8 text-[clamp(2.1rem,5.2vw,4.1rem)] leading-tight font-bold tracking-[-0.01em] text-white sm:mb-11"
              style={{
                textWrap: 'balance',
                filter: 'drop-shadow(0 10px 24px rgba(0, 8, 28, 0.65))',
              }}
            >
              <span>Menuju Tahun Baru </span>
              <span className="gold-title-gradient">{targetYear}</span>
            </h1>
          </>
        )}

        {/* Default Gala Countdown Grid: 4 cards when days > 0, 3 large cards when days === 0 */}
        {!isCelebration && !isUrgent && (
          <div
            aria-label="Hitung mundur tahun baru"
            className={`perspective-stage grid w-full ${
              showDaysCard
                ? 'max-w-[960px] grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-4'
                : 'max-w-[880px] grid-cols-3 gap-3.5 sm:gap-7'
            }`}
          >
            {showDaysCard && <CountdownCard value={time.days} label="Hari" compact />}
            <CountdownCard value={time.hours} label="Jam" compact={showDaysCard} />
            <CountdownCard value={time.minutes} label="Menit" compact={showDaysCard} />
            <CountdownCard value={time.seconds} label="Detik" compact={showDaysCard} />
          </div>
        )}

        {/* Enlarged Chronograph Spotlight during Final 10 Seconds */}
        {isUrgent && (
          <FinalTenOverlay
            secondsLeft={time.totalSeconds}
            remainingMs={time.remainingMs}
            targetYear={targetYear}
          />
        )}

        {/* Celebration Screen at 00:00 */}
        {isCelebration && (
          <section className="animate-celebration-pop w-full max-w-3xl rounded-3xl border border-amber-300/35 bg-[#041642]/75 px-5 py-10 shadow-[0_28px_70px_rgba(0,6,26,0.72)] backdrop-blur-xl sm:px-10 sm:py-12">
            <h2 className="mb-5 flex flex-nowrap items-center justify-center gap-2 whitespace-nowrap text-[clamp(1.25rem,3.6vw,2.65rem)] leading-tight font-black sm:gap-3">
              <span aria-hidden="true" className="shrink-0">
                ✨
              </span>
              <span className="font-display-serif gold-title-gradient whitespace-nowrap">
                Happy New Year {targetYear}!
              </span>
              <span aria-hidden="true" className="shrink-0">
                ✨
              </span>
            </h2>
            <div className="mx-auto max-w-xl space-y-4 text-base leading-relaxed text-blue-50/90 sm:text-lg">
              <p>
                A new year brings new hopes, new opportunities, and endless possibilities.
              </p>
              <p className="font-medium text-amber-200/95">
                Cheers to a brighter year ahead!
              </p>
              <div className="pt-2 text-sm leading-relaxed text-blue-100/80 sm:text-base">
                <p>Warm wishes,</p>
                <p className="font-semibold tracking-wide text-amber-100">
                  ASTON Tanjung Pinang Hotel &amp; Conference Center
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Event target date & live local clock readout (matching Aston Cirebon layout) */}
        {!isUrgent && !isCelebration && (
          <div className="mt-8 flex flex-col items-center gap-1.5 text-sm text-blue-100/75 sm:mt-10">
            <p className="tracking-wide">{targetDateLabel}</p>
            <p className="flex items-center gap-2 text-xs font-medium tracking-[0.1em] text-blue-100/70 tabular-nums sm:text-sm">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
              />
              <span>{liveClock}</span>
            </p>
          </div>
        )}

        {/* Operator Controls (auto-hide when idle in fullscreen mode for clean LED wall display) */}
        <div
          className={`flex flex-col items-center gap-3 overflow-hidden transition-all duration-300 ${
            isFullscreen && !controlsVisible
              ? 'pointer-events-none mt-0 max-h-0 opacity-0'
              : 'mt-6 max-h-48 opacity-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 backdrop-blur-md transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:text-sm ${
                soundEnabled
                  ? 'border-amber-300/60 bg-amber-300/18 text-amber-100 hover:bg-amber-300/25'
                  : 'border-white/18 bg-white/[0.06] text-blue-50/90 hover:border-amber-300/50 hover:bg-white/[0.12]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {soundEnabled
                  ? 'Suara Aktif'
                  : userMuted
                    ? 'Suara Dimatikan'
                    : 'Aktifkan Suara'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleSimulation}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/18 bg-white/[0.06] px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-blue-50/90 backdrop-blur-md transition-all duration-150 hover:border-amber-300/55 hover:bg-amber-300/16 hover:text-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:text-sm"
            >
              {isSimulation ? (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSimulation ? 'Kembali ke Countdown Asli' : 'Simulasi 10 Detik Terakhir'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/18 bg-white/[0.06] px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-blue-50/90 backdrop-blur-md transition-all duration-150 hover:border-amber-300/55 hover:bg-amber-300/16 hover:text-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:text-sm"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Keluar Layar Penuh' : 'Tampilan Layar Penuh'}</span>
            </button>

            <a
              href="/countdown-2027.html"
              download="countdown-2027.html"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/14 bg-white/[0.04] px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-blue-100/80 backdrop-blur-md transition-all duration-150 hover:border-amber-300/45 hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh HTML Offline</span>
            </a>
          </div>

          {/* Sound style selector */}
          <div
            role="group"
            aria-label="Pilih efek suara 10 detik terakhir"
            className="inline-flex items-center gap-1 rounded-full border border-white/14 bg-[#010a24]/55 p-1 backdrop-blur-md"
          >
            <span className="flex items-center gap-1.5 pl-3 pr-1.5 text-xs text-blue-100/55">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Efek</span>
            </span>
            {SOUND_MODE_OPTIONS.map((option) => {
              const active = soundMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={(e) => handleSelectSoundMode(e, option.id)}
                  aria-pressed={active}
                  className={`min-h-[32px] cursor-pointer rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 ${
                    active
                      ? 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/45'
                      : 'text-blue-100/65 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Bottom-right Fullscreen Toggle Button (exact match to reference) */}
      <button
        type="button"
        onClick={handleToggleFullscreen}
        aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
        title={isFullscreen ? 'Keluar layar penuh (Esc)' : 'Layar penuh'}
        className={`fixed right-6 bottom-6 z-30 flex h-12 w-12 cursor-pointer items-center justify-center rounded-xl border border-white/25 bg-white/[0.06] text-white/80 shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-md transition-all duration-200 hover:scale-105 hover:border-amber-300/60 hover:bg-white/[0.12] hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
          isFullscreen && !controlsVisible ? 'opacity-45 hover:opacity-100' : 'opacity-90'
        }`}
      >
        {isFullscreen ? (
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 4v3a2 2 0 0 1-2 2H4" />
            <path d="M15 4v3a2 2 0 0 0 2 2h3" />
            <path d="M4 15h3a2 2 0 0 1 2 2v3" />
            <path d="M20 15h-3a2 2 0 0 0-2 2v3" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 9V6a2 2 0 0 1 2-2h3" />
            <path d="M15 4h3a2 2 0 0 1 2 2v3" />
            <path d="M20 15v3a2 2 0 0 1-2 2h-3" />
            <path d="M9 20H6a2 2 0 0 1-2-2v-3" />
          </svg>
        )}
      </button>
    </div>
  );
}
