import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Reveal from './Reveal';
import { ArrowUpRightIcon } from './icons';

type Project = {
  id: string;
  num: string;
  tag: string;
  title: string;
  subtitle: string;
  desc: string;
  meta: string;
  tags: string[];
  aspect: string;
  img?: string;
  imgAlt?: string;
  fit?: 'cover' | 'contain';
  visual?: () => ReactNode;
  link?: string;
};

function ReadPileup() {
  const rows = 14;
  const bars: { x: number; y: number; w: number; multi: boolean }[] = [];
  for (let r = 0; r < rows; r++) {
    let x = (r * 37) % 23;
    while (x < 300) {
      const w = 34 + ((r * 13 + x * 7) % 46);
      const multi = x > 110 && x < 210 && (r + Math.floor(x / 20)) % 3 !== 0;
      bars.push({ x, y: 18 + r * 19, w, multi });
      x += w + 6 + ((r * 5 + x) % 14);
    }
  }
  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" aria-hidden="true">
      <rect x={110} y={8} width={100} height={284} fill="black" fillOpacity={0.05} />
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={Math.min(b.w, 300 - b.x)} height={8} rx={4} fill="black" fillOpacity={b.multi ? 0.85 : 0.2} />
      ))}
      <text x={160} y={296} textAnchor="middle" fontSize={9} letterSpacing={2} fill="black" fillOpacity={0.45}>REPEAT REGION</text>
    </svg>
  );
}

function Colony() {
  const cells: { x: number; y: number; r: number; o: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996;
    const d = 9 * Math.sqrt(i) * 3.1;
    cells.push({ x: 150 + Math.cos(a) * d, y: 150 + Math.sin(a) * d, r: 11 + ((i * 7) % 6), o: 0.2 + ((i * 13) % 10) / 14 });
  }
  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" aria-hidden="true">
      {cells.map((c, i) => (
        <ellipse key={i} cx={c.x} cy={c.y} rx={c.r} ry={c.r * 0.78} transform={`rotate(${(i * 37) % 180} ${c.x} ${c.y})`} fill="black" fillOpacity={c.o * 0.5} stroke="black" strokeOpacity={0.55} strokeWidth={1} />
      ))}
    </svg>
  );
}

const PROJECTS: Project[] = [
  {
    id: 'fibroid',
    num: '01',
    tag: 'Computational Biology',
    title: 'Fibroid Knowledge Graph',
    subtitle: 'Evidence-attributed signaling network for uterine fibrosis',
    desc: 'An interaction network of the signaling loop between macrophages, fibroblasts, and smooth muscle cells that drives uterine fibroid formation. Every edge is directed and signed, and tied to a citation and the sentence that supports it. Built to feed a mechanistic model of fibrosis.',
    meta: 'USC · Ongoing',
    tags: ['Knowledge graphs', 'PubMed', 'LLM extraction'],
    aspect: '4/5',
    img: '/fibroid-graph.png',
    imgAlt: 'Signaling network graph of macrophages, fibroblasts, and smooth muscle cells',
    fit: 'contain',
  },
  {
    id: 'peakspectra',
    num: '02',
    tag: 'Genomics',
    title: 'PeakSPECTRA',
    subtitle: 'Benchmarking peak callers on chromatin data',
    desc: 'A pipeline for benchmarking normalization methods and differential peak callers, including MACS3, SEACR, and WonderPeaks, on CUT&RUN data in Candida albicans. Accepted as a first-author paper at IEEE BIBM 2026.',
    meta: 'UC Merced · BIBM 2026',
    tags: ['CUT&RUN', 'Python', 'Benchmarking'],
    aspect: '1/1',
    img: '/fragment-size.png',
    imgAlt: 'Fragment size distributions: GFP vs IGG',
    fit: 'contain',
  },
  {
    id: 'cocci',
    num: '03',
    tag: 'Genomics',
    title: 'Coccidioides Multi-mapping',
    subtitle: 'Resolving multi-mapped reads in fungal RNA-seq',
    desc: 'Diagnosing multi-mapped reads in Coccidioides posadasii RNA-seq across arthroconidia, mycelia, and spherules, to improve differential expression for repeat-rich genes. Read-length profiling, STAR mapping, and per-sample multi-mapping rates.',
    meta: 'UC Merced · Ongoing',
    tags: ['RNA-seq', 'STAR', 'Fungal genomics'],
    aspect: '1/1',
    visual: ReadPileup,
  },
  {
    id: 'microresist',
    num: '04',
    tag: 'Machine Learning',
    title: 'MicroResist',
    subtitle: 'ML for antimicrobial-resistance prediction',
    desc: 'A Random Forest classifier flagging genomic sites enriched for AMR genes, covering beta-lactamase, fluoroquinolone, and mobile colistin (mcr) resistance. Validated against BioProject PRJNA833122. Built to run without external compute for resource-limited clinical settings.',
    meta: 'Independent · 2025',
    tags: ['Random Forest', 'AMR', 'Python'],
    aspect: '4/5',
    img: '/microresist-map.png',
    imgAlt: 'AMR resistance heatmap across the Las Vegas region',
  },
  {
    id: 'hug',
    num: '05',
    tag: 'Nonprofit',
    title: 'HUG Foundation',
    subtitle: 'Youth-led nonprofit serving underserved communities',
    desc: "Co-founded HUG Foundation, a youth-led nonprofit that collects and distributes essential goods to underserved communities. Designed and built the organization's website.",
    meta: 'hug-foundation.com',
    tags: ['Community', 'Web'],
    aspect: '4/3',
    img: '/hug-foundation.png',
    imgAlt: 'HUG Foundation volunteers with donation bags',
    link: 'https://hug-foundation.com',
  },
  {
    id: 'autolyse',
    num: '06',
    tag: 'Independent Research',
    title: 'AutoLyse',
    subtitle: 'Independent research on drug-resistant biofilms',
    desc: 'An independent research project on drug-resistant bacterial biofilms. More details once the work is further along.',
    meta: 'Independent · In progress',
    tags: ['Microbiology', 'Drug design'],
    aspect: '1/1',
    visual: Colony,
  },
];

