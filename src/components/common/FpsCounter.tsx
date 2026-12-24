import { useEffect, useRef, useState } from 'react';

interface FpsCounterProps {
  className?: string;
}

export function FpsCounter({ className = '' }: FpsCounterProps) {
  const valueRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const detailRef = useRef<HTMLSpanElement>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();
    let lastFrame = lastSample;
    let frameMsAcc = 0;

    const loop = (now: number) => {
      frames += 1;
      frameMsAcc += now - lastFrame;
      lastFrame = now;

      const elapsed = now - lastSample;
      if (elapsed >= 350) {
        const fps = Math.max(1, Math.min(240, Math.round((frames * 1000) / elapsed)));
        const avgMs = Math.round(frameMsAcc / frames);

        if (valueRef.current) {
          valueRef.current.textContent = `${fps} FPS`;
          valueRef.current.className =
            fps >= 50
              ? 'text-emerald-400 font-extrabold tabular-nums'
              : fps >= 28
              ? 'text-amber-300 font-extrabold tabular-nums'
              : 'text-rose-400 font-extrabold tabular-nums';
        }
        if (dotRef.current) {
          dotRef.current.className =
            fps >= 50
              ? 'w-2 h-2 rounded-full bg-emerald-400 shrink-0'
              : fps >= 28
              ? 'w-2 h-2 rounded-full bg-amber-300 shrink-0'
              : 'w-2 h-2 rounded-full bg-rose-400 shrink-0';
        }
        if (detailRef.current) {
          detailRef.current.textContent = `${avgMs}ms`;
        }

        frames = 0;
        frameMsAcc = 0;
        lastSample = now;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <button
      type="button"
      onClick={() => setExpanded((prev) => !prev)}
      title="Anlık FPS Sayacı (tıklayınca ms gösterir)"
      className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/15 shadow-md text-[11px] font-mono leading-none cursor-pointer select-none ${className}`}
    >
      <span ref={dotRef} className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
      <span ref={valueRef} className="text-emerald-400 font-extrabold tabular-nums">
        60 FPS
      </span>
      <span
        ref={detailRef}
        className={`text-slate-300 font-bold tabular-nums ${expanded ? 'inline' : 'hidden'}`}
      >
        16ms
      </span>
    </button>
  );
}
