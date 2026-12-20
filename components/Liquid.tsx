import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/* ------------------------------------------------------------------ */
/* Ambient liquid background (cheap: transform-only animations)        */
/* ------------------------------------------------------------------ */
const GLYPHS: { t: string; cls: string; style: React.CSSProperties }[] = [
  { t: 'π', cls: 'animate-science-float', style: { top: '16%', left: '1.5%', width: 64, height: 64, fontSize: 34 } },
  { t: '∑', cls: 'animate-science-sway', style: { top: '60%', right: '1.5%', width: 58, height: 58, fontSize: 30, animationDelay: '2s' } },
  { t: '√x', cls: 'animate-science-float', style: { top: '34%', right: '1%', width: 50, height: 50, fontSize: 20, animationDelay: '4s' } },
  { t: '∫', cls: 'animate-science-pulse', style: { bottom: '14%', left: '2%', width: 54, height: 54, fontSize: 28 } },
  { t: 'x²', cls: 'animate-science-sway', style: { top: '78%', right: '4%', width: 46, height: 46, fontSize: 19, animationDelay: '1s' } },
  { t: '÷', cls: 'animate-science-float', style: { top: '46%', left: '1%', width: 44, height: 44, fontSize: 22, animationDelay: '3s' } },
];

export const LiquidBackground: React.FC = () => (
  <div className="liquid-bg" aria-hidden="true">
    <div className="orb orb-a" />
    <div className="orb orb-b" />
    <div className="orb orb-c" />
    <div className="orb orb-d" />
    <div className="liquid-grid" />
    <div className="hidden min-[1400px]:block">
      {GLYPHS.map(g => (
        <div key={g.t} className={`glyph ${g.cls}`} style={g.style}>
          {g.t}
        </div>
      ))}
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Scroll reveal                                                       */
/* ------------------------------------------------------------------ */
export const Reveal: React.FC<{ delay?: number; className?: string; children: React.ReactNode }> = ({
  delay = 0,
  className = '',
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ ['--d' as any]: `${delay}ms` }}>
      {children}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Cursor light + 3D tilt (one global listener, rAF throttled)         */
/* ------------------------------------------------------------------ */
export function useLiquidPointer() {
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let raf = 0;
    let last: PointerEvent | null = null;
    let tilted: HTMLElement | null = null;

    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    };

    const frame = () => {
      raf = 0;
      const ev = last;
      if (!ev) return;
      const target = ev.target as HTMLElement | null;
      const glass = target?.closest?.('.glass, .bg-glass') as HTMLElement | null;
      if (glass) {
        const r = glass.getBoundingClientRect();
        glass.style.setProperty('--mx', `${ev.clientX - r.left}px`);
        glass.style.setProperty('--my', `${ev.clientY - r.top}px`);
      }
      const tilt = target?.closest?.('.tilt') as HTMLElement | null;
      if (tilted && tilted !== tilt) resetTilt(tilted);
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const px = (ev.clientX - r.left) / r.width - 0.5;
        const py = (ev.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
        tilt.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`);
      }
      tilted = tilt;
    };

    const onMove = (e: PointerEvent) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}

/* ------------------------------------------------------------------ */
/* Inner-page banner                                                   */
/* ------------------------------------------------------------------ */
export const PageBanner: React.FC<{
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  compact?: boolean;
}> = ({ title, subtitle, backTo, backLabel = 'العودة', compact }) => (
  <div className={`page-banner px-4 text-center ${compact ? 'pt-16 pb-24' : 'pt-20 pb-40'}`}>
    {backTo && (
      <Link to={backTo} className="btn-glass mb-6 !bg-white/15 !text-white !border-white/30 !shadow-none hover:!bg-white/25 !py-2 !px-5 text-sm">
        → {backLabel}
      </Link>
    )}
    <h1 className="animate-page-in text-4xl font-black drop-shadow-sm md:text-6xl">{title}</h1>
    {subtitle && (
      <p className="animate-page-in mt-4 text-xl font-semibold text-sky-50 md:text-2xl" style={{ animationDelay: '0.12s' }}>
        {subtitle}
      </p>
    )}
  </div>
);

/** Full-page skeleton shown while lazy routes / chunks load */
export const GlassLoader: React.FC<{ label?: string }> = () => (
  <div className="relative z-10 pb-20" aria-busy="true" aria-label="جاري التحميل">
    <div className="page-banner px-4 pt-20 pb-36 text-center">
      <div className="mx-auto h-10 w-64 rounded-2xl bg-white/25 animate-pulse" />
      <div className="mx-auto mt-4 h-5 w-80 max-w-full rounded-xl bg-white/20 animate-pulse" />
    </div>
    <div className="mx-auto -mt-20 max-w-6xl px-4 space-y-6">
      <div className="glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="skeleton h-12 w-40 rounded-2xl" />
          <div className="skeleton h-12 w-72 max-w-full rounded-2xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="glass rounded-3xl p-6 space-y-4">
            <div className="skeleton h-36 w-full rounded-2xl" />
            <div className="skeleton h-6 w-3/4 rounded-xl" />
            <div className="skeleton h-4 w-full rounded-lg" />
            <div className="skeleton h-10 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  </div>
);
