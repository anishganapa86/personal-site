import { forwardRef, useImperativeHandle, useRef } from 'react';
import { drawSprite, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';
import { css } from '../lib/scroll';

const SEGMENTS = 16;
const SCALE = 6;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const clamp = (t: number) => Math.max(0, Math.min(1, t));

export type GateHandle = { update: (g: number, moving: boolean, y: number) => void };

const LoadingGate = forwardRef<GateHandle>(function LoadingGate(_, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const dotsRef = useRef<HTMLSpanElement>(null);
  const segRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const state = useRef({ frame: '', filled: -1, label: '', ready: false });

  useImperativeHandle(ref, () => ({
    update: (g, moving, y) => {
      const s = state.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      if (!s.ready) {
        canvas.width = SPRITE_W * SCALE;
        canvas.height = SPRITE_H * SCALE;
        ctx.imageSmoothingEnabled = false;
        s.ready = true;
      }

      const filled = Math.floor(clamp((g - 0.04) / 0.58) * SEGMENTS);
      if (filled !== s.filled) {
        s.filled = filled;
        segRefs.current.forEach((el, i) => { if (el) el.style.background = i < filled ? '#fbfaf7' : '#262626'; });
        if (dotsRef.current) dotsRef.current.textContent = filled >= SEGMENTS ? '' : '.'.repeat((filled % 3) + 1);
      }
      const label = filled >= SEGMENTS ? 'READY!' : 'LOADING';
      if (label !== s.label && labelRef.current) {
        s.label = label;
        labelRef.current.textContent = label;
      }

      const frame: FrameName = filled >= SEGMENTS ? 'jump' : moving ? (Math.floor(y / 26) % 2 ? 'run1' : 'run2') : 'idle';
      if (frame !== s.frame) {
        s.frame = frame;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSprite(ctx, frame, 0, 0, SCALE);
      }

      const wipe = Math.floor(clamp((g - 0.74) / 0.24) * 8) / 8;
      css(overlayRef.current, 'clip-path', `inset(0 0 ${(wipe * 100).toFixed(1)}% 0)`);
      css(overlayRef.current, 'visibility', wipe >= 1 ? 'hidden' : 'visible');
    },
  }), []);

  return (
    <div ref={overlayRef} aria-hidden="true" className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0d0d0d] px-6">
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
  );
});

export default LoadingGate;
