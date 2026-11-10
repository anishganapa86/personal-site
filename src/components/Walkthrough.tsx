import { useEffect, useRef } from 'react';
import { subscribe, viewport, css } from '../lib/scroll';
import { NOISE, PAD, WALL } from './BackgroundVideo';

type Stop = { place: string; title: string; body: string; tags?: string[] };

const STOPS: Stop[] = [
  {
    place: 'Why I started',
    title: 'Henderson, Nevada',
    body: "I grew up hearing doctors explain things to my family that I didn't understand. I also grew up on Spider-Man and Batman, two people who solved problems by building their own tech. Coding gave me a way to connect the two: software that makes biology make sense.",
  },
  {
    place: 'UC Merced',
    title: 'Genomics',
    body: 'Benchmarking peak callers on CUT&RUN chromatin data in Candida albicans, which became a first-author paper at IEEE BIBM 2026. Now also untangling multi-mapped reads in Coccidioides RNA-seq.',
    tags: ['CUT&RUN', 'RNA-seq', 'Pipelines'],
  },
  {
    place: 'USC',
    title: 'Mapping a disease',
    body: 'Building an evidence-attributed knowledge graph of the signaling behind uterine fibroids, which feeds a mechanistic model of fibrosis.',
    tags: ['Knowledge graphs', 'LLM extraction'],
  },
];

type StopGeo = { y: number; side: number; edge: number };
type Layout = {
  w: number;
  endY: number;
  mobile: boolean;
  center: number;
  rail: number;
  amp: number;
  period: number;
  ramp: number;
  outer: number;
  inner: number;
  spread: number;
  stops: StopGeo[];
};

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const CARD_RISE = 28;
const touch = window.matchMedia('(pointer: coarse)').matches;
const MAX_CANVAS_PX = 12e6;
const TILE = 512;
const SNAP = 4;
const BAND_PAD = 16;
const curtained = touch && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Surface = { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D; top: number; h: number };

const geometry = (L: Layout, opens: number[]) => {
  const baseX = (y: number) => {
    const t = Math.min(smooth(y / L.ramp), smooth((L.endY - y) / L.ramp));
    return { x: L.center + (L.rail - L.center) * t, env: t };
  };

  const strandsAt = (y: number) => {
    const { x, env } = baseX(y);
    let sep = 0;
    let side = 1;
    L.stops.forEach((s, i) => {
      const g = opens[i] * Math.exp(-(((y - s.y) / L.spread) ** 2));
      if (g > sep) { sep = g; side = s.side; }
    });
    const phi = (y / L.period) * Math.PI * 2;
    const twist = L.amp * env * Math.sin(phi) * (1 - sep);
    const upOuter = side > 0 ? L.outer : L.inner;
    const downOuter = side > 0 ? L.inner : L.outer;
    const plus = x + twist + (L.amp + upOuter) * sep;
    const minus = x - twist - (L.amp + downOuter) * sep;
    return { plus, minus, cos: Math.cos(phi), sep, env, x };
  };

  return { baseX, strandsAt };
};

