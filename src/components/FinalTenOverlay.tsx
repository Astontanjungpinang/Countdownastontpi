interface FinalTenOverlayProps {
  secondsLeft: number;
  remainingMs: number;
  targetYear: number;
}

const RADIUS = 178;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TICK_INDICES = Array.from({ length: 60 }, (_, i) => i);

export function FinalTenOverlay({
  secondsLeft,
  remainingMs,
  targetYear,
}: FinalTenOverlayProps) {
  const isCritical = secondsLeft <= 3;
  const clampedMs = Math.max(0, Math.min(10000, remainingMs));
  const progress = clampedMs / 10000;
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const formattedSeconds = String(Math.max(0, secondsLeft)).padStart(2, '0');

  return (
    <section
      aria-live="assertive"
      aria-atomic="true"
      className="animate-urgent-enter preserve-3d relative mx-auto flex flex-col items-center justify-center"
    >
      {/* Subtle enlarged digital clock header so the full clock context remains clear */}
      <div className="mb-4 flex items-center gap-2 text-base font-semibold tracking-[0.22em] text-amber-200/80 tabular-nums sm:mb-6 sm:text-lg">
        <span>00</span>
        <span aria-hidden="true" className="text-amber-400/60">
          :
        </span>
        <span>00</span>
        <span aria-hidden="true" className="text-amber-400/60">
          :
        </span>
        <span className={isCritical ? 'text-orange-300' : 'text-amber-200'}>
          {formattedSeconds}
        </span>
      </div>

      {/* Enlarged focal chronograph clock face */}
      <div className="relative flex h-[min(76vw,390px)] w-[min(76vw,390px)] items-center justify-center sm:h-[420px] sm:w-[420px]">
        {/* Soft radial backlight matching tick intensity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-colors duration-300"
          style={{
            background: isCritical
              ? 'radial-gradient(circle, rgba(255, 110, 56, 0.36) 0%, rgba(255, 196, 60, 0.14) 55%, transparent 78%)'
              : 'radial-gradient(circle, rgba(255, 210, 80, 0.28) 0%, rgba(92, 225, 230, 0.08) 60%, transparent 80%)',
          }}
        />

        {/* Expanding halo pulse per second */}
        <div
          key={`halo-${secondsLeft}`}
          aria-hidden="true"
          className="animate-ring-halo pointer-events-none absolute inset-2 rounded-full border-2"
          style={{
            borderColor: isCritical ? 'rgba(255, 118, 66, 0.72)' : 'rgba(255, 216, 107, 0.55)',
          }}
        />

        {/* Glass dial backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-4 rounded-full border backdrop-blur-xl transition-colors duration-300"
          style={{
            background: isCritical
              ? 'radial-gradient(circle at 35% 25%, rgba(255, 138, 66, 0.24), rgba(14, 18, 48, 0.78) 72%)'
              : 'radial-gradient(circle at 35% 25%, rgba(242, 206, 118, 0.18), rgba(4, 18, 56, 0.76) 72%)',
            borderColor: isCritical
              ? 'rgba(255, 120, 68, 0.58)'
              : 'rgba(232, 198, 118, 0.42)',
            boxShadow: isCritical
              ? '0 30px 90px rgba(255, 94, 58, 0.36), inset 0 1px 2px rgba(255, 235, 190, 0.45)'
              : '0 30px 80px rgba(0, 12, 42, 0.65), 0 0 50px rgba(226, 192, 108, 0.2), inset 0 1px 2px rgba(255, 240, 175, 0.38)',
          }}
        />

        {/* Circular SVG clock ticks & draining 10s progress arc */}
        <svg
          viewBox="0 0 420 420"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        >
          <defs>
            <linearGradient id="urgentArcGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isCritical ? '#ff5e3a' : '#ffd86b'} />
              <stop offset="100%" stopColor={isCritical ? '#ffd24d' : '#ff9f43'} />
            </linearGradient>
          </defs>

          {/* Outer hairline guide track */}
          <circle
            cx="210"
            cy="210"
            r={RADIUS}
            fill="none"
            stroke="rgba(255, 255, 255, 0.10)"
            strokeWidth="8"
          />

          {/* Radial watch tick marks */}
          {TICK_INDICES.map((i) => {
            const angle = (i / 60) * Math.PI * 2;
            const isMajor = i % 6 === 0;
            const outerR = 164;
            const innerR = isMajor ? 148 : 156;
            const x1 = 210 + Math.cos(angle) * innerR;
            const y1 = 210 + Math.sin(angle) * innerR;
            const x2 = 210 + Math.cos(angle) * outerR;
            const y2 = 210 + Math.sin(angle) * outerR;
            const activeThreshold = Math.round(progress * 60);
            const isLit = i <= activeThreshold;

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  isLit
                    ? isCritical
                      ? '#ff8652'
                      : '#ffd86b'
                    : 'rgba(255, 255, 255, 0.14)'
                }
                strokeWidth={isMajor ? 2.6 : 1.3}
                strokeLinecap="round"
              />
            );
          })}

          {/* Smooth countdown arc */}
          <circle
            cx="210"
            cy="210"
            r={RADIUS}
            fill="none"
            stroke="url(#urgentArcGradient)"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            style={{
              filter: isCritical
                ? 'drop-shadow(0 0 12px rgba(255, 94, 58, 0.75))'
                : 'drop-shadow(0 0 10px rgba(255, 216, 107, 0.6))',
            }}
          />
        </svg>

        {/* Colossal ticking number */}
        <div
          key={secondsLeft}
          className={`relative z-10 flex flex-col items-center justify-center ${
            isCritical ? 'animate-tick-critical' : 'animate-tick-pop'
          }`}
        >
          <span
            className={`font-black leading-none tracking-tight tabular-nums ${
              isCritical ? 'digit-critical-gradient' : 'digit-urgent-gradient'
            }`}
            style={{
              fontSize: 'clamp(6.8rem, 25vw, 13.5rem)',
            }}
          >
            {secondsLeft}
          </span>
        </div>
      </div>

      {/* Caption under the giant clock */}
      <div className="mt-5 flex flex-col items-center gap-1 sm:mt-6">
        <p
          className={`text-sm font-semibold tracking-[0.26em] uppercase transition-colors ${
            isCritical ? 'text-orange-300' : 'text-amber-300/90'
          }`}
        >
          Detik Terakhir
        </p>
        <p className="text-xs text-white/60">
          Menuju Tahun Baru {targetYear}
        </p>
      </div>
    </section>
  );
}
