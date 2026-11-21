import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { subscribe, viewport, docTop, sectionProgress, css, attr } from '../lib/scroll';

const FIELDS = [
  'Genomics',
  'Bioinformatics',
  'Microbiology',
  'Computational biology',
  'Machine learning',
  'Pharmacokinetics',
];

const TOOLS = [
  'Python',
  'TypeScript',
  'React',
  'FastAPI',
  'Jupyter',
  'Linux / WSL',
  'conda',
  'Git',
  'STAR',
  'MACS3',
  'SEACR',
  'WonderPeaks',
  'GNINA',
  'LLM pipelines',
];

const OBJECTIVES = [
  { mag: 4, na: '0.10', scale: '500 µm' },
  { mag: 10, na: '0.25', scale: '200 µm' },
  { mag: 40, na: '0.65', scale: '50 µm' },
  { mag: 100, na: '1.25 oil', scale: '10 µm' },
];

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const rand = (() => {
  let s = 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
})();

type Yeast = { x: number; y: number; rx: number; ry: number; rot: number; bud?: { dx: number; dy: number; r: number } };
type Rod = { x: number; y: number; rot: number; len: number };

const YEAST: Yeast[] = [];
const RODS: Rod[] = [];
const SPECKS: { x: number; y: number; r: number }[] = [];

for (let i = 0; i < 26; i++) {
  const a = rand() * Math.PI * 2;
  const d = 270 + rand() * 230;
  const rx = 20 + rand() * 18;
  const y: Yeast = { x: 500 + Math.cos(a) * d, y: 500 + Math.sin(a) * d, rx, ry: rx * (0.72 + rand() * 0.16), rot: rand() * 180 };
  if (rand() > 0.55) {
    const ba = rand() * Math.PI * 2;
    y.bud = { dx: Math.cos(ba) * rx * 1.25, dy: Math.sin(ba) * rx * 1.05, r: rx * (0.38 + rand() * 0.2) };
  }
  YEAST.push(y);
}
for (let i = 0; i < 40; i++) {
  const a = rand() * Math.PI * 2;
  const d = 220 + rand() * 300;
  RODS.push({ x: 500 + Math.cos(a) * d, y: 500 + Math.sin(a) * d, rot: rand() * 180, len: 10 + rand() * 9 });
}
for (let i = 0; i < 18; i++) SPECKS.push({ x: rand() * 1000, y: rand() * 1000, r: 1 + rand() * 2.5 });

const HYPHA = [
  { x: 118, y: 640, rot: 28 },
  { x: 150, y: 662, rot: 36 },
  { x: 178, y: 690, rot: 48 },
  { x: 200, y: 724, rot: 60 },
];

function Specimen() {
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      {SPECKS.map((s, i) => (
        <circle key={`s${i}`} cx={s.x} cy={s.y} r={s.r} fill="black" fillOpacity={0.18} />
      ))}
      {RODS.map((r, i) => (
        <rect key={`r${i}`} x={r.x - r.len / 2} y={r.y - 3.5} width={r.len} height={7} rx={3.5} transform={`rotate(${r.rot} ${r.x} ${r.y})`} fill="black" fillOpacity={0.16} stroke="black" strokeOpacity={0.4} strokeWidth={1.2} />
      ))}
      {HYPHA.map((h, i) => (
        <ellipse key={`h${i}`} cx={h.x} cy={h.y} rx={24} ry={10} transform={`rotate(${h.rot} ${h.x} ${h.y})`} fill="black" fillOpacity={0.07} stroke="black" strokeOpacity={0.5} strokeWidth={1.6} />
      ))}
      {YEAST.map((y, i) => (
        <g key={`y${i}`} transform={`rotate(${y.rot} ${y.x} ${y.y})`}>
          <ellipse cx={y.x} cy={y.y} rx={y.rx + 3} ry={y.ry + 3} fill="white" fillOpacity={0.45} />
          <ellipse cx={y.x} cy={y.y} rx={y.rx} ry={y.ry} fill="black" fillOpacity={0.07} stroke="black" strokeOpacity={0.55} strokeWidth={1.8} />
          <circle cx={y.x - y.rx * 0.2} cy={y.y + y.ry * 0.1} r={y.rx * 0.32} fill="black" fillOpacity={0.14} />
          <circle cx={y.x + y.rx * 0.35} cy={y.y - y.ry * 0.25} r={y.rx * 0.14} fill="black" fillOpacity={0.22} />
          {y.bud && (
            <ellipse cx={y.x + y.bud.dx} cy={y.y + y.bud.dy} rx={y.bud.r} ry={y.bud.r * 0.85} fill="black" fillOpacity={0.06} stroke="black" strokeOpacity={0.5} strokeWidth={1.5} />
          )}
        </g>
      ))}
    </svg>
  );
}

