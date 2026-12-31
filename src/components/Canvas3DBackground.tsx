import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';

export interface Canvas3DBackgroundHandle {
  launchFirework: (clientX?: number, clientY?: number) => void;
  launchGrandSalvo: () => void;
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

type BurstStyle = 'peony' | 'willow' | 'ring' | 'glitter';

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  style: BurstStyle;
  trail: { x: number; y: number }[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  glitter: boolean;
  trail: { x: number; y: number }[];
}

interface Flash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  color: string;
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  life: number;
  color: string;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  tilt: number;
  vTilt: number;
}

const PALETTES: { primary: string; secondary: string }[] = [
  { primary: '#ffe39a', secondary: '#ffffff' }, // Champagne Gold + Diamond White
  { primary: '#ffcf5c', secondary: '#ff8a4c' }, // Gala Gold + Warm Amber
  { primary: '#7ad8ff', secondary: '#ffffff' }, // Sapphire Ice + Pearl
  { primary: '#ff8bb5', secondary: '#ffe6a8' }, // Rose Gold + Champagne
  { primary: '#fff4cf', secondary: '#d8b4fe' }, // Ivory + Soft Lavender
];

const CONFETTI_COLORS = ['#ffe39a', '#e8c468', '#fff7dd', '#93c5fd', '#ff9ebb'];
const STYLES: BurstStyle[] = ['peony', 'willow', 'ring', 'glitter'];

