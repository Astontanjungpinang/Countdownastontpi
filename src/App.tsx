import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [liveClock, setLiveClock] = useState(() => formatLiveClock(Date.now(), tzLabel));

  const [time, setTime] = useState<TimeBreakdown>(() =>
    computeBreakdown(realTargetMs - Date.now())
  );

  const canvasRef = useRef<Canvas3DBackgroundHandle | null>(null);
  const lastSecondRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const isUrgent = !isCelebration && time.totalSeconds <= 10 && time.totalSeconds >= 1;
  const isCritical = isUrgent && time.totalSeconds <= 3;
  const showDaysCard = time.daysNum > 0;

  const unlockAudio = useCallback(async () => {
    await soundEngine.init();
    setSoundEnabled(true);
    soundEnabledRef.current = true;
  }, []);

  // Automatically unlock audio on first interaction anywhere on screen
  useEffect(() => {
    const onFirstGesture = () => {
      void unlockAudio();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstGesture);
  }, [unlockAudio]);

  // Live PC clock readout updated every second
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(formatLiveClock(Date.now(), tzLabel));
    }, 500);
    return () => window.clearInterval(id);
  }, [tzLabel]);

  // Fullscreen state + Esc fallback + silent S hotkey for simulation
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'escape' && !document.fullscreenElement) {
        setIsFullscreen(false);
      } else if (key === 's') {
        void unlockAudio();
        canvasRef.current?.clearFireworks();
        lastSecondRef.current = null;
        setIsSimulation((prev) => {
          const next = !prev;
          setIsCelebration(false);
          if (next) {
            setSimulationTargetMs(Date.now() + 10000);
            setTime(computeBreakdown(10000));
          } else {
            setSimulationTargetMs(null);
            setTime(computeBreakdown(realTargetMs - Date.now()));
          }
          return next;
        });
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [realTargetMs, unlockAudio]);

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
        canvasRef.current?.launchGrandSalvo();
        return;
      }

      const next = computeBreakdown(remainingMs);
      setTime(next);

      if (next.totalSeconds <= 10 && next.totalSeconds >= 1) {
        if (lastSecondRef.current !== next.totalSeconds) {
          lastSecondRef.current = next.totalSeconds;
          canvasRef.current?.triggerPulse(next.totalSeconds <= 3);
          if (soundEnabledRef.current) {
            soundEngine.playCountdownCue(next.totalSeconds, 'tick');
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
  }, [isCelebration, isSimulation, simulationTargetMs, realTargetMs]);

  const handleToggleSimulation = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await unlockAudio();
    canvasRef.current?.clearFireworks();
    lastSecondRef.current = null;

    if (!isSimulation) {
      setIsCelebration(false);
      setSimulationTargetMs(Date.now() + 10000);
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
    await unlockAudio();
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fallback: clean presentation mode inside embedded preview
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Already exited
      }
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    void unlockAudio();
    if (!isCelebration) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    canvasRef.current?.launchFirework(e.clientX, e.clientY);
  };

  return (
    <div
      onClick={handleStageClick}
      className="perspective-stage relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden px-4 py-3 sm:px-8"
    >
      <Canvas3DBackground
        ref={canvasRef}
        isCelebration={isCelebration}
        isUrgent={isUrgent}
        isCritical={isCritical}
        soundEnabled={soundEnabled}
      />

      <main className="preserve-3d relative z-10 flex w-full max-w-[980px] flex-col items-center text-center">
        {/* ASTON Tanjung Pinang Logo Emblem */}
        <div
          className={`flex items-center justify-center transition-all duration-300 ${
            isUrgent ? 'mb-2 scale-90 sm:mb-3' : 'mb-3.5 sm:mb-4'
          }`}
        >
          <div className="rounded-2xl bg-white px-5 py-2 shadow-[0_14px_38px_rgba(0,0,0,0.45)] ring-1 ring-amber-200/35 sm:px-6 sm:py-2.5">
            <img
              src={ASTON_LOGO_URL}
              alt="ASTON Tanjung Pinang Hotel & Conference Center"
              className="block h-11 w-auto object-contain sm:h-12"
            />
          </div>
        </div>

        {/* Kicker & Serif Hero Headline */}
        {!isCelebration && !isUrgent && (
          <>
            <div className="mb-1.5 flex items-center gap-2.5 text-[0.7rem] font-medium tracking-[0.28em] text-blue-100/75 uppercase sm:text-xs">
              <span>New Year&apos;s Eve</span>
              <span aria-hidden="true" className="text-amber-300/60">
                ·
              </span>
              <span>Trans Convention Center</span>
            </div>

            <h1
              className="font-display-serif mb-5 text-[clamp(1.9rem,4.4vw,3.45rem)] leading-tight font-bold tracking-[-0.01em] text-white sm:mb-7"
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

        {/* Gala Countdown Grid */}
        {!isCelebration && !isUrgent && (
          <div
            aria-label="Hitung mundur tahun baru"
            className={`perspective-stage grid w-full ${
              showDaysCard
                ? 'max-w-[880px] grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4'
                : 'max-w-[780px] grid-cols-3 gap-3 sm:gap-6'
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
          <section className="animate-celebration-pop w-full max-w-3xl rounded-3xl border border-amber-300/45 bg-[#031238]/60 px-5 py-8 shadow-[0_28px_70px_rgba(0,6,26,0.68),0_0_55px_rgba(242,200,107,0.16)] backdrop-blur-md sm:px-10 sm:py-10">
            <h2 className="mb-4 flex flex-nowrap items-center justify-center gap-2 whitespace-nowrap text-[clamp(1.25rem,3.6vw,2.6rem)] leading-tight font-black sm:gap-3">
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
            <div className="mx-auto max-w-xl space-y-3.5 text-base leading-relaxed text-blue-50/95 sm:text-lg">
              <p>
                A new year brings new hopes, new opportunities, and endless possibilities.
              </p>
              <p className="font-medium text-amber-200">
                Cheers to a brighter year ahead!
              </p>
              <div className="pt-2 text-sm leading-relaxed text-blue-100/85 sm:text-base">
                <p>Warm wishes,</p>
                <p className="font-semibold tracking-wide text-amber-100">
                  ASTON Tanjung Pinang Hotel &amp; Conference Center
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Event target date & live local clock readout */}
        {!isUrgent && !isCelebration && (
          <div className="mt-6 flex flex-col items-center gap-1.5 text-xs text-blue-100/75 sm:mt-8 sm:text-sm">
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
      </main>

      {/* Discreet stealth simulation icon button (nearly invisible on stage monitor, brightens on hover) */}
      <button
        type="button"
        onClick={handleToggleSimulation}
        aria-label={
          isSimulation ? 'Kembali ke countdown asli' : 'Simulasi 10 detik terakhir'
        }
        title={
          isSimulation
            ? 'Kembali ke countdown asli (S)'
            : 'Simulasi 10 detik terakhir (S)'
        }
        className={`fixed right-[4.5rem] bottom-5 z-50 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border transition-all duration-200 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:right-[4.75rem] sm:h-12 sm:w-12 ${
          isSimulation
            ? 'border-amber-300/60 bg-amber-400/20 text-amber-200 opacity-75 hover:opacity-100'
            : 'border-white/10 bg-transparent text-white/40 opacity-[0.14] hover:border-amber-300/50 hover:bg-[#092466]/80 hover:text-amber-200 hover:opacity-100'
        }`}
      >
        {isSimulation ? (
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {/* Always-visible bottom-right rounded square fullscreen toggle button */}
      <button
        type="button"
        onClick={handleToggleFullscreen}
        aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
        title={isFullscreen ? 'Keluar layar penuh (Esc)' : 'Layar penuh'}
        className="fixed right-5 bottom-5 z-50 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/30 bg-[#041642]/75 text-white/85 shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-md transition-all duration-200 hover:scale-105 hover:border-amber-300/70 hover:bg-[#092466]/90 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:h-12 sm:w-12"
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