function Reticle() {
  const ticks = [];
  for (let i = 0; i <= 100; i += 2) {
    const x = -250 + i * 5;
    const major = i % 10 === 0;
    ticks.push(<line key={i} x1={x} x2={x} y1={330} y2={330 - (major ? 18 : i % 10 === 5 ? 12 : 7)} stroke="black" strokeOpacity={0.55} strokeWidth={major ? 1.4 : 1} />);
    if (major) ticks.push(<text key={`t${i}`} x={x} y={352} textAnchor="middle" fontSize={13} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.5}>{i / 10}</text>);
  }
  return (
    <svg viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid meet" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <line x1={-500} x2={500} y1={0} y2={0} stroke="black" strokeOpacity={0.12} strokeWidth={1} />
      <line x1={0} x2={0} y1={-500} y2={500} stroke="black" strokeOpacity={0.12} strokeWidth={1} />
      <line x1={-250} x2={250} y1={330} y2={330} stroke="black" strokeOpacity={0.55} strokeWidth={1.4} />
      {ticks}
    </svg>
  );
}

function LineMicroscope({ drawRef, svgRef }: { drawRef: RefObject<SVGGElement>; svgRef: RefObject<SVGSVGElement> }) {
  const common = { fill: 'none', stroke: 'black', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1 };
  const solid = { ...common, fill: '#c9c5bd' };
  return (
    <svg ref={svgRef} viewBox="-200 -100 820 820" preserveAspectRatio="xMidYMid meet" className="mic-svg absolute inset-0 h-full w-full" aria-hidden="true">
      <g ref={drawRef}>
        <path {...solid} d="M268 498 C292 430 300 360 288 300 C280 262 262 238 238 226 L222 258 C240 268 254 286 258 312 C266 362 258 432 238 498 Z" />
        <rect {...solid} x={78} y={498} width={262} height={34} rx={10} />
        <path {...common} d="M96 532 L96 540 M322 532 L322 540" />
        <circle {...solid} cx={196} cy={478} r={12} />
        <path {...common} d="M196 466 L196 412" strokeOpacity={0.35} />
        <rect {...solid} x={180} y={392} width={32} height={20} rx={3} />
        <rect {...solid} x={100} y={378} width={200} height={14} rx={3} />
        <rect {...solid} x={148} y={370} width={96} height={8} rx={1.5} />
        <path {...common} d="M128 378 L128 366 L160 362 M268 378 L268 366 L236 362" />
        <circle {...solid} cx={272} cy={336} r={26} />
        <circle {...solid} cx={272} cy={336} r={14} />
        <circle {...common} cx={272} cy={336} r={4} />
        <path {...solid} d="M150 232 L248 232 L256 296 L142 296 Z" />
        <path {...solid} d="M160 296 L232 296 L222 316 L170 316 Z" />
        <path {...solid} d="M172 316 L184 316 L180 356 L168 354 Z" />
        <path {...solid} d="M189 316 L203 316 L202 362 L190 362 Z" />
        <path {...solid} d="M208 316 L220 316 L226 354 L214 356 Z" />
        <rect {...solid} x={178} y={150} width={36} height={82} rx={3} />
        <rect {...solid} x={184} y={92} width={24} height={58} rx={2} />
        <rect {...solid} x={180} y={80} width={32} height={14} rx={3} />
        <ellipse cx={196} cy={80} rx={16} ry={5} fill="#111" stroke="black" strokeWidth={2} pathLength={1} />
        <ellipse cx={192} cy={79} rx={4} ry={1.4} fill="white" fillOpacity={0.6} />
      </g>
    </svg>
  );
}

const touch = window.matchMedia('(pointer: coarse)').matches;
const scrollCss =
  touch &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
  typeof CSS !== 'undefined' &&
  CSS.supports('animation-timeline', 'scroll(root block)') &&
  CSS.supports('animation-range', '10px 20px');

