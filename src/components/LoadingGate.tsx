import { forwardRef, useImperativeHandle, useRef } from 'react';
import { drawSprite, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';
import { css } from '../lib/scroll';

const SCALE = 4;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};

export type GateHandle = { update: (g: number, moving: boolean, y: number, cx: number, cy: number) => void };

const LoadingGate = forwardRef<GateHandle>(function LoadingGate(_, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const promptRef = useRef<HTMLParagraphElement>(null);
  const state = useRef({ frame: '', ready: false, mask: '' });

  useImperativeHandle(ref, () => ({
    update: (g, moving, y, cx, cy) => {
      const s = state.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const overlay = overlayRef.current;
      if (!canvas || !ctx || !overlay) return;
      if (!s.ready) {
        canvas.width = SPRITE_W * SCALE;
        canvas.height = SPRITE_H * SCALE;
        ctx.imageSmoothingEnabled = false;
        s.ready = true;
      }

      const frame: FrameName = g > 0.3 ? 'jump' : moving ? (Math.floor(y / 26) % 2 ? 'run1' : 'run2') : 'idle';
      if (frame !== s.frame) {
        s.frame = frame;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSprite(ctx, frame, 0, 0, SCALE);
      }

      css(cardRef.current, 'opacity', String(1 - smooth((g - 0.34) / 0.14)));
      css(cardRef.current, 'transform', `scale(${(1 + smooth((g - 0.34) / 0.14) * 0.08).toFixed(3)})`);
      css(promptRef.current, 'visibility', g > 0.02 ? 'hidden' : 'visible');

      const open = smooth((g - 0.45) / 0.5);
      const maxR = Math.hypot(overlay.clientWidth, overlay.clientHeight) + 20;
      const r = Math.round((open * maxR) / 6) * 6;
      const mask = r <= 0 ? 'none' : `radial-gradient(circle at ${Math.round(cx)}px ${Math.round(cy)}px, transparent ${r}px, #000 ${r + 1}px)`;
      if (mask !== s.mask) {
        s.mask = mask;
        overlay.style.setProperty('mask-image', mask);
        overlay.style.setProperty('-webkit-mask-image', mask);
      }
      css(overlay, 'visibility', r >= maxR ? 'hidden' : 'visible');
    },
  }), []);

  return (
    <div ref={overlayRef} aria-hidden="true" className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d0d0d] px-6">
      <div ref={cardRef} className="flex flex-col items-center text-center">
        <p className="text-[10px] tracking-[0.2em] text-white/45 sm:text-[12px]" style={pixelFont}>STAGE 2</p>
        <h2 className="mt-5 text-[26px] text-white sm:text-[40px]" style={pixelFont}>INTERESTS</h2>
        <div className="mt-9 flex items-center gap-5">
          <canvas ref={canvasRef} className="block" style={{ imageRendering: 'pixelated', width: SPRITE_W * SCALE, height: SPRITE_H * SCALE }} />
          <span className="text-[16px] text-white sm:text-[20px]" style={pixelFont}>x 6</span>
        </div>
        <p className="mt-8 text-[9px] text-white/45 sm:text-[10px]" style={pixelFont}>FIND ALL SIX</p>
        <p ref={promptRef} className="mt-3 animate-pulse text-[9px] text-white/70 sm:text-[10px]" style={pixelFont}>SCROLL TO START</p>
      </div>
    </div>
  );
});

export default LoadingGate;
