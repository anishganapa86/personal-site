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

function Specimen() {
  return (
    <img
      src="/specimen.webp"
      srcSet="/specimen-900.webp 900w, /specimen.webp 1600w"
      sizes="(max-width: 767px) 120vw, 125vmin"
      alt=""
      decoding="async"
      draggable={false}
      className="absolute max-w-none select-none"
      style={{ inset: '-18%', width: '136%', height: '136%' }}
    />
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

function knurl(cx: number, cy: number, r0: number, r1: number, n: number) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    d += `M${(cx + c * r0).toFixed(2)} ${(cy + s * r0).toFixed(2)}L${(cx + c * r1).toFixed(2)} ${(cy + s * r1).toFixed(2)}`;
  }
  return d;
}

function ribs(x0: number, x1: number, y0: number, y1: number, n: number) {
  let d = '';
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(t * Math.PI));
    d += `M${x.toFixed(2)} ${y0}L${x.toFixed(2)} ${y1}`;
  }
  return d;
}

function Objective({ angle, len, band, s }: { angle: number; len: number; band: string; s: Record<string, unknown> }) {
  const t = `rotate(${angle} 196 304)`;
  return (
    <>
      <path {...s} transform={t} fill="url(#mic-metal)" d={`M185 304 L207 304 L206 ${304 + len * 0.62} L186 ${304 + len * 0.62} Z`} />
      <path {...s} transform={t} fill={band} d={`M185.6 ${304 + len * 0.34} L206.4 ${304 + len * 0.34} L206.3 ${304 + len * 0.42} L185.7 ${304 + len * 0.42} Z`} />
      <path {...s} transform={t} fill="url(#mic-metal)" d={`M189 ${304 + len * 0.62} L203 ${304 + len * 0.62} L201 ${304 + len} Q196 ${304 + len + 3} 191 ${304 + len} Z`} />
    </>
  );
}