export default function Microscope() {
  const sectionRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drawRef = useRef<SVGGElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const fovRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const specimenRef = useRef<HTMLDivElement>(null);
  const softRef = useRef<HTMLDivElement>(null);
  const sharpRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const whiteRef = useRef<HTMLDivElement>(null);
  const objRef = useRef<HTMLSpanElement>(null);
  const scaleRef = useRef<HTMLSpanElement>(null);
  const focusRef = useRef<HTMLSpanElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const chipRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shapes = drawRef.current ? (Array.from(drawRef.current.children) as SVGElement[]) : [];
    let lastObj = -1;
    let lastP = NaN;
    let lastDraw = NaN;
    let top = 0;
    let height = 0;
    let vw = 0;
    let vh = 0;
    let mobile = false;
    let rMax = 1;
    let cover = 1;
    let dirty = true;
    let cssMode = scrollCss;
    let verified = 0;
    let misses = 0;
    let exiting = false;
    if (cssMode) section.classList.add('mic-css');

    const measure = () => {
      top = docTop(section);
      height = section.offsetHeight;
      vw = viewport.w;
      vh = viewport.h;
      mobile = vw < 768;
      rMax = Math.max(1, mobile ? Math.max(vw * 0.6, vh * 0.36) : Math.min(vw, vh) * 0.45);
      cover = Math.hypot(vw, vh) / 2 + 30;
      const d = `${(rMax * 2).toFixed(1)}px`;
      css(discRef.current, 'width', d);
      css(discRef.current, 'height', d);
      const rd = `${(rMax * 2 + 26).toFixed(1)}px`;
      css(ringRef.current, 'width', rd);
      css(ringRef.current, 'height', rd);
      if (cssMode) {
        const len = Math.max(1, height - vh);
        css(section, '--mic-s', `${top.toFixed(1)}px`);
        css(section, '--mic-e', `${(top + len).toFixed(1)}px`);
        css(section, '--mic-l', `${len.toFixed(1)}px`);
        css(section, '--mic-r', `${rMax.toFixed(1)}px`);
        css(section, '--mic-cover-r', `${cover.toFixed(1)}px`);
        css(section, '--mic-ring0', (13 / (rMax + 13)).toFixed(4));
      }
      dirty = true;
    };

    const update = (y: number) => {
      if (cssMode && verified < 12 && probeRef.current) {
        const want = Math.max(0, Math.min(1, y / Math.max(1, top + height - vh)));
        const got = parseFloat(getComputedStyle(probeRef.current).opacity);
        if (Math.abs(got - want) > 0.08) {
          if (++misses >= 3) {
            cssMode = false;
            dirty = true;
            section.classList.remove('mic-css', 'mic-exit');
          }
        } else {
          misses = 0;
          if (want > 0.2 && Math.abs(want - 0.5) > 0.15) verified++;
        }
      }
      const p = reduce ? 0.78 : sectionProgress(top, height, y);
      if (p === lastP && !dirty) return;
      lastP = p;
      dirty = false;

      const draw = reduce ? 1 : smooth(p / 0.1);
      if (draw !== lastDraw) {
        lastDraw = draw;
        shapes.forEach((s, i) => {
          const t = smooth(draw * 1.6 - (i / shapes.length) * 0.6);
          if (t >= 0.999) {
            css(s, 'stroke-dasharray', 'none');
            css(s, 'stroke-dashoffset', '0');
            css(s, 'vector-effect', 'non-scaling-stroke');
          } else {
            css(s, 'vector-effect', 'none');
            css(s, 'stroke-dasharray', '1');
            css(s, 'stroke-dashoffset', String(1 - t));
          }
          css(s, 'fill-opacity', String(t));
        });
      }

      const zoom = smooth((p - 0.12) / 0.15);
      const svg = svgRef.current;
      if (svg) {
        const svgOpacity = 1 - smooth((p - 0.24) / 0.04);
        if (!cssMode) css(svg, 'opacity', String(svgOpacity));
        css(svg, 'visibility', svgOpacity <= 0 ? 'hidden' : 'visible');
        if (svgOpacity > 0) {
          const aspect = vw / vh;
          let h0 = 560 / (mobile ? 0.62 : 0.7);
          let w0 = h0 * aspect;
          if (w0 < 400) { w0 = 400; h0 = w0 / aspect; }
          const z = Math.exp(Math.log(80) * zoom * zoom);
          const cx = lerp(209, 196, zoom);
          const cy = lerp(mobile ? 330 : 320, 80, zoom);
          const w = w0 / z;
          const h = h0 / z;
          attr(svg, 'viewBox', `${(cx - w / 2).toFixed(3)} ${(cy - h / 2).toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}`);
        }
      }
      const exit = smooth((p - 0.88) / 0.12);

      const open = smooth((p - 0.27) / 0.12);
      const r = Math.max(0, lerp(lerp(0, rMax, open), cover, exit));
      const focus = smooth((p - 0.33) / 0.25);
      const shown = r > 1;

      css(fovRef.current, 'opacity', shown ? '1' : '0');
      css(fovRef.current, 'visibility', shown ? 'visible' : 'hidden');
      const ringOpacity = open * (1 - exit);
      css(ringRef.current, 'visibility', ringOpacity > 0 ? 'visible' : 'hidden');

      const discScale = shown ? `scale(${(r / rMax).toFixed(4)})` : 'scale(1)';
      const ringScale = `scale(${((r + 13) / (rMax + 13)).toFixed(4)})`;
      if (cssMode) {
        const leaving = p > 0.86;
        if (leaving) {
          css(discRef.current, 'transform', discScale);
          css(ringRef.current, 'transform', ringScale);
        }
        if (leaving !== exiting) {
          exiting = leaving;
          section.classList.toggle('mic-exit', leaving);
        }
      } else {
        css(captionRef.current, 'opacity', String(smooth((p - 0.02) / 0.06) * (1 - smooth((p - 0.11) / 0.04))));
        css(darkRef.current, 'opacity', String(smooth((p - 0.19) / 0.07) * (1 - exit)));
        css(discRef.current, 'transform', discScale);
        css(clipRef.current, 'clip-path', `circle(${r.toFixed(1)}px at 50% 50%)`);
        css(ringRef.current, 'opacity', String(ringOpacity));
        css(ringRef.current, 'transform', ringScale);

        if (touch) css(specimenRef.current, 'opacity', lerp(0.35, 1, focus).toFixed(3));
        else {
          const f = Math.round(focus * 40) / 40;
          css(softRef.current, 'opacity', String(1 - f));
          css(softRef.current, 'visibility', f >= 1 ? 'hidden' : 'visible');
          css(sharpRef.current, 'opacity', String(f));
          css(sharpRef.current, 'visibility', f <= 0 ? 'hidden' : 'visible');
        }
        css(specimenRef.current, 'transform', `scale(${lerp(0.85, 1.12, smooth((p - 0.3) / 0.5)).toFixed(3)}) rotate(${((p - 0.3) * 10).toFixed(2)}deg)`);

        const contentOpacity = smooth((p - 0.32) / 0.12) * (1 - smooth((p - 0.89) / 0.06));
        css(contentRef.current, 'opacity', String(contentOpacity));
        if (!touch) {
          const b = Math.round(lerp(14, 0, focus));
          css(contentRef.current, 'filter', b > 0 ? `blur(${b}px)` : 'none');
        }
        css(contentRef.current, 'transform', `scale(${lerp(1.25, 1, focus).toFixed(3)})`);

        chipRefs.current.forEach((c, i) => {
          const t = smooth((p - 0.55 - i * 0.007) / 0.07);
          css(c, 'opacity', String(t));
          css(c, 'transform', `translateY(${lerp(8, 0, t).toFixed(1)}px)`);
        });
        css(focusRef.current, 'transform', `scaleX(${focus.toFixed(3)})`);
        css(hudRef.current, 'opacity', String(smooth((p - 0.28) / 0.08) * (1 - exit)));
        css(whiteRef.current, 'opacity', String(smooth((p - 0.9) / 0.1)));
      }

      const oi = Math.min(3, Math.floor(smooth((p - 0.28) / 0.32) * 3.999));
      if (oi !== lastObj) {
        lastObj = oi;
        const o = OBJECTIVES[oi];
        if (objRef.current) objRef.current.textContent = `${o.mag}× · NA ${o.na}`;
        if (scaleRef.current) scaleRef.current.textContent = o.scale;
      }
    };

    return subscribe({ measure, update });
  }, []);

  let chip = 0;
  const chipCls = 'mic-chip inline-block rounded-full border px-3 py-1';
  const chipStyle = (i: number) => ({ opacity: 0, '--i': i }) as CSSProperties;

  return (
    <section id="what-i-do" ref={sectionRef} className="relative" style={{ height: 'calc(var(--vu) * 400)', zIndex: 2 }}>
      <span ref={probeRef} className="mic-probe pointer-events-none invisible absolute h-0 w-0" style={{ opacity: 0.5 }} aria-hidden="true" />
      <div className="sticky top-0 h-[calc(var(--vu)*100)] overflow-hidden">
        <LineMicroscope drawRef={drawRef} svgRef={svgRef} />

        <div ref={captionRef} className="mic-caption pointer-events-none absolute inset-x-0 bottom-[calc(var(--vu)*9)] text-center" style={{ opacity: 0 }}>
          <div className="flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.25em] text-black/45">
            <span className="tabular-nums">04</span>
            <span className="h-px w-8 bg-black/20" />
            <span>Up close</span>
          </div>
        </div>

        <div ref={darkRef} className="mic-dark absolute inset-0 bg-[#0a0a0a]" style={{ opacity: 0 }} />

        <div
          ref={ringRef}
          className="mic-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: 0,
            height: 0,
            opacity: 0,
            visibility: 'hidden',
            willChange: 'transform, opacity',
            background: 'repeating-conic-gradient(from 0deg, #1d1d1d 0deg 1.5deg, #2b2b2b 1.5deg 3deg)',
            boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 0 60px rgba(0,0,0,0.8)',
          }}
        />

        <div ref={fovRef} className="absolute inset-0" style={{ opacity: 0, visibility: 'hidden' }}>
          <div
            ref={discRef}
            className="mic-disc absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
            style={{
              width: 0,
              height: 0,
              willChange: 'transform',
              background: 'radial-gradient(circle at 50% 50%, #fcfbf7 0%, #f2efe7 52%, #dcd6c9 100%)',
            }}
          >
            <div ref={specimenRef} className="mic-spec absolute inset-0" style={{ willChange: touch ? 'transform, opacity' : 'transform' }}>
              <div className="mic-spec-rot absolute inset-0">
                {touch ? (
                  <Specimen />
                ) : (
                  <>
                    <div ref={softRef} className="absolute inset-0" style={{ filter: 'blur(12px)', willChange: 'opacity' }}>
                      <Specimen />
                    </div>
                    <div ref={sharpRef} className="absolute inset-0" style={{ opacity: 0, willChange: 'opacity' }}>
                      <Specimen />
                    </div>
                  </>
                )}
              </div>
            </div>
            <Reticle />
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{ boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.55), inset 0 0 16px 5px rgba(60,90,160,0.16), inset 0 0 90px rgba(0,0,0,0.42)' }}
            />
          </div>

          <div ref={clipRef} className="mic-clip absolute inset-0 flex items-center justify-center px-6" style={{ clipPath: 'circle(0px at 50% 50%)' }}>
            <div ref={contentRef} className="mic-content w-full max-w-[min(560px,calc(100vw-64px))] -translate-y-[4%] text-center" style={{ opacity: 0, willChange: touch ? 'transform, opacity' : 'transform, filter, opacity' }}>
              <h2 className="text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(38px, 6vw, 64px)', lineHeight: 0.95, letterSpacing: '-0.03em' }}>
                What I do
              </h2>

              <p className="mt-6 text-[10px] uppercase tracking-[0.25em] text-black/45">Fields</p>
              <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap justify-center gap-1.5 sm:gap-2">
                {FIELDS.map(f => {
                  const idx = chip++;
                  return (
                    <span key={f} ref={el => { chipRefs.current[idx] = el; }} className={`${chipCls} border-black bg-black text-[12px] text-white sm:text-[13px]`} style={chipStyle(idx)}>
                      {f}
                    </span>
                  );
                })}
              </div>

              <p className="mt-5 text-[10px] uppercase tracking-[0.25em] text-black/45">Tools</p>
              <div className="mx-auto mt-3 flex max-w-[500px] flex-wrap justify-center gap-1.5 sm:gap-2">
                {TOOLS.map(t => {
                  const idx = chip++;
                  return (
                    <span key={t} ref={el => { chipRefs.current[idx] = el; }} className={`${chipCls} border-black/25 bg-white/80 text-[11.5px] text-black/75 sm:text-[12.5px]`} style={chipStyle(idx)}>
                      {t}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div ref={whiteRef} className="mic-white pointer-events-none absolute inset-0 bg-white" style={{ opacity: 0 }} />

        <div ref={hudRef} className="mic-hud pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-5 pb-6 font-mono text-[10px] uppercase tracking-[0.18em] text-white/65 sm:px-8 sm:pb-8" style={{ opacity: 0 }}>
          <div className="flex flex-col gap-2">
            <span>Obj <span ref={objRef} className="text-white">4× · NA 0.10</span></span>
            <span className="flex items-center gap-2">
              Fine focus
              <span className="relative block h-[3px] w-16 overflow-hidden rounded-full bg-white/20">
                <span ref={focusRef} className="mic-focus absolute inset-0 block origin-left bg-white" style={{ transform: 'scaleX(0)' }} />
              </span>
            </span>
          </div>
          <span className="hidden sm:block">Brightfield</span>
          <div className="flex flex-col items-end gap-2">
            <span className="block h-[2px] w-12 bg-white" />
            <span ref={scaleRef}>500 µm</span>
          </div>
        </div>
      </div>
    </section>
  );
}
