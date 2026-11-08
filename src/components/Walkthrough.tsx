import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type Stop = { place: string; title: string; body: string; tags?: string[] };

const STOPS: Stop[] = [
  {
    place: 'Henderson, Nevada',
    title: 'Where it started',
    body: "I'm a high schooler who got into all of this because I thought Batman's tech was always super sick. That turned into building hardware and software around health and machine learning.",
  },
  {
    place: 'UNLV',
    title: 'First research',
    body: 'Co-authored a poster on measuring body composition with wearable devices.',
    tags: ['Wearables', 'Health data'],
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
  {
    place: 'Everywhere else',
    title: 'Building things',
    body: 'Machine learning for antimicrobial resistance, and the website and operations behind HUG Foundation, a youth-led nonprofit I co-founded.',
    tags: ['ML', 'Web', 'Nonprofit'],
  },
];

type Pt = { x: number; y: number; l: number };
type Branch = { d: string; by: number; ny: number };
type Twig = { d: string; by: number; ey: number };
type Septum = { x: number; y: number };
type Geo = {
  w: number;
  h: number;
  endY: number;
  trunk: string;
  pts: Pt[];
  total: number;
  nodes: { x: number; y: number }[];
  branches: Branch[];
  twigs: Twig[];
  septa: Septum[];
  end: { x: number; y: number };
  mobile: boolean;
};

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

function buildGeo(section: HTMLElement, anchors: HTMLElement[], endAnchor: HTMLElement): Geo {
  const sr = section.getBoundingClientRect();
  const w = sr.width;
  const h = section.offsetHeight;
  const mobile = w < 768;
  const center = w / 2;
  const rail = mobile ? 26 : center;
  const amp = mobile ? 5 : 28;
  const period = mobile ? 520 : 900;
  const er = endAnchor.getBoundingClientRect();
  const endY = er.top - sr.top;
  const ramp = mobile ? 260 : 220;

  const trunkX = (y: number) => {
    const inT = smooth(y / ramp);
    const outT = smooth((endY - y) / ramp);
    const base = center + (rail - center) * Math.min(inT, outT);
    const env = Math.min(inT, outT);
    return base + amp * env * Math.sin((y / period) * Math.PI * 2);
  };

  const pts: Pt[] = [];
  let l = 0;
  for (let y = 0; y <= endY; y += 10) {
    const x = trunkX(y);
    if (pts.length) {
      const p = pts[pts.length - 1];
      l += Math.hypot(x - p.x, y - p.y);
    }
    pts.push({ x, y, l });
  }
  const trunk = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  const nodes = anchors.map(a => {
    const r = a.getBoundingClientRect();
    return { x: r.left - sr.left, y: r.top - sr.top };
  });

  const drop = mobile ? 70 : 120;
  const branches = nodes.map(n => {
    const by = n.y - drop;
    const bx = trunkX(by);
    const d = `M${bx.toFixed(1)} ${by.toFixed(1)} C${(bx + (n.x - bx) * 0.12).toFixed(1)} ${(n.y - drop * 0.25).toFixed(1)} ${(bx + (n.x - bx) * 0.45).toFixed(1)} ${n.y.toFixed(1)} ${n.x.toFixed(1)} ${n.y.toFixed(1)}`;
    return { d, by, ny: n.y };
  });

  const twigs: Twig[] = [];
  const marks = [0, ...nodes.map(n => n.y), endY];
  marks.forEach((y0, i) => {
    const y1 = marks[i + 1];
    if (y1 === undefined) return;
    const span = y1 - y0;
    const count = mobile ? 1 : 2;
    for (let k = 0; k < count; k++) {
      const by = y0 + span * (0.3 + k * 0.32) + (mobile ? 0 : 20);
      if (by < ramp + 40 || by > endY - ramp) continue;
      if (nodes.some(n => Math.abs(by - (n.y - drop)) < 110 || Math.abs(by - n.y) < 60)) continue;
      const side = mobile ? -1 : (i + k) % 2 === 0 ? -1 : 1;
      const len = mobile ? 14 : 38 + ((i * 17 + k * 29) % 34);
      const bx = trunkX(by);
      const ex = bx + side * len;
      const ey = by + len * 0.9;
      const fx = ex + side * len * 0.35;
      const fy = ey + len * 0.15;
      const gx = ex + side * len * 0.1;
      const gy = ey + len * 0.45;
      let d = `M${bx.toFixed(1)} ${by.toFixed(1)} Q${(bx + side * len * 0.15).toFixed(1)} ${(by + len * 0.7).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
      if (!mobile) d += ` M${ex.toFixed(1)} ${ey.toFixed(1)} L${fx.toFixed(1)} ${fy.toFixed(1)} M${ex.toFixed(1)} ${ey.toFixed(1)} L${gx.toFixed(1)} ${gy.toFixed(1)}`;
      twigs.push({ d, by, ey: gy });
    }
  });

  const septa: Septum[] = [];
  for (let y = 140; y < endY - 60; y += mobile ? 90 : 110) septa.push({ x: trunkX(y), y });

  return {
    w, h, endY, trunk, pts, total: l, nodes, branches, twigs, septa,
    end: { x: trunkX(endY), y: endY },
    mobile,
  };
}

function lenAtY(pts: Pt[], y: number) {
  if (y <= 0) return 0;
  const last = pts[pts.length - 1];
  if (y >= last.y) return last.l;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].y < y) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const t = (y - a.y) / (b.y - a.y || 1);
  return a.l + (b.l - a.l) * t;
}

export default function Walkthrough() {
  const sectionRef = useRef<HTMLElement>(null);
  const anchorRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const endRef = useRef<HTMLSpanElement>(null);
  const trunkRef = useRef<SVGPathElement>(null);
  const tipRef = useRef<SVGGElement>(null);
  const branchRefs = useRef<(SVGPathElement | null)[]>([]);
  const nodeRefs = useRef<(SVGGElement | null)[]>([]);
  const twigRefs = useRef<(SVGPathElement | null)[]>([]);
  const septumRefs = useRef<(SVGLineElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const endNodeRef = useRef<SVGGElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const anchors = anchorRefs.current.filter(Boolean) as HTMLElement[];
        if (!endRef.current || anchors.length !== STOPS.length) return;
        setGeo(buildGeo(section, anchors, endRef.current));
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(section);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (!geo) return;
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    const setOn = (el: Element | null, on: boolean) => {
      if (el) el.classList.toggle('wt-on', on);
    };

    const update = () => {
      raf = 0;
      const top = section.getBoundingClientRect().top;
      const tipY = reduce ? Infinity : Math.min(geo.endY, window.innerHeight * 0.62 - top);
      const len = lenAtY(geo.pts, tipY);

      if (trunkRef.current) trunkRef.current.style.strokeDashoffset = String(geo.total - len);

      if (tipRef.current) {
        const visible = tipY > 2 && tipY < geo.endY - 2;
        const ty = Math.max(0, Math.min(geo.endY, tipY));
        const p = geo.pts[Math.min(geo.pts.length - 1, Math.round(ty / 10))];
        tipRef.current.setAttribute('transform', `translate(${p.x.toFixed(1)} ${ty.toFixed(1)})`);
        tipRef.current.style.opacity = visible ? '1' : '0';
      }

      geo.branches.forEach((b, i) => {
        const span = b.ny - b.by + 40;
        const t = Math.max(0, Math.min(1, (tipY - b.by) / span));
        const el = branchRefs.current[i];
        if (el) el.style.strokeDashoffset = String(1 - t);
        const on = t >= 0.98;
        setOn(nodeRefs.current[i], on);
        setOn(cardRefs.current[i], on);
      });

      geo.twigs.forEach((tw, i) => {
        const t = Math.max(0, Math.min(1, (tipY - tw.by) / (tw.ey - tw.by + 60)));
        const el = twigRefs.current[i];
        if (el) el.style.strokeDashoffset = String(1 - t);
      });

      geo.septa.forEach((s, i) => {
        const el = septumRefs.current[i];
        if (el) el.style.opacity = tipY > s.y ? '1' : '0';
      });

      const done = tipY >= geo.endY - 1;
      setOn(endNodeRef.current, done);
      setOn(finaleRef.current, done);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [geo]);

  return (
    <section id="about" ref={sectionRef} className="relative scroll-mt-0 overflow-hidden" style={{ zIndex: 2 }}>
      {geo && (
        <svg
          className="pointer-events-none absolute left-0 top-0"
          width={geo.w}
          height={geo.h}
          viewBox={`0 0 ${geo.w} ${geo.h}`}
          aria-hidden="true"
          style={{ overflow: 'visible' }}
        >
          <path
            ref={trunkRef}
            d={geo.trunk}
            fill="none"
            stroke="black"
            strokeWidth={geo.mobile ? 1.5 : 1.75}
            strokeLinecap="round"
            style={{ strokeDasharray: geo.total, strokeDashoffset: geo.total }}
          />
          {geo.septa.map((s, i) => (
            <line
              key={i}
              ref={el => { septumRefs.current[i] = el; }}
              x1={s.x - 4}
              x2={s.x + 4}
              y1={s.y}
              y2={s.y - 1.5}
              stroke="black"
              strokeOpacity={0.45}
              strokeWidth={1}
              strokeLinecap="round"
              style={{ opacity: 0, transition: 'opacity 0.4s ease' }}
            />
          ))}
          {geo.twigs.map((tw, i) => (
            <path
              key={i}
              ref={el => { twigRefs.current[i] = el; }}
              d={tw.d}
              pathLength={1}
              fill="none"
              stroke="black"
              strokeOpacity={0.5}
              strokeWidth={1}
              strokeLinecap="round"
              style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
            />
          ))}
          {geo.branches.map((b, i) => (
            <path
              key={i}
              ref={el => { branchRefs.current[i] = el; }}
              d={b.d}
              pathLength={1}
              fill="none"
              stroke="black"
              strokeWidth={1.35}
              strokeLinecap="round"
              style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
            />
          ))}
          {geo.nodes.map((n, i) => (
            <g key={i} ref={el => { nodeRefs.current[i] = el; }} className="wt-node" transform={`translate(${n.x} ${n.y})`}>
              <g className="wt-node-inner">
                <circle r={7} fill="white" stroke="black" strokeWidth={1.5} />
                <circle r={2.75} fill="black" />
              </g>
            </g>
          ))}
          <g ref={endNodeRef} className="wt-node" transform={`translate(${geo.end.x} ${geo.end.y})`}>
            <g className="wt-node-inner">
              <circle r={11} fill="black" />
              <circle r={4} fill="white" />
            </g>
          </g>
          <g ref={tipRef} style={{ opacity: 0 }}>
            <circle r={11} fill="black" fillOpacity={0.08} />
            <circle r={3.5} fill="black" />
          </g>
        </svg>
      )}

      <div className="relative mx-auto w-full max-w-6xl px-5 pt-[34vh] sm:px-8 md:pt-[30vh]">
        {STOPS.map((stop, i) => {
          const left = i % 2 === 0;
          return (
            <div key={stop.place} className="relative py-[9vh] md:py-[15vh]">
              <span
                ref={el => { anchorRefs.current[i] = el; }}
                aria-hidden="true"
                className={`absolute top-[calc(9vh+2.7rem)] h-0 w-0 md:top-[calc(15vh+3.4rem)] left-[22px] sm:left-[14px] ${left ? 'md:left-[calc(50%-88px)]' : 'md:left-[calc(50%+88px)]'}`}
              />
              <div
                ref={el => { cardRefs.current[i] = el; }}
                className={`wt-card ml-[46px] sm:ml-[42px] md:w-[calc(50%-120px)] ${left ? 'md:ml-0 md:mr-auto md:text-right' : 'md:ml-[calc(50%+120px)]'}`}
              >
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
                      <span key={t} className="rounded-full border border-black/15 bg-white/55 px-3 py-1 text-[12px] text-black/70 backdrop-blur-sm">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="relative flex flex-col items-center pb-[12vh] pt-[16vh] text-center">
          <span ref={endRef} aria-hidden="true" className="h-0 w-0" />
          <div ref={finaleRef} className="wt-card mt-10">
            <h2
              className="text-black"
              style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(40px, 7vw, 80px)', lineHeight: 0.95, letterSpacing: '-0.03em' }}
            >
              Here's some of it.
            </h2>
          </div>
        </div>
      </div>
    </section>
  );
}
