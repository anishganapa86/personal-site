import { useEffect, useRef, useState } from 'react';
import { drawSprite, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';

const SEGMENTS = 16;
const DURATION = 1700;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

export default function PixelLoader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'load' | 'ready' | 'exit'>('load');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = 6;
    canvas.width = SPRITE_W * scale;
    canvas.height = SPRITE_H * scale + 6;
    ctx.imageSmoothingEnabled = false;
    let i = 0;
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const frame: FrameName = i % 2 === 0 ? 'run1' : 'run2';
      const bob = i % 2 === 0 ? 0 : 3;
      drawSprite(ctx, frame, 0, bob, scale);
      i++;
    };
    tick();
    const id = window.setInterval(tick, 120);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      setProgress(Math.floor(t * SEGMENTS));
      if (t < 1) raf = requestAnimationFrame(step);
      else setPhase('ready');
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (phase === 'ready') {
      const id = window.setTimeout(() => { setPhase('exit'); onReveal(); }, 420);
      return () => clearTimeout(id);
    }
    if (phase === 'exit') {
      const id = window.setTimeout(onDone, 560);
      return () => clearTimeout(id);
    }
  }, [phase, onReveal, onDone]);

  return (
    <div
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#0d0d0d] px-6"
      style={{
        transform: phase === 'exit' ? 'translateY(-100%)' : 'translateY(0)',
        transition: phase === 'exit' ? 'transform 0.5s steps(7, end)' : undefined,
      }}
      aria-live="polite"
      aria-label="Loading"
    >
      <canvas ref={canvasRef} className="mb-8 block" style={{ imageRendering: 'pixelated', width: SPRITE_W * 6, height: SPRITE_H * 6 + 6 }} aria-hidden="true" />
      <p className="mb-5 text-[12px] text-white sm:text-[14px]" style={pixelFont}>
        {phase === 'load' ? 'LOADING' : 'READY!'}
        <span className="inline-block w-[3ch] text-left">{phase === 'load' ? '.'.repeat((progress % 3) + 1) : ''}</span>
      </p>
      <div className="flex gap-[4px] border-[3px] border-white p-[4px]">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span key={i} className="block h-[14px] w-[10px] sm:h-[16px] sm:w-[13px]" style={{ background: i < progress || phase !== 'load' ? '#fbfaf7' : '#262626' }} />
        ))}
      </div>
      <p className="mt-6 text-[9px] text-white/40 sm:text-[10px]" style={pixelFont}>ANISH GANAPA</p>
    </div>
  );
}