function LineMicroscope({ drawRef, svgRef }: { drawRef: RefObject<SVGGElement>; svgRef: RefObject<SVGSVGElement> }) {
  const s = { stroke: '#141414', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1 };
  const line = { ...s, fill: 'none' };
  const fine = { ...line, strokeWidth: 0.9 };
  return (
    <svg ref={svgRef} viewBox="-200 -100 820 820" preserveAspectRatio="xMidYMid meet" className="mic-svg absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="mic-metal" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#5c5954" />
          <stop offset="0.16" stopColor="#bdb9b2" />
          <stop offset="0.34" stopColor="#f5f3ef" />
          <stop offset="0.52" stopColor="#c9c5be" />
          <stop offset="0.8" stopColor="#8a8680" />
          <stop offset="1" stopColor="#4e4b47" />
        </linearGradient>
        <linearGradient id="mic-body" x1="0" x2="1" y1="0" y2="0.25">
          <stop offset="0" stopColor="#f1efea" />
          <stop offset="0.45" stopColor="#e2dfd8" />
          <stop offset="1" stopColor="#b9b5ad" />
        </linearGradient>
        <linearGradient id="mic-arm" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#c4c0b8" />
          <stop offset="0.3" stopColor="#ece9e3" />
          <stop offset="0.75" stopColor="#d4d0c8" />
          <stop offset="1" stopColor="#a9a59d" />
        </linearGradient>
        <linearGradient id="mic-dark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#4a4844" />
          <stop offset="0.18" stopColor="#2c2b29" />
          <stop offset="1" stopColor="#151514" />
        </linearGradient>
        <linearGradient id="mic-darkside" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#1a1918" />
          <stop offset="0.3" stopColor="#4a4844" />
          <stop offset="0.55" stopColor="#2a2927" />
          <stop offset="1" stopColor="#121211" />
        </linearGradient>
        <radialGradient id="mic-knob" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor="#5a5853" />
          <stop offset="0.6" stopColor="#242322" />
          <stop offset="1" stopColor="#0e0e0d" />
        </radialGradient>
        <radialGradient id="mic-knob-light" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor="#f6f4f0" />
          <stop offset="0.7" stopColor="#b6b2ab" />
          <stop offset="1" stopColor="#77736d" />
        </radialGradient>
        <radialGradient id="mic-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.34" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mic-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf3" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#fffbe6" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fffbe6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mic-beam" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor="#fffdf0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fffdf0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mic-glass" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#dfe3e2" stopOpacity="0.9" />
          <stop offset="0.3" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#c8cdcc" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id="mic-lens" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#4b4f55" />
          <stop offset="0.5" stopColor="#16181b" />
          <stop offset="1" stopColor="#050506" />
        </radialGradient>
      </defs>
      <g ref={drawRef}>
        <ellipse cx={214} cy={541} rx={176} ry={9} fill="url(#mic-shadow)" stroke="none" />
        <path {...s} fill="url(#mic-dark)" d="M80 536 C72 536 70 532 72 526 L80 508 C82 503 86 501 92 501 L336 501 C342 501 346 503 348 508 L356 526 C358 532 356 536 348 536 Z" />
        <path {...fine} stroke="#ffffff" strokeOpacity={0.22} d="M86 505 L342 505" />
        <path {...fine} stroke="#000" strokeOpacity={0.5} d="M76 522 L352 522" />
        <path {...s} fill="url(#mic-darkside)" d="M90 536 L96 541 L112 541 L116 536 Z M312 536 L316 541 L332 541 L338 536 Z" />
        <circle {...s} cx={110} cy={519} r={8} fill="url(#mic-knob-light)" />
        <path {...fine} stroke="#141414" d={knurl(110, 519, 6.2, 8, 22)} />
        <path {...s} fill="url(#mic-metal)" d="M174 501 L178 490 L214 490 L218 501 Z" />
        <ellipse {...s} cx={196} cy={490} rx={18} ry={3.6} fill="#fffaea" />
        <ellipse cx={196} cy={488} rx={34} ry={14} fill="url(#mic-glow)" stroke="none" />
        <path fill="url(#mic-beam)" stroke="none" pathLength={1} d="M182 488 L210 488 L206 420 L186 420 Z" />
        <path {...s} fill="url(#mic-arm)" d="M262 501 C276 452 282 404 280 356 C278 306 266 272 246 252 L232 236 C226 230 228 216 240 212 C268 204 304 222 322 262 C340 302 346 372 338 432 C335 456 330 480 324 501 Z" />
        <path {...fine} stroke="#ffffff" strokeOpacity={0.75} d="M312 258 C328 292 336 350 332 410 C330 440 326 468 320 494" />
        <path {...fine} stroke="#000" strokeOpacity={0.28} d="M272 494 C284 446 288 402 286 356 C284 316 274 284 258 262" />
        <path {...s} fill="url(#mic-dark)" d="M244 404 L276 404 L276 426 L244 426 Z" />
        <path {...s} fill="url(#mic-dark)" d="M212 412 L246 412 L246 422 L212 422 Z" />
        <path {...s} fill="url(#mic-metal)" d="M178 392 L214 392 L214 412 L211 420 L181 420 L178 412 Z" />
        <path {...fine} d="M178 404 L214 404" />
        <ellipse {...s} cx={196} cy={420} rx={15} ry={3} fill="#2a2928" />
        <path {...line} strokeWidth={2.2} stroke="#1c1b1a" d="M180 412 L158 418" />
        <circle {...s} cx={156} cy={418.5} r={3.4} fill="url(#mic-knob-light)" />
        <circle {...s} cx={262} cy={432} r={8} fill="url(#mic-knob)" />
        <path {...s} fill="url(#mic-dark)" d="M98 380 L304 380 L304 392 C304 395 302 396 299 396 L103 396 C100 396 98 395 98 392 Z" />
        <path {...s} fill="#5b5955" d="M104 374 L298 374 L304 380 L98 380 Z" />
        <path {...fine} stroke="#ffffff" strokeOpacity={0.3} d="M102 383 L300 383" />
        <path {...s} fill="url(#mic-glass)" d="M132 369 L262 369 L262 374 L132 374 Z" />
        <path {...s} fill="#f7f8f7" d="M178 367.4 L216 367.4 L216 369 L178 369 Z" />
        <path {...s} fill="url(#mic-darkside)" d="M110 366 L136 366 L136 374 L110 374 Z" />
        <path {...line} strokeWidth={1.8} d="M136 368 L146 368" />
        <path {...line} strokeWidth={1.4} stroke="#2a2928" d="M276 374 L276 366 C276 364 274 363 272 363 L248 366" />
        <path {...s} fill="url(#mic-metal)" d="M268 396 L276 396 L276 410 L268 410 Z" />
        <circle {...s} cx={302} cy={352} r={31} fill="url(#mic-knob)" />
        <path {...fine} stroke="#8d8a85" d={knurl(302, 352, 26.5, 30.5, 64)} />
        <circle {...s} cx={302} cy={352} r={16} fill="url(#mic-knob-light)" />
        <path {...fine} stroke="#3a3936" d={knurl(302, 352, 13, 16, 40)} />
        <circle {...s} cx={302} cy={352} r={5.5} fill="url(#mic-metal)" />
        <path {...s} fill="url(#mic-body)" d="M152 220 C152 214 156 210 162 210 L246 210 C258 210 266 218 266 230 L266 274 C266 282 260 288 252 288 L160 288 C155 288 152 285 152 280 Z" />
        <path {...fine} stroke="#ffffff" strokeOpacity={0.85} d="M158 216 L244 216" />
        <path {...fine} stroke="#000" strokeOpacity={0.22} d="M164 228 L236 228 C240 228 242 230 242 234 L242 266 C242 270 240 272 236 272 L164 272 C160 272 158 270 158 266 L158 234 C158 230 160 228 164 228 Z" />
        <circle {...s} cx={256} cy={246} r={5} fill="url(#mic-knob-light)" />
        <path {...s} fill="url(#mic-metal)" d="M156 288 L236 288 L231 300 C222 306 170 306 161 300 Z" />
        <path {...fine} stroke="#3d3b38" d={ribs(158, 234, 290, 298, 26)} />
        <Objective angle={22} len={44} band="#8a8781" s={s} />
        <Objective angle={-22} len={50} band="#5f5c57" s={s} />
        <Objective angle={0} len={58} band="#2f2e2c" s={s} />
        <path {...s} fill="url(#mic-metal)" d="M181 150 L211 150 L211 210 L181 210 Z" />
        <path {...s} fill="url(#mic-darkside)" d="M176 196 L216 196 L216 210 L176 210 Z" />
        <path {...fine} stroke="#8d8a85" d={ribs(177, 215, 198, 208, 18)} />
        <path {...s} fill="url(#mic-metal)" d="M186 104 L206 104 L206 150 L186 150 Z" />
        <path {...s} fill="url(#mic-metal)" d="M183 112 L209 112 L209 120 L183 120 Z" />
        <path {...s} fill="url(#mic-darkside)" d="M178 84 L214 84 L213 108 C213 110 211 112 209 112 L183 112 C181 112 179 110 179 108 Z" />
        <path {...fine} stroke="#6b6965" d={ribs(179, 213, 88, 106, 16)} />
        <ellipse {...s} cx={196} cy={82} rx={18} ry={4.6} fill="#1c1c1b" />
        <ellipse cx={196} cy={80} rx={13} ry={3.2} fill="url(#mic-lens)" stroke="#000" strokeWidth={1} pathLength={1} />
        <ellipse cx={192} cy={79.2} rx={4} ry={1.1} fill="#ffffff" fillOpacity={0.7} stroke="none" />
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
      const exit = smooth((p - 0.82) / 0.1);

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
        const leaving = p > 0.8;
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

        const contentOpacity = smooth((p - 0.32) / 0.12) * (1 - smooth((p - 0.82) / 0.05));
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
        css(whiteRef.current, 'opacity', String(smooth((p - 0.86) / 0.06)));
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
