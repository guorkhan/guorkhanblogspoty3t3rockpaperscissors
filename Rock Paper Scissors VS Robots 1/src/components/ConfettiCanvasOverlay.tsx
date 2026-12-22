import React, { useEffect, useRef } from 'react';

interface ConfettiCanvasOverlayProps {
  active: boolean;
}

interface Ribbon {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  spin: number;
  swayPhase: number;
  color: string;
}

const COLORS = [
  '#38BDF8',
  '#F97316',
  '#FACC15',
  '#10B981',
  '#EC4899',
  '#8B5CF6',
  '#FFFFFF',
  '#EF4444',
];

/**
 * Ultra-lightweight 2D Canvas confetti rain overlay rendered on top of the 3D arena
 * during the 5-second trophy lift celebration. Keeps GPU cost near zero on older
 * phones like iPhone 8 Plus while delivering vibrant celebratory confetti.
 */
export const ConfettiCanvasOverlay: React.FC<ConfettiCanvasOverlayProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(canvas.clientWidth, 320);
    let height = Math.max(canvas.clientHeight, 200);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = Math.max(canvas.clientWidth, 320);
      height = Math.max(canvas.clientHeight, 200);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = 64;
    const ribbons: Ribbon[] = Array.from({ length: count }, (_, idx) => {
      const fromLeft = idx % 2 === 0;
      return {
        x: fromLeft ? width * (0.08 + Math.random() * 0.28) : width * (0.64 + Math.random() * 0.28),
        y: -20 - Math.random() * height * 0.45,
        vx: (fromLeft ? 1 : -1) * (18 + Math.random() * 55),
        vy: 95 + Math.random() * 145,
        w: 7 + (idx % 3) * 3,
        h: 11 + (idx % 4) * 3,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 7.5,
        swayPhase: Math.random() * Math.PI * 2,
        color: COLORS[idx % COLORS.length],
      };
    });

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min(Math.max((now - last) / 1000, 0.001), 0.05);
      last = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < ribbons.length; i++) {
        const r = ribbons[i];
        r.x += (r.vx + Math.sin(elapsed * 3.2 + r.swayPhase) * 32) * dt;
        r.y += r.vy * dt;
        r.vx *= Math.max(0, 1 - 0.55 * dt);
        r.angle += r.spin * dt;

        if (r.y > height + 24) {
          r.y = -18;
          r.x = Math.random() * width;
          r.vx = (Math.random() - 0.5) * 40;
        }

        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);
        ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(elapsed * 5 + r.swayPhase))));
        ctx.fillStyle = r.color;
        ctx.fillRect(-r.w * 0.5, -r.h * 0.5, r.w, r.h);
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="confetti-canvas-overlay"
      className="pointer-events-none absolute inset-0 w-full h-full z-[9]"
    />
  );
};
