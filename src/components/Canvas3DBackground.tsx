import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

export interface Canvas3DBackgroundHandle {
  launchFirework: (clientX?: number, clientY?: number) => void;
  triggerPulse: (isCritical?: boolean) => void;
  clearFireworks: () => void;
}

interface Canvas3DBackgroundProps {
  isCelebration: boolean;
  isUrgent: boolean;
  isCritical: boolean;
  soundEnabled: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
  color: string;
}

interface FireworkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  decay: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  life: number;
  color: string;
}

const FIREWORK_COLORS = ['#ffe39a', '#f2c86b', '#ffffff', '#63c5ff', '#ff7aa2'];

export const Canvas3DBackground = forwardRef<Canvas3DBackgroundHandle, Canvas3DBackgroundProps>(
  function Canvas3DBackground({ isCelebration, isUrgent, isCritical, soundEnabled }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const stateRef = useRef({ isCelebration, isUrgent, isCritical, soundEnabled });
    const fireworksRef = useRef<FireworkParticle[]>([]);
    const shockwavesRef = useRef<Shockwave[]>([]);
    const dimsRef = useRef({ width: 1440, height: 900 });

    stateRef.current = { isCelebration, isUrgent, isCritical, soundEnabled };

    const spawnFirework = (targetX?: number, targetY?: number) => {
      const { width, height } = dimsRef.current;
      const originX =
        targetX !== undefined ? targetX - width / 2 : (Math.random() - 0.5) * width * 0.72;
      const originY =
        targetY !== undefined
          ? targetY - height / 2
          : (Math.random() - 0.5) * height * 0.48 - 40;
      const originZ = (Math.random() - 0.5) * 180;
      const color = FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];

      if (stateRef.current.soundEnabled) {
        const pan = Math.max(-0.85, Math.min(0.85, originX / (width / 2 || 1)));
        soundEngine.playFirework(pan);
      }

      const count = 68;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        const speed = Math.random() * 5.6 + 1.8;

        fireworksRef.current.push({
          x: originX,
          y: originY,
          z: originZ,
          vx: Math.sin(phi) * Math.cos(theta) * speed,
          vy: Math.sin(phi) * Math.sin(theta) * speed,
          vz: Math.cos(phi) * speed,
          life: 1,
          decay: Math.random() * 0.014 + 0.01,
          color,
          trail: [],
        });
      }
    };

    useImperativeHandle(ref, () => ({
      launchFirework: (clientX?: number, clientY?: number) => spawnFirework(clientX, clientY),
      triggerPulse: (critical = false) => {
        const { width, height } = dimsRef.current;
        const maxRadius = Math.max(width, height) * (critical ? 0.58 : 0.46);
        shockwavesRef.current.push({
          radius: 90,
          maxRadius,
          life: 1,
          color: critical ? '#ff7c4d' : '#f0cf7b',
        });
      },
      clearFireworks: () => {
        fireworksRef.current.length = 0;
        shockwavesRef.current.length = 0;
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let rafId = 0;
      let mouseX = 0;
      let mouseY = 0;
      let time = 0;

      const resizeCanvas = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = window.innerWidth;
        const height = window.innerHeight;
        dimsRef.current = { width, height };
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const onMouseMove = (e: MouseEvent) => {
        const { width, height } = dimsRef.current;
        mouseX = (e.clientX / (width || 1) - 0.5) * 2;
        mouseY = (e.clientY / (height || 1) - 0.5) * 2;
      };

      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      window.addEventListener('mousemove', onMouseMove);

      // Gentle luxury stardust particles matching the Aston gala aesthetic
      const dust: DustParticle[] = Array.from({ length: 135 }, (_, i) => {
        const isBokeh = i % 15 === 0;
        const isGold = i % 3 === 0;
        return {
          x: Math.random() * dimsRef.current.width,
          y: Math.random() * dimsRef.current.height,
          r: isBokeh ? Math.random() * 2.8 + 1.8 : Math.random() * 1.4 + 0.4,
          vy: -(Math.random() * 0.25 + 0.06),
          vx: (Math.random() - 0.5) * 0.14,
          alpha: isBokeh ? Math.random() * 0.25 + 0.1 : Math.random() * 0.55 + 0.18,
          phase: Math.random() * Math.PI * 2,
          color: isGold ? '#efd082' : '#d8e7ff',
        };
      });

      const animate = () => {
        const { width, height } = dimsRef.current;
        const { isCelebration: celeb, isUrgent: urgent, isCritical: critical } = stateRef.current;

        // Keep canvas transparent so the rich Aston royal navy CSS gradient stays pure and vivid
        ctx.clearRect(0, 0, width, height);

        const cx = width / 2;
        const cy = height / 2;
        const fov = 560;
        const motionFactor = prefersReducedMotion ? 0.2 : 1;
        time += 0.018 * motionFactor;

        // Subtle stardust drift
        const driftBoost = urgent ? (critical ? 4.2 : 2.4) : 1.0;
        for (const p of dust) {
          p.y += p.vy * driftBoost * motionFactor;
          p.x += p.vx * motionFactor;

          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;

          const twinkle = 0.72 + Math.sin(time * 2 + p.phase) * 0.28;
          const sx = p.x - mouseX * p.r * 5;
          const sy = p.y - mouseY * p.r * 4;

          ctx.globalAlpha = p.alpha * twinkle * (urgent ? 1.25 : 1);
          ctx.fillStyle = critical && p.color === '#efd082' ? '#ff9860' : p.color;
          ctx.beginPath();
          ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalCompositeOperation = 'lighter';

        // Expanding tick shockwave rings during final 10 seconds
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const wave = shockwavesRef.current[i];
          wave.radius += (wave.maxRadius - wave.radius) * 0.085 + 2.5;
          wave.life -= 0.022;

          if (wave.life <= 0) {
            shockwavesRef.current.splice(i, 1);
            continue;
          }

          ctx.globalAlpha = wave.life * 0.34;
          ctx.strokeStyle = wave.color;
          ctx.lineWidth = Math.max(1, 3.2 * wave.life);
          ctx.beginPath();
          ctx.arc(cx, cy, wave.radius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Luminous 3D fireworks with soft trails during celebration
        if (celeb) {
          if (Math.random() < 0.048) {
            spawnFirework();
          }

          for (let i = fireworksRef.current.length - 1; i >= 0; i--) {
            const f = fireworksRef.current[i];
            const depth = fov + f.z + 250;
            if (depth > 20) {
              const scale = fov / depth;
              const sx = cx + f.x * scale;
              const sy = cy + f.y * scale;
              f.trail.push({ x: sx, y: sy });
              if (f.trail.length > 5) f.trail.shift();

              if (f.trail.length > 1) {
                ctx.globalAlpha = f.life * 0.4;
                ctx.strokeStyle = f.color;
                ctx.lineWidth = Math.max(0.8, 2.2 * scale);
                ctx.beginPath();
                ctx.moveTo(f.trail[0].x, f.trail[0].y);
                for (let j = 1; j < f.trail.length; j++) {
                  ctx.lineTo(f.trail[j].x, f.trail[j].y);
                }
                ctx.stroke();
              }

              ctx.globalAlpha = f.life;
              ctx.fillStyle = f.color;
              ctx.beginPath();
              ctx.arc(sx, sy, 2.6 * scale, 0, Math.PI * 2);
              ctx.fill();
            }

            f.x += f.vx;
            f.y += f.vy;
            f.z += f.vz;
            f.vy += 0.055;
            f.vx *= 0.985;
            f.vz *= 0.985;
            f.life -= f.decay;

            if (f.life <= 0) {
              fireworksRef.current.splice(i, 1);
            }
          }
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resizeCanvas);
        window.removeEventListener('mousemove', onMouseMove);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />
    );
  }
);