const COL_LEFT = [PROJECTS[0], PROJECTS[2], PROJECTS[4]];
const COL_RIGHT = [PROJECTS[1], PROJECTS[3], PROJECTS[5]];

function Media({ p, large = false }: { p: Project; large?: boolean }) {
  const contain = p.fit === 'contain' || !!p.visual;
  return (
    <div className={`relative h-full w-full overflow-hidden ${contain ? 'bg-[#f0efec]' : 'bg-[#e8e6e1]'}`}>
      {p.visual ? (
        <div className={large ? 'h-full w-full p-6' : 'h-full w-full p-4 transition-transform duration-700 group-hover:scale-[1.04]'}>{p.visual()}</div>
      ) : (
        <img
          src={p.img}
          alt={p.imgAlt}
          loading="lazy"
          className={`h-full w-full ${large ? '' : 'transition-transform duration-700 group-hover:scale-[1.05]'} ${contain ? 'p-3' : ''}`}
          style={{ objectFit: contain ? 'contain' : 'cover' }}
        />
      )}
    </div>
  );
}

function Tile({ p, onOpen }: { p: Project; onOpen: (p: Project) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(p)}
      className="group relative flex w-full max-w-[360px] flex-col overflow-hidden rounded-2xl border border-black/80 bg-[#0d0d0d] text-left shadow-[0_2px_14px_rgba(0,0,0,0.08)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,0,0,0.22)]"
    >
      <div className="w-full" style={{ aspectRatio: p.aspect }}>
        <Media p={p} />
      </div>
      <div className="flex items-start justify-between gap-3 px-3.5 py-3 sm:px-4 sm:py-3.5">
        <div className="min-w-0">
          <span className="hidden text-[10px] uppercase tracking-[0.18em] text-white/40 sm:block">{p.tag}</span>
          <h3 className="mt-0.5 text-white" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(14px, 1.7vw, 19px)', letterSpacing: '-0.01em', lineHeight: 1.15 }}>
            {p.title}
          </h3>
        </div>
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/50 transition-all duration-300 group-hover:rotate-45 group-hover:border-white/40 group-hover:text-white">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M2 8h12M8 2v12" /></svg>
        </span>
      </div>
      <span className="absolute right-3 top-3 text-[10px] tabular-nums text-black/30">{p.num}</span>
    </button>
  );
}