const offsetIn = (el: HTMLElement, root: HTMLElement) => {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

export default function Walkthrough() {
  const sectionRef = useRef<HTMLElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const anchorRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const endRef = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const marksRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLSpanElement>(null);
  const plusRef = useRef<HTMLSpanElement>(null);
  const minusRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const layer = layerRef.current;
    if (!section || !layer) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let surfaces: Surface[] = [];
    let layout: Layout | null = null;
    let vh = viewport.h;
    let surfW = -1;
    let surfH = -1;
    let sectionTop = 0;
    let sectionH = 0;
    let scrollY = 0;
    let cleared = true;
    let stale = true;
    let layoutSig = '';
    let drawnTip = 0;
    let drawnOpens: number[] = [];
    let lineY = 0;
    let ahead = 0;
    const cardOn: boolean[] = [];

    const build = (w: number, h: number) => {
      surfW = w;
      surfH = h;
      const heights = touch ? Array.from({ length: Math.ceil(h / TILE) }, (_, i) => Math.min(TILE, h - i * TILE)) : [h];
      surfaces.slice(heights.length).forEach(s => s.el.remove());
      const next: Surface[] = [];
      heights.forEach((th, i) => {
        let s = surfaces[i];
        if (!s) {
          const el = document.createElement('canvas');
          const ctx = el.getContext('2d');
          if (!ctx) return;
          el.style.cssText = touch ? 'position:absolute;left:0;display:block' : 'position:sticky;top:0;display:block';
          layer.appendChild(el);
          s = { el, ctx, top: 0, h: 0 };
        }
        const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PX / Math.max(1, w * th)));
        s.top = i * TILE;
        s.h = th;
        s.el.width = Math.round(w * dpr);
        s.el.height = Math.round(th * dpr);
        s.el.style.width = `${w}px`;
        s.el.style.height = `${th}px`;
        if (touch) s.el.style.top = `${s.top}px`;
        s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        next.push(s);
      });
      surfaces = next;
      cleared = true;
      stale = true;
    };

    const measure = () => {
      const sr = section.getBoundingClientRect();
      sectionTop = sr.top + window.scrollY;
      sectionH = sr.height;
      const w = sr.width;
      vh = viewport.h;
      const mobile = w < 768;
      const h = touch ? Math.ceil(sr.height) : viewport.lvh;
      if (w !== surfW || h !== surfH) build(w, h);
      const center = w / 2;
      const stops = anchorRefs.current.map(a => {
        const o = offsetIn(a!, section);
        return { y: o.y + CARD_RISE, side: mobile || o.x > center ? 1 : -1, edge: o.x };
      });
      layout = {
        w,
        endY: offsetIn(endRef.current!, section).y,
        mobile,
        center,
        rail: mobile ? 30 : center,
        amp: mobile ? 12 : 34,
        period: mobile ? 150 : 230,
        ramp: mobile ? 240 : 200,
        outer: mobile ? 20 : 76,
        inner: mobile ? 0 : 14,
        spread: mobile ? 95 : 125,
        stops,
      };
      if (curtained) {
        lineY = Math.round(vh * 0.62);
        ahead = Math.max(0, Math.ceil(vh) - lineY);
        const cover = ahead + 32;
        css(section, '--wt-line', `${lineY}px`);
        css(curtainRef.current, 'height', `${cover}px`);
        css(boxRef.current, 'height', `${Math.ceil(layout.endY + 18 + cover)}px`);
      }
      const sig = [w, layout.endY, ...stops.flatMap(s => [s.y, s.edge, s.side])].join(',');
      if (sig !== layoutSig) {
        layoutSig = sig;
        stale = true;
      }
    };

    const paint = (ctx: CanvasRenderingContext2D, L: Layout, off: number, y0: number, y1: number, tipY: number, opens: number[], marks = true) => {
      const { baseX, strandsAt } = geometry(L, opens);

      if (y1 <= y0) return;

      const LEVELS = 6;
      const plusPaths = Array.from({ length: LEVELS }, () => new Path2D());
      const minusPaths = Array.from({ length: LEVELS }, () => new Path2D());
      const step = 2;
      let prev = strandsAt(y0);
      for (let y = y0 + step; y <= y1; y += step) {
        const cur = strandsAt(y);
        const front = (cur.cos + 1) / 2;
        const dp = Math.max(front, cur.sep, 1 - cur.env);
        const dm = Math.max(1 - front, cur.sep, 1 - cur.env);
        const lp = Math.min(LEVELS - 1, Math.floor(dp * LEVELS));
        const lm = Math.min(LEVELS - 1, Math.floor(dm * LEVELS));
        plusPaths[lp].moveTo(prev.plus, y - step + off);
        plusPaths[lp].lineTo(cur.plus, y + off);
        minusPaths[lm].moveTo(prev.minus, y - step + off);
        minusPaths[lm].lineTo(cur.minus, y + off);
        prev = cur;
      }

      const rungGap = L.mobile ? 11 : 13;
      ctx.lineCap = 'round';
      for (let y = Math.ceil(y0 / rungGap) * rungGap; y <= y1; y += rungGap) {
        const s = strandsAt(y);
        const lag = smooth((tipY - y) / 70);
        if (lag <= 0) continue;
        const sy = y + off;
        const gap = s.plus - s.minus;
        if (s.sep < 0.2 && Math.abs(gap) > 2.5) {
          ctx.strokeStyle = `rgba(0,0,0,${(0.32 * lag * (1 - s.sep)).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(s.minus, sy);
          ctx.lineTo(s.plus, sy);
          ctx.stroke();
        }
        if (s.sep > 0.05) {
          const stub = Math.min(9, Math.abs(gap) * 0.25) * Math.min(1, s.sep * 1.5);
          ctx.strokeStyle = `rgba(0,0,0,${(0.5 * s.sep).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(s.plus, sy);
          ctx.lineTo(s.plus - stub, sy);
          ctx.moveTo(s.minus, sy);
          ctx.lineTo(s.minus + stub, sy);
          ctx.stroke();
        }
      }

      for (let i = 0; i < LEVELS; i++) {
        const t = (i + 0.5) / LEVELS;
        ctx.strokeStyle = `rgba(0,0,0,${(0.22 + 0.78 * t).toFixed(3)})`;
        ctx.lineWidth = (L.mobile ? 1.1 : 1.2) + t * (L.mobile ? 0.9 : 1.3);
        ctx.stroke(plusPaths[i]);
        ctx.stroke(minusPaths[i]);
      }

      L.stops.forEach((s, i) => {
        const o = opens[i];
        if (o < 0.85 || s.y < y0 || s.y > y1 + 200) return;
        const st = strandsAt(s.y);
        const from = s.side > 0 ? st.plus + 8 : st.minus - 8;
        const to = s.edge - s.side * 10;
        const k = smooth((o - 0.85) / 0.15);
        const sy = s.y + off;
        ctx.strokeStyle = `rgba(0,0,0,${(0.45 * k).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(from, sy);
        ctx.lineTo(from + (to - from) * k, sy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(0,0,0,${k.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(to, sy, 2.5 * k + 0.01, 0, Math.PI * 2);
        ctx.fill();
      });

      if (tipY < L.endY - 1) {
        if (!marks) return;
        const t = strandsAt(tipY);
        const ty = tipY + off;
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.beginPath();
        ctx.arc((t.plus + t.minus) / 2, ty, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(t.plus, ty, 2.5, 0, Math.PI * 2);
        ctx.arc(t.minus, ty, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const ex = baseX(L.endY).x;
        const ey = L.endY + off;
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(ex, ey, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.beginPath();
        ctx.arc(ex, ey, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawTiles = (L: Layout, tip: number, opens: number[]) => {
      const bands: [number, number][] = [];
      if (stale) {
        bands.push([0, surfH]);
      } else {
        if (tip !== drawnTip) {
          const a = Math.min(tip, drawnTip);
          const b = Math.max(tip, drawnTip);
          bands.push([a - 80, b + 40]);
          if (ahead) bands.push([a + ahead - 8, b + ahead + 8]);
        }
        L.stops.forEach((s, i) => {
          if (opens[i] !== drawnOpens[i]) bands.push([s.y - L.spread * 3, s.y + L.spread * 3]);
        });
        if (!bands.length) return;
      }
      stale = false;
      drawnTip = tip;
      drawnOpens = opens;
      const limit = Math.min(L.endY, tip + ahead);
      const merged: [number, number][] = [];
      bands
        .map(([a, b]): [number, number] => [Math.max(0, Math.floor(a / SNAP) * SNAP), Math.min(surfH, Math.ceil(b / SNAP) * SNAP)])
        .sort((x, y) => x[0] - y[0])
        .forEach(band => {
          const last = merged[merged.length - 1];
          if (last && band[0] <= last[1]) last[1] = Math.max(last[1], band[1]);
          else merged.push(band);
        });
      for (const [lo, hi] of merged) {
        for (const s of surfaces) {
          const a = Math.max(lo, s.top);
          const b = Math.min(hi, s.top + s.h);
          if (b <= a) continue;
          s.ctx.save();
          s.ctx.beginPath();
          s.ctx.rect(0, a - s.top, L.w, b - a);
          s.ctx.clip();
          s.ctx.clearRect(0, a - s.top, L.w, b - a);
          paint(s.ctx, L, -s.top, Math.max(0, a - BAND_PAD), Math.min(limit, b + BAND_PAD), tip, opens, !curtained);
          s.ctx.restore();
        }
      }
    };

    const placeMarks = (L: Layout, tip: number, opens: number[]) => {
      const on = tip > 0 && tip < L.endY - 1;
      css(marksRef.current, 'opacity', on ? '1' : '0');
      if (!on) return;
      const t = geometry(L, opens).strandsAt(tip);
      const at = (x: number) => `translate3d(${x.toFixed(1)}px, 0, 0) translate(-50%, -50%)`;
      css(haloRef.current, 'transform', at((t.plus + t.minus) / 2));
      css(plusRef.current, 'transform', at(t.plus));
      css(minusRef.current, 'transform', at(t.minus));
    };

    const draw = () => {
      if (!layout || !surfaces.length) return;
      const L = layout;
      const top = sectionTop - scrollY;
      const tipY = reduce ? L.endY : Math.min(L.endY, (curtained ? lineY : vh * 0.62) - top);

      const opens = L.stops.map(s => (reduce ? 1 : smooth((tipY - (s.y - 190)) / 230)));
      opens.forEach((o, i) => {
        const on = o > 0.82;
        if (cardOn[i] === on) return;
        cardOn[i] = on;
        cardRefs.current[i]?.classList.toggle('wt-on', on);
      });

      if (touch) {
        drawTiles(L, Math.max(0, tipY), opens);
        if (curtained) placeMarks(L, tipY, opens);
        return;
      }

      const s = surfaces[0];
      const pinned = Math.min(Math.max(top, 0), top + sectionH - s.h);
      const off = top - pinned;
      const visible = top < vh + 40 && top + sectionH > -40;
      if (!visible || tipY <= 0) {
        if (!cleared) { s.ctx.clearRect(0, 0, L.w, s.h); cleared = true; }
        return;
      }
      s.ctx.clearRect(0, 0, L.w, s.h);
      cleared = false;
      paint(s.ctx, L, off, Math.max(0, -off - 30), Math.min(tipY, -off + s.h + 30), tipY, opens);
    };

    let lastY = NaN;
    let measured = 0;
    const unsub = subscribe({
      measure: () => { measure(); measured++; },
      update: (y) => {
        if (y === lastY && measured === 0) return;
        measured = 0;
        lastY = y;
        scrollY = y;
        draw();
      },
    });
    return () => {
      unsub();
      surfaces.forEach(s => s.el.remove());
    };
  }, []);

  return (
    <section id="about" ref={sectionRef} className="relative" style={{ zIndex: 2 }}>
      <div ref={layerRef} className="pointer-events-none absolute inset-0" aria-hidden="true" />
      {curtained && (
        <div ref={boxRef} className="pointer-events-none absolute inset-x-0 top-0" aria-hidden="true">
          <div ref={curtainRef} className="sticky" style={{ top: 'var(--wt-line)' }}>
            <div className="absolute inset-0 overflow-hidden" style={{ background: WALL }}>
              <div
                className="absolute"
                style={{ left: -PAD, right: -PAD, top: `calc(var(--wt-line) * -1 - ${PAD}px)`, height: `calc(100lvh + ${PAD * 2}px)`, backgroundImage: NOISE, opacity: 0.055 }}
              />
            </div>
            <div ref={marksRef} className="absolute left-0 top-0" style={{ opacity: 0 }}>
              <span ref={haloRef} className="absolute left-0 top-0 block h-6 w-6 rounded-full bg-black/8" />
              <span ref={plusRef} className="absolute left-0 top-0 block h-[5px] w-[5px] rounded-full bg-black" />
              <span ref={minusRef} className="absolute left-0 top-0 block h-[5px] w-[5px] rounded-full bg-black" />
            </div>
          </div>
        </div>
      )}

      <div className="relative mx-auto w-full max-w-6xl px-5 pt-[calc(var(--vu)*34)] sm:px-8 md:pt-[calc(var(--vu)*32)]">
        {STOPS.map((stop, i) => {
          const left = i % 2 === 1;
          return (
            <div key={stop.place} className="relative py-[calc(var(--vu)*10)] md:py-[calc(var(--vu)*17)]">
              <div
                ref={el => { cardRefs.current[i] = el; }}
                className={`wt-card relative ml-[70px] sm:ml-[66px] md:w-[calc(50%-150px)] ${left ? 'md:ml-0 md:mr-auto md:text-right' : 'md:ml-[calc(50%+150px)]'}`}
              >
                <span
                  ref={el => { anchorRefs.current[i] = el; }}
                  aria-hidden="true"
                  className={`absolute top-[2.45rem] h-0 w-0 md:top-[3.05rem] ${left ? 'left-0 md:left-auto md:right-0' : 'left-0'}`}
                />
                <div className={`mb-3 flex items-center gap-3 text-[11px] uppercase tracking-[0.25em] text-black/45 ${left ? 'md:justify-end' : ''}`}>
                  <span className="tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  <span className="h-px w-8 bg-black/20" />
                  <span>{stop.title}</span>
                </div>
                <h3
                  className="text-black"
                  style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(34px, 5.4vw, 58px)', lineHeight: 1.0, letterSpacing: '-0.025em' }}
                >
                  {stop.place}
                </h3>
                <p className={`mt-5 text-black/75 ${left ? 'md:ml-auto' : ''}`} style={{ fontSize: 'clamp(16px, 1.6vw, 18px)', lineHeight: 1.6, maxWidth: '42ch' }}>
                  {stop.body}
                </p>
                {stop.tags && (
                  <div className={`mt-5 flex flex-wrap gap-2 ${left ? 'md:justify-end' : ''}`}>
                    {stop.tags.map(t => (
                      <span key={t} className="rounded-full border border-black/15 bg-white/55 px-3 py-1 text-[12px] text-black/70 backdrop-blur-sm pointer-coarse:bg-white/80 pointer-coarse:backdrop-blur-none">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div className="relative h-[calc(var(--vu)*34)] md:h-[calc(var(--vu)*38)]">
          <span ref={endRef} aria-hidden="true" className="absolute bottom-[calc(var(--vu)*8)] left-0 h-0 w-0" />
        </div>
      </div>
    </section>
  );
}
