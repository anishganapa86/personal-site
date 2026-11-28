import { useEffect, useRef } from 'react';
import { subscribe } from '../lib/scroll';

export const NOISE = `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`;
const SPOT = 620;
export const PAD = 16;
export const WALL = '#c9c5bd';
export const GRAIN = 0.13;
const DRIFT = 10;
const fine = window.matchMedia('(pointer: fine)').matches;

export default function BackgroundVideo() {
  const baseRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);
  const spotGrainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || still) return;

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2, a: 0 };
    const cur = { ...target };
    let raf = 0;
    let running = false;

    let vh = window.innerHeight;
    let vw = window.innerWidth;
    let sy = window.scrollY;
    const heroFade = () => Math.max(0, 1 - sy / (vh * 0.8));

    const apply = () => {
      const w = vw;
      const h = vh;
      const px = ((cur.x / w) - 0.5) * DRIFT;
      const py = ((cur.y / h) - 0.5) * DRIFT;
      const sx = cur.x - SPOT / 2;
      const sy = cur.y - SPOT / 2;
      if (baseRef.current) baseRef.current.style.transform = `translate3d(${px}px, ${py}px, 0)`;
      if (spotRef.current) {
        spotRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
        spotRef.current.style.opacity = String(cur.a);
      }
      if (spotGrainRef.current) {
        spotGrainRef.current.style.transform = `translate3d(${-sx - PAD + px}px, ${-sy - PAD + py}px, 0)`;
      }
    };

    const tick = () => {
      cur.x += (target.x - cur.x) * 0.08;
      cur.y += (target.y - cur.y) * 0.08;
      cur.a += (target.a - cur.a) * 0.1;
      apply();
      const settled =
        Math.abs(target.x - cur.x) < 0.1 &&
        Math.abs(target.y - cur.y) < 0.1 &&
        Math.abs(target.a - cur.a) < 0.005;
      if (settled) { running = false; return; }
      raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      target.a = heroFade();
      kick();
    };
    const onScroll = (y: number) => {
      sy = y;
      const a = heroFade();
      if (a === target.a && !running) return;
      target.a = a;
      kick();
    };
    const onResize = () => { vh = window.innerHeight; vw = window.innerWidth; };
    const onLeave = () => { target.a = 0; kick(); };

    window.addEventListener('pointermove', onMove, { passive: true });
    const unsub = subscribe({ update: onScroll });
    window.addEventListener('resize', onResize);
    document.documentElement.addEventListener('pointerleave', onLeave);
    apply();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      unsub();
      window.removeEventListener('resize', onResize);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <>
      <style>{`
        .bm-wall {
          position: fixed; top: 0; left: 0; right: 0; height: 100vh; height: 100lvh; z-index: 0;
          background: ${WALL};
          overflow: hidden;
          pointer-events: none;
        }
        .bm-grain {
          position: absolute; inset: -${PAD}px;
          background-image: ${NOISE};
          opacity: ${GRAIN};
        }
        .bm-fine .bm-grain {
          will-change: transform;
        }
        .bm-spot {
          position: absolute; top: 0; left: 0;
          width: ${SPOT}px; height: ${SPOT}px;
          overflow: hidden;
          opacity: 0;
          will-change: transform, opacity;
          -webkit-mask-image: radial-gradient(circle at center, #000 0%, rgba(0,0,0,0.55) 35%, transparent 70%);
          mask-image: radial-gradient(circle at center, #000 0%, rgba(0,0,0,0.55) 35%, transparent 70%);
        }
        .bm-spot-grain {
          position: absolute; top: 0; left: 0;
          width: calc(100vw + ${PAD * 2}px); height: calc(100vh + ${PAD * 2}px);
          background-image: ${NOISE};
          opacity: 0.2;
          will-change: transform;
        }
      `}</style>
      <div className={fine ? 'bm-wall bm-fine' : 'bm-wall'} aria-hidden="true">
        <div ref={baseRef} className="bm-grain" />
        {fine && (
          <div ref={spotRef} className="bm-spot">
            <div ref={spotGrainRef} className="bm-spot-grain" />
          </div>
        )}
      </div>
    </>
  );
}