function Detail({ p, onClose }: { p: Project | null; onClose: () => void }) {
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [p, onClose]);

  if (!p) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9000] flex items-end justify-center p-0 sm:items-center sm:p-8"
      style={{ background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(10px)', animation: 'fadeUp 0.25s ease both' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
    >
      <div className="relative grid max-h-[92svh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-t-3xl bg-white sm:rounded-3xl md:grid-cols-[1fr_1.1fr]">
        <div className="aspect-[4/3] w-full md:aspect-auto md:min-h-[440px]">
          <Media p={p} large />
        </div>
        <div className="flex flex-col p-6 sm:p-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-black/45">
            <span className="tabular-nums">{p.num}</span>
            <span className="h-px w-8 bg-black/20" />
            <span>{p.tag}</span>
          </div>
          <h3 className="mt-4 text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(28px, 3.6vw, 38px)', lineHeight: 1.02, letterSpacing: '-0.02em' }}>
            {p.title}
          </h3>
          <p className="mt-2 text-[14px] text-black/50">{p.subtitle}</p>
          <p className="mt-5 text-[15px] leading-relaxed text-black/75">{p.desc}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {p.tags.map(t => (
              <span key={t} className="rounded-full border border-black/12 px-3 py-1 text-[12px] text-black/65">{t}</span>
            ))}
          </div>
          <div className="mt-auto flex items-center justify-between pt-8">
            <span className="text-[11px] uppercase tracking-[0.14em] text-black/40">{p.meta}</span>
            {p.link && (
              <a href={p.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-[13px] text-white transition-opacity hover:opacity-80">
                Visit <ArrowUpRightIcon size={12} />
              </a>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/90 text-black/60 shadow-sm backdrop-blur-sm transition-colors hover:text-black"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

export default function ProjectTiles() {
  const sectionRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewH = window.innerHeight;
      const total = el.offsetHeight - viewH;
      const p = Math.max(0, Math.min(1, -rect.top / total));
      const travel = viewH * 0.5;
      if (leftRef.current) leftRef.current.style.transform = `translateY(${lerp(travel * 0.3, -travel * 0.7, p)}px)`;
      if (rightRef.current) rightRef.current.style.transform = `translateY(${lerp(-travel * 0.1, travel * 0.45, p)}px)`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section id="projects" ref={sectionRef} className="relative border-t border-black/10 bg-white" style={{ minHeight: '300vh', zIndex: 2 }}>
      <div className="pointer-events-none sticky top-0 z-10 flex h-screen items-center justify-center">
        <div className="px-6 text-center">
          <Reveal y={12} blur={6} scale={1} duration={0.7}>
            <div className="mb-5 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.25em] text-black/38">
              <div className="h-px w-7 bg-black/15" />
              <span>Selected work</span>
              <div className="h-px w-7 bg-black/15" />
            </div>
          </Reveal>
          <Reveal delay={0.1} y={50} blur={18} scale={0.95} duration={1.1}>
            <h2 className="text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(38px, 8vw, 72px)', lineHeight: 1.0, letterSpacing: '-0.03em' }}>
              Featured projects
            </h2>
          </Reveal>
          <Reveal delay={0.2} y={24} blur={8} duration={0.85}>
            <p className="mx-auto mt-4 text-black/48" style={{ fontSize: 'clamp(14px, 1.8vw, 17px)', lineHeight: 1.65, maxWidth: '34ch' }}>
              Tap any tile for the details.
            </p>
          </Reveal>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ top: '75vh' }}>
        <div className="grid w-full max-w-5xl grid-cols-2 gap-4 px-4 sm:gap-6 sm:px-8 md:gap-12 md:px-10">
          <div className="flex justify-end">
            <div ref={leftRef} className="pointer-events-auto flex w-full max-w-[360px] flex-col gap-4 sm:gap-6" style={{ willChange: 'transform' }}>
              {COL_LEFT.map(p => <Tile key={p.id} p={p} onOpen={setOpen} />)}
            </div>
          </div>
          <div className="flex justify-start">
            <div ref={rightRef} className="pointer-events-auto flex w-full max-w-[360px] flex-col gap-4 pt-[18vh] sm:gap-6" style={{ willChange: 'transform' }}>
              {COL_RIGHT.map(p => <Tile key={p.id} p={p} onOpen={setOpen} />)}
            </div>
          </div>
        </div>
      </div>

      <Detail p={open} onClose={close} />
    </section>
  );
}
