import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import { css } from '../lib/scroll';

const pixelFont = { fontFamily: 'var(--font-pixel)' };

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};

export type GateHandle = { update: (g: number, cx: number, cy: number) => void };

const LoadingGate = forwardRef<GateHandle, { children?: ReactNode }>(function LoadingGate({ children }, ref) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const state = useRef({ mask: '', g: -1, cx: -1, cy: -1, w: 0, h: 0 });

  useImperativeHandle(ref, () => ({
    update: (g, cx, cy) => {
      const s = state.current;
      const overlay = overlayRef.current;
      if (!overlay) return;
      if (!s.w) {
        s.w = overlay.clientWidth;
        s.h = overlay.clientHeight;
        new ResizeObserver(() => { s.w = overlay.clientWidth; s.h = overlay.clientHeight; s.g = -1; }).observe(overlay);
      }
      if (g === s.g && cx === s.cx && cy === s.cy) return;
      s.g = g;
      s.cx = cx;
      s.cy = cy;

      css(cardRef.current, 'opacity', String(1 - smooth((g - 0.34) / 0.14)));
      css(cardRef.current, 'transform', `scale(${(1 + smooth((g - 0.34) / 0.14) * 0.08).toFixed(3)})`);
      css(promptRef.current, 'visibility', g > 0.02 ? 'hidden' : 'visible');

      const open = smooth((g - 0.4) / 0.42);
      const maxR = Math.hypot(s.w, s.h) + 20;
      const r = Math.round((open * maxR) / 6) * 6;
      const mask = r <= 0 ? 'none' : `radial-gradient(circle at ${Math.round(cx)}px ${Math.round(cy)}px, transparent ${r}px, #000 ${r + 1}px)`;
      if (mask !== s.mask) {
        s.mask = mask;
        overlay.style.setProperty('mask-image', mask);
        overlay.style.setProperty('-webkit-mask-image', mask);
      }
      css(overlay, 'visibility', open >= 0.999 ? 'hidden' : 'visible');
    },
  }), []);

  return (
    <div ref={overlayRef} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0d0d0d] px-6">
      <div ref={cardRef} className="flex flex-col items-center text-center">
        <p className="text-[10px] tracking-[0.2em] text-white/45 sm:text-[12px]" style={pixelFont} aria-hidden="true">STAGE 2</p>
        <h2 className="mt-5 text-[26px] text-white sm:text-[40px]" style={pixelFont}>INTERESTS</h2>
        <div ref={promptRef} className="pointer-events-auto mt-10 flex max-w-[340px] flex-col items-center">{children}</div>
      </div>
    </div>
  );
});

export default LoadingGate;
