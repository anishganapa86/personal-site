import { useEffect, useRef } from 'react';
import { drawSprite, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';

const SEGMENTS = 16;
const SCALE = 6;
const SKY = '#7cb8ee';
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const clamp = (t: number) => Math.max(0, Math.min(1, t));

export default function LoadingGate() {
  const sectionRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const dotsRef = useRef<HTMLSpanElement>(null);
  const segRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!section || !canvas || !ctx) return;
    canvas.width = SPRITE_W * SCALE;
    canvas.height = SPRITE_H * SCALE;
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    let idle = 0;
    let lastScroll = 0;
    let lastFrame = '';
    let lastFilled = -1;
    let lastLabel = '';

    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const total = Math.max(1, section.offsetHeight - window.innerHeight);
      const p = clamp(-rect.top / total);

      const filled = Math.floor(clamp((p - 0.04) / 0.58) * SEGMENTS);
      if (filled !== lastFilled) {
        lastFilled = filled;
        segRefs.current.forEach((s, i) => { if (s) s.style.background = i < filled ? '#fbfaf7' : '#262626'; });
        if (dotsRef.current) dotsRef.current.textContent = filled >= SEGMENTS ? '' : '.'.repeat((filled % 3) + 1);
      }
      const label = filled >= SEGMENTS ? 'READY!' : 'LOADING';
      if (label !== lastLabel && labelRef.current) {
        lastLabel = label;
        labelRef.current.textContent = label;
      }

      const moving = performance.now() - lastScroll < 150;
      const frame: FrameName = filled >= SEGMENTS ? 'jump' : moving ? (Math.floor(window.scrollY / 26) % 2 ? 'run1' : 'run2') : 'idle';
      if (frame !== lastFrame) {
        lastFrame = frame;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSprite(ctx, frame, 0, 0, SCALE);
      }

      const wipe = Math.floor(clamp((p - 0.74) / 0.22) * 8) / 8;
      if (overlayRef.current) overlayRef.current.style.clipPath = `inset(0 0 ${(wipe * 100).toFixed(1)}% 0)`;
    };

    const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
    const onScroll = () => {
      lastScroll = performance.now();
      schedule();
      clearTimeout(idle);
      idle = window.setTimeout(schedule, 170);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(raf);
      clearTimeout(idle);
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative" style={{ height: '170vh', zIndex: 2, background: SKY }} aria-hidden="true">
      <div className="sticky top-0 h-[100svh] overflow-hidden" style={{ background: SKY }}>
        <div ref={overlayRef} className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d0d0d] px-6">
          <canvas ref={canvasRef} className="mb-8 block" style={{ imageRendering: 'pixelated', width: SPRITE_W * SCALE, height: SPRITE_H * SCALE }} />
          <p className="mb-5 text-[12px] text-white sm:text-[14px]" style={pixelFont}>
            <span ref={labelRef}>LOADING</span>
            <span ref={dotsRef} className="inline-block w-[3ch] text-left">.</span>
          </p>
          <div className="flex gap-[4px] border-[3px] border-white p-[4px]">
            {Array.from({ length: SEGMENTS }, (_, i) => (
              <span key={i} ref={el => { segRefs.current[i] = el; }} className="block h-[14px] w-[10px] sm:h-[16px] sm:w-[13px]" style={{ background: '#262626' }} />
            ))}
          </div>
          <p className="mt-6 text-[9px] text-white/40 sm:text-[10px]" style={pixelFont}>STAGE 2 - INTERESTS</p>
        </div>
      </div>
    </section>
  );
}