export const Canvas3DBackground = forwardRef<Canvas3DBackgroundHandle, Canvas3DBackgroundProps>(
  function Canvas3DBackground({ isCelebration, isUrgent, isCritical, soundEnabled }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const stateRef = useRef({ isCelebration, isUrgent, isCritical, soundEnabled });
    const rocketsRef = useRef<Rocket[]>([]);
    const sparksRef = useRef<Spark[]>([]);
    const flashesRef = useRef<Flash[]>([]);
    const shockwavesRef = useRef<Shockwave[]>([]);
    const confettiRef = useRef<Confetti[]>([]);
    const salvoTimersRef = useRef<number[]>([]);
    const dimsRef = useRef({ width: 1440, height: 900 });

    stateRef.current = { isCelebration, isUrgent, isCritical, soundEnabled };

    const explodeAt = (x: number, y: number, forcedStyle?: BurstStyle) => {
      const { width } = dimsRef.current;
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const style = forcedStyle ?? STYLES[Math.floor(Math.random() * STYLES.length)];

      if (stateRef.current.soundEnabled) {
        const pan = Math.max(-0.88, Math.min(0.88, (x - width / 2) / (width / 2 || 1)));
        soundEngine.playFirework(pan);
      }

      // Cap total sparks softly so older ballroom laptops stay at crisp 60fps
      if (sparksRef.current.length > 720) {
        sparksRef.current.splice(0, sparksRef.current.length - 620);
      }

      // Luminous radial sky flash
      flashesRef.current.push({
        x,
        y,
        radius: 18,
        maxRadius: style === 'willow' ? 230 : 175,
        life: 1,
        color: palette.primary,
      });

      if (style === 'ring') {
        // Outer golden ring + crisp inner pearl/cyan core
        const outerCount = 44;
        for (let i = 0; i < outerCount; i++) {
          const angle = (i / outerCount) * Math.PI * 2;
          const speed = 4.6 + Math.random() * 0.45;
          sparksRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.011 + Math.random() * 0.005,
            gravity: 0.045,
            drag: 0.976,
            size: 2.7,
            color: palette.primary,
            glitter: true,
            trail: [],
          });
        }
        const innerCount = 24;
        for (let i = 0; i < innerCount; i++) {
          const angle = (i / innerCount) * Math.PI * 2;
          const speed = 2.4 + Math.random() * 0.35;
          sparksRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.014 + Math.random() * 0.005,
            gravity: 0.035,
            drag: 0.972,
            size: 2.1,
            color: palette.secondary,
            glitter: false,
            trail: [],
          });
        }
      } else if (style === 'willow') {
        // Graceful long cascading champagne-gold willow tendrils
        const count = 64;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 4.4;
          sparksRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.6,
            life: 1,
            decay: 0.0068 + Math.random() * 0.0038,
            gravity: 0.075,
            drag: 0.968,
            size: 2.2 + Math.random() * 1.1,
            color: i % 4 === 0 ? '#fff6d8' : '#ffd573',
            glitter: i % 3 === 0,
            trail: [],
          });
        }
      } else if (style === 'glitter') {
        // Dense twinkling starburst
        const count = 78;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.2 + Math.random() * 5.6;
          sparksRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.009 + Math.random() * 0.007,
            gravity: 0.052,
            drag: 0.974,
            size: 1.9 + Math.random() * 1.4,
            color: i % 3 === 0 ? palette.secondary : palette.primary,
            glitter: true,
            trail: [],
          });
        }
      } else {
        // Classic grand chrysanthemum / peony dome
        const count = 72;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
          const ringFactor = i % 2 === 0 ? 1 : 0.65;
          const speed = (2.8 + Math.random() * 3.1) * ringFactor;
          sparksRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.01 + Math.random() * 0.006,
            gravity: 0.055,
            drag: 0.978,
            size: 2.3 + Math.random() * 0.9,
            color: i % 3 === 0 ? palette.secondary : palette.primary,
            glitter: i % 5 === 0,
            trail: [],
          });
        }
      }
    };

    const launchRocket = (targetX?: number, targetY?: number, forcedStyle?: BurstStyle) => {
      const { width, height } = dimsRef.current;
      const goalX =
        targetX !== undefined ? targetX : width * (0.12 + Math.random() * 0.76);
      const goalY =
        targetY !== undefined ? targetY : height * (0.14 + Math.random() * 0.34);
      const startX = goalX + (Math.random() - 0.5) * 90;
      const startY = height + 14;
      const travelFrames = 34 + Math.random() * 10;
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];

      rocketsRef.current.push({
        x: startX,
        y: startY,
        vx: (goalX - startX) / travelFrames,
        vy: (goalY - startY) / travelFrames,
        targetY: goalY,
        color: palette.primary,
        style: forcedStyle ?? STYLES[Math.floor(Math.random() * STYLES.length)],
        trail: [],
      });
    };

    const spawnConfettiBurst = () => {
      const { width } = dimsRef.current;
      confettiRef.current = Array.from({ length: 56 }, () => ({
        x: Math.random() * width,
        y: -Math.random() * 480,
        vx: (Math.random() - 0.5) * 1.1,
        vy: 1.0 + Math.random() * 1.4,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.08,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        tilt: Math.random() * Math.PI,
        vTilt: 0.04 + Math.random() * 0.05,
      }));
    };

    const clearSalvoTimers = () => {
      salvoTimersRef.current.forEach((id) => window.clearTimeout(id));
      salvoTimersRef.current = [];
    };

    useImperativeHandle(ref, () => ({
      launchFirework: (clientX?: number, clientY?: number) => {
        if (clientX !== undefined && clientY !== undefined) {
          explodeAt(clientX, clientY);
        } else {
          launchRocket();
        }
      },
      launchGrandSalvo: () => {
        clearSalvoTimers();
        const { width, height } = dimsRef.current;
        spawnConfettiBurst();
        // Immediate twin bursts flanking the greeting card + rising 5-rocket gala salvo
        explodeAt(width * 0.22, height * 0.26, 'willow');
        explodeAt(width * 0.78, height * 0.24, 'ring');

        const wave: { delay: number; x: number; y: number; style: BurstStyle }[] = [
          { delay: 220, x: width * 0.5, y: height * 0.17, style: 'peony' },
          { delay: 520, x: width * 0.16, y: height * 0.34, style: 'glitter' },
          { delay: 780, x: width * 0.84, y: height * 0.32, style: 'willow' },
          { delay: 1120, x: width * 0.36, y: height * 0.22, style: 'ring' },
          { delay: 1380, x: width * 0.65, y: height * 0.2, style: 'glitter' },
        ];
        wave.forEach((item) => {
          const id = window.setTimeout(() => {
            launchRocket(item.x, item.y, item.style);
          }, item.delay);
          salvoTimersRef.current.push(id);
        });
      },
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
        clearSalvoTimers();
        rocketsRef.current.length = 0;
        sparksRef.current.length = 0;
        flashesRef.current.length = 0;
        shockwavesRef.current.length = 0;
        confettiRef.current.length = 0;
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
      let nextRocketCooldown = 45;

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

        ctx.clearRect(0, 0, width, height);

        const cx = width / 2;
        const cy = height / 2;
        const motionFactor = prefersReducedMotion ? 0.25 : 1;
        time += 0.018 * motionFactor;

        // Subtle drifting stardust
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

        // Gentle celebratory golden confetti
        if (celeb) {
          for (const c of confettiRef.current) {
            c.y += c.vy * motionFactor;
            c.x += (c.vx + Math.sin(time + c.tilt) * 0.5) * motionFactor;
            c.rot += c.vRot;
            c.tilt += c.vTilt;
            if (c.y > height + 20) {
              c.y = -18;
              c.x = Math.random() * width;
            }
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.rot);
            ctx.scale(1, Math.max(0.25, Math.abs(Math.sin(c.tilt))));
            ctx.globalAlpha = 0.78;
            ctx.fillStyle = c.color;
            ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size * 0.52);
            ctx.restore();
          }
        }

        ctx.globalCompositeOperation = 'lighter';

        // Tick shockwaves during final 10 seconds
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

        if (celeb) {
          // Rhythmic gala rocket launcher
          nextRocketCooldown -= 1;
          if (nextRocketCooldown <= 0) {
            launchRocket();
            if (Math.random() < 0.38) {
              launchRocket();
            }
            nextRocketCooldown = 38 + Math.random() * 44;
          }
        }

        // Explosion sky flashes
        for (let i = flashesRef.current.length - 1; i >= 0; i--) {
          const fl = flashesRef.current[i];
          fl.radius += (fl.maxRadius - fl.radius) * 0.14;
          fl.life -= 0.042;
          if (fl.life <= 0) {
            flashesRef.current.splice(i, 1);
            continue;
          }
          const grad = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.radius);
          grad.addColorStop(0, `rgba(255, 250, 230, ${fl.life * 0.42})`);
          grad.addColorStop(0.4, `${fl.color}33`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = fl.life;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rising rockets with glowing comet trails
        for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
          const r = rocketsRef.current[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 10) r.trail.shift();

          r.x += r.vx;
          r.y += r.vy;

          if (r.trail.length > 1) {
            ctx.strokeStyle = r.color;
            for (let j = 1; j < r.trail.length; j++) {
              ctx.globalAlpha = (j / r.trail.length) * 0.72;
              ctx.lineWidth = (j / r.trail.length) * 3.2;
              ctx.beginPath();
              ctx.moveTo(r.trail[j - 1].x, r.trail[j - 1].y);
              ctx.lineTo(r.trail[j].x, r.trail[j].y);
              ctx.stroke();
            }
          }

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#fff9e6';
          ctx.beginPath();
          ctx.arc(r.x, r.y, 3, 0, Math.PI * 2);
          ctx.fill();

          if (r.y <= r.targetY) {
            explodeAt(r.x, r.y, r.style);
            rocketsRef.current.splice(i, 1);
          }
        }

        // Burst sparks with silky curved trails & glitter flicker
        for (let i = sparksRef.current.length - 1; i >= 0; i--) {
          const s = sparksRef.current[i];
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 7) s.trail.shift();

          s.x += s.vx;
          s.y += s.vy;
          s.vx *= s.drag;
          s.vy = s.vy * s.drag + s.gravity;
          s.life -= s.decay;

          if (s.life <= 0) {
            sparksRef.current.splice(i, 1);
            continue;
          }

          const flicker = s.glitter && s.life < 0.72 ? (Math.sin(time * 24 + i * 2.1) > -0.1 ? 1 : 0.25) : 1;

          if (s.trail.length > 1) {
            ctx.strokeStyle = s.color;
            ctx.lineWidth = Math.max(0.8, s.size * 0.85 * s.life);
            ctx.globalAlpha = s.life * 0.45 * flicker;
            ctx.beginPath();
            ctx.moveTo(s.trail[0].x, s.trail[0].y);
            for (let j = 1; j < s.trail.length; j++) {
              ctx.lineTo(s.trail[j].x, s.trail[j].y);
            }
            ctx.stroke();
          }

          ctx.globalAlpha = s.life * flicker;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, Math.max(0.8, s.size * (0.45 + 0.55 * s.life)), 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        rafId = requestAnimationFrame(animate);
      };

      rafId = requestAnimationFrame(animate);

      return () => {
        clearSalvoTimers();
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
