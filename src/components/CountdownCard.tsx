import { useRef, useState } from 'react';

interface CountdownCardProps {
  value: string;
  label: string;
  compact?: boolean;
}

export function CountdownCard({ value, label, compact = false }: CountdownCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState('rotateX(0deg) rotateY(0deg) scale(1)');
  const [glowPos, setGlowPos] = useState({ x: 50, y: 50 });
  const [hovered, setHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const rotateX = ((y - centerY) / centerY) * -10;
    const rotateY = ((x - centerX) / centerX) * 10;

    setTransform(`rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.03)`);
    setGlowPos({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
    });
    setHovered(true);
  };

  const handleMouseLeave = () => {
    setTransform('rotateX(0deg) rotateY(0deg) scale(1)');
    setHovered(false);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ transform }}
      className={`aston-card preserve-3d relative flex flex-col items-center justify-center cursor-pointer rounded-[26px] transition-[transform,box-shadow] duration-150 ease-out sm:rounded-[30px] ${
        compact
          ? 'aspect-[1.08/1] px-3 py-5 sm:px-5 sm:py-7'
          : 'aspect-[1.12/1] max-h-[250px] px-4 py-6 sm:px-7 sm:py-8'
      }`}
    >
      <div
        aria-hidden="true"
        className="aston-card-bg pointer-events-none absolute inset-0 -z-10 rounded-[26px] sm:rounded-[32px]"
      />
      {/* Subtle inner champagne sheen along top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[26px] sm:rounded-[32px]"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(235, 200, 118, 0.10), transparent 65%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[26px] transition-opacity duration-200 sm:rounded-[32px]"
        style={{
          opacity: hovered ? 1 : 0,
          transform: 'translateZ(1px)',
          background: `radial-gradient(circle at ${glowPos.x}% ${glowPos.y}%, rgba(255, 224, 140, 0.22), transparent 58%)`,
        }}
      />
      <span
        className={`digit-champagne-gradient block font-bold leading-none tabular-nums ${
          compact
            ? 'text-[clamp(2.8rem,6.5vw,5.4rem)]'
            : 'text-[clamp(3.2rem,8.4vw,6.8rem)]'
        }`}
        style={{ transform: 'translateZ(36px)' }}
      >
        {value}
      </span>
      <span
        className={`block font-medium tracking-[0.28em] text-blue-100/70 uppercase ${
          compact ? 'mt-3 text-[0.7rem] sm:mt-4 sm:text-xs' : 'mt-4 text-xs sm:mt-5 sm:text-[0.82rem]'
        }`}
        style={{ transform: 'translateZ(18px)' }}
      >
        {label}
      </span>
    </div>
  );
}
