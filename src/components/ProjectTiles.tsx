import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Reveal from './Reveal';
import { FibroidNetwork, PharmakonCurve } from './projectVisuals';
import { ArrowUpRightIcon } from './icons';
import { subscribe, viewport, docTop, sectionProgress, css, lockScroll } from '../lib/scroll';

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
  bg?: string;
  visual?: () => ReactNode;
  link?: string;
  pos?: string;
};

const RESEARCH: Project[] = [
  {
    id: 'fibroid',
    num: '01',
    tag: 'USC',
    title: 'Fibroid Knowledge Graph',
    subtitle: 'Evidence-attributed signaling network for uterine fibrosis',
    desc: 'An interaction network of the signaling loop between macrophages, fibroblasts, and smooth muscle cells that drives uterine fibroid formation. Every edge is directed and signed, and tied to a citation and the sentence that supports it. Built to feed a mechanistic model of fibrosis.',
    meta: 'USC · Ongoing',
    tags: ['Knowledge graphs', 'PubMed', 'LLM extraction'],
    aspect: '4/5',
    visual: FibroidNetwork,
  },
  {
    id: 'peakspectra',
    num: '02',
    tag: 'UC Merced',
    title: 'PeakSPECTRA',
    subtitle: 'Benchmarking peak callers on chromatin data',
    desc: 'A pipeline for benchmarking normalization methods and differential peak callers, including MACS3, SEACR, and WonderPeaks, on CUT&RUN data in Candida albicans. Accepted as a first-author paper at IEEE BIBM 2026.',
    meta: 'UC Merced · BIBM 2026',
    tags: ['CUT&RUN', 'Python', 'Benchmarking'],
    aspect: '4/3',
    img: '/peakspectra-pipeline.webp',
    imgAlt: 'PeakSPECTRA pipeline: greenlist from IgG controls, Flo8 CUT&RUN processing, differential calling, and caller comparison',
    fit: 'contain',
    bg: '#ffffff',
  },
  {
    id: 'cocci',
    num: '03',
    tag: 'UC Merced',
    title: 'Coccidioides Multi-mapping',
    subtitle: 'Resolving multi-mapped reads in fungal RNA-seq',
    desc: 'Diagnosing multi-mapped reads in Coccidioides posadasii RNA-seq across arthroconidia, mycelia, and spherules, to improve differential expression for repeat-rich genes. Read-length profiling, STAR mapping, and per-sample multi-mapping rates.',
    meta: 'UC Merced · Ongoing',
    tags: ['RNA-seq', 'STAR', 'Fungal genomics'],
    aspect: '3/2',
    img: '/cocci-read-lengths.webp',
    imgAlt: 'Read length distribution for an arthroconidia RNA-seq replicate',
    fit: 'contain',
    bg: '#ffffff',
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
    img: '/microresist-map.webp',
    imgAlt: 'AMR resistance heatmap across the Las Vegas region',
  },
  {
    id: 'autolyse',
    num: '05',
    tag: 'Independent Research',
    title: 'AutoLyse',
    subtitle: 'Independent research on drug-resistant biofilms',
    desc: 'An independent research project on drug-resistant bacterial biofilms. More details once the work is further along.',
    meta: 'Independent · In progress',
    tags: ['Microbiology', 'Drug design'],
    aspect: '4/3',
    img: '/autolyse-pocket.webp',
    imgAlt: 'Protein structure with a highlighted binding pocket and labeled active-site residues',
    fit: 'contain',
    bg: '#ffffff',
  },
];

const BUILDS: Project[] = [
  {
    id: 'pharmakon',
    num: '01',
    tag: 'App',
    title: 'Pharmakon',
    subtitle: 'Tracking how everyday chemicals add up in the body',
    desc: 'An app that models how the active ingredients in medications, supplements, skincare, food, and drink build up in the body over time. It catches the same ingredient hiding in two products and flags accumulation before it crosses a threshold. I built it with a partner and wrote the pharmacokinetic engine, duplicate detection, ingredient registry, and API, using openFDA data. Submitted to the 2026 Congressional App Challenge.',
    meta: 'Congressional App Challenge · 2026',
    tags: ['Pharmacokinetics', 'FastAPI', 'React', 'openFDA'],
    aspect: '5/4',
    visual: PharmakonCurve,
  },
  {
    id: 'scribe',
    num: '02',
    tag: 'Hardware + ML',
    title: 'Scribe',
    subtitle: 'A 3D printer that writes in my handwriting',
    desc: 'Turning a 3D printer into a pen plotter that writes typed text and diagrams in my own handwriting. A model trained on samples of my writing generates the strokes, and those become toolpaths the printer draws with a real pen or pencil. The first prototype mounts a pencil to the print head of a Bambu Lab printer, and the handwriting model is still in training.',
    meta: 'Independent · In progress',
    tags: ['Handwriting synthesis', '3D printing', 'G-code'],
    aspect: '4/5',
    img: '/scribe-prototype.webp',
    imgAlt: 'Scribe prototype: a pencil mounted to a Bambu Lab print head above lined paper',
    pos: '45% 28%',
  },
  {
    id: 'hug',
    num: '03',
    tag: 'Nonprofit',
    title: 'HUG Foundation',
    subtitle: 'Youth-led nonprofit serving underserved communities',
    desc: "Co-founded HUG Foundation, a youth-led nonprofit that collects and distributes essential goods to underserved communities. Designed and built the organization's website.",
    meta: 'hug-foundation.com',
    tags: ['Community', 'Web'],
    aspect: '4/3',
    img: '/hug-foundation.webp',
    imgAlt: 'HUG Foundation volunteers with donation bags',
    link: 'https://hug-foundation.com',
  },
];

const split = (list: Project[]) => [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)];

function Media({ p, large = false }: { p: Project; large?: boolean }) {
  const contain = p.fit === 'contain' || !!p.visual;
  return (
    <div className={`relative h-full w-full overflow-hidden ${contain ? 'bg-[#f0efec]' : 'bg-[#e8e6e1]'}`} style={p.bg ? { background: p.bg } : undefined}>
      {p.visual ? (
        <div className={large ? 'h-full w-full p-6' : 'h-full w-full p-4 transition-transform duration-700 group-hover:scale-[1.04]'}>{p.visual()}</div>
      ) : (
        <img
          src={p.img}
          alt={p.imgAlt}
          loading="lazy"
          decoding="async"
          className={`h-full w-full ${large ? '' : 'transition-transform duration-700 group-hover:scale-[1.05]'} ${contain ? 'p-3' : ''}`}
          style={{ objectFit: contain ? 'contain' : 'cover', objectPosition: p.pos }}
        />
      )}
    </div>
  );
}

function Tile({ p, onOpen, aspect, className = 'max-w-[360px]' }: { p: Project; onOpen: (p: Project) => void; aspect?: string; className?: string }) {
  return (
    <div className={`hover-lock group relative w-full ${className} transition-transform duration-500 will-change-transform hover:-translate-y-1`}>
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 shadow-[0_24px_60px_rgba(0,0,0,0.22)] transition-opacity duration-500 group-hover:opacity-100" />
    <button
      type="button"
      onClick={() => onOpen(p)}
      className="relative flex w-full flex-col overflow-hidden rounded-2xl border border-black/80 bg-[#0d0d0d] text-left shadow-[0_2px_14px_rgba(0,0,0,0.08)]"
    >
      <div className="w-full overflow-hidden" style={{ aspectRatio: aspect ?? p.aspect }}>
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
    </div>
  );
}

function Detail({ p, onClose }: { p: Project | null; onClose: () => void }) {
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    lockScroll(true);
    return () => { document.removeEventListener('keydown', onKey); lockScroll(false); };
  }, [p, onClose]);

  if (!p) return null;

  return createPortal(
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[9000] flex items-end justify-center bg-black/78 p-0 backdrop-blur-[10px] pointer-coarse:bg-black/88 pointer-coarse:backdrop-blur-none sm:items-center sm:p-8"
      style={{ animation: 'fadeUp 0.25s ease both' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
    >
      <div className="relative grid max-h-[92svh] w-full max-w-4xl grid-cols-1 overflow-y-auto overscroll-contain rounded-t-3xl bg-white sm:rounded-3xl md:grid-cols-[1fr_1.1fr]">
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
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/90 text-black/60 shadow-sm backdrop-blur-sm pointer-coarse:bg-white pointer-coarse:backdrop-blur-none transition-colors hover:text-black"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>,
    document.body,
  );
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

const touch = window.matchMedia('(pointer: coarse)').matches;

type SectionProps = {
  id: string;
  title: string;
  blurb: string;
  projects: Project[];
  bordered?: boolean;
  lead?: boolean;
};

function TileSection({ id, title, blurb, projects, bordered = true, lead = false }: SectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const [left, right] = split(projects);
  const rows = left.length;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let top = 0;
    let height = 0;
    return subscribe({
      measure: () => {
        // fit the section to its tiles (plus parallax travel) instead of a fixed
        // per-row guess, which left half a screen of blank space on phones
        const content = Math.max(leftRef.current?.offsetHeight ?? 0, rightRef.current?.offsetHeight ?? 0);
        if (content > 0) {
          const need = `${Math.round(Math.max(viewport.h, viewport.h * (touch ? 1.0 : 1.15) + content))}px`;
          if (el.style.minHeight !== need) el.style.minHeight = need;
        }
        top = docTop(el);
        height = el.offsetHeight;
      },
      update: (y) => {
        const p = touch ? 0 : sectionProgress(top, height, y);
        const travel = viewport.h * 0.5;
        css(leftRef.current, 'transform', `translate3d(0, ${lerp(travel * 0.3, -travel * 0.7, p).toFixed(1)}px, 0)`);
        css(rightRef.current, 'transform', `translate3d(0, ${lerp(-travel * 0.1, travel * 0.45, p).toFixed(1)}px, 0)`);
      },
    });
  }, []);

  return (
    <section id={id} ref={sectionRef} className={`relative bg-white ${bordered ? 'border-t border-black/10' : ''}`} style={{ minHeight: `calc(var(--vu) * ${100 + rows * 67})`, zIndex: 2, marginTop: lead ? 'calc(var(--vu) * -24)' : undefined }}>
      <div className={`pointer-events-none sticky top-0 z-10 flex h-[calc(var(--vu)*100)] justify-center ${lead ? 'items-start pt-[calc(var(--vu)*20)]' : 'items-center'}`}>
        <div className="px-6 text-center">
          <Reveal delay={0.1} y={50} blur={18} scale={0.95} duration={1.1}>
            <h2 className="text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(38px, 8vw, 72px)', lineHeight: 1.0, letterSpacing: '-0.03em' }}>
              {title}
            </h2>
          </Reveal>
          <Reveal delay={0.2} y={24} blur={8} duration={0.85}>
            <p className="mx-auto mt-4 text-black/48" style={{ fontSize: 'clamp(14px, 1.8vw, 17px)', lineHeight: 1.65, maxWidth: '34ch' }}>
              {blurb}
            </p>
          </Reveal>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 z-20 flex justify-center" style={{ top: 'calc(var(--vu) * 75)' }}>
        <div className="grid w-full max-w-5xl grid-cols-2 gap-4 px-4 sm:gap-6 sm:px-8 md:gap-12 md:px-10">
          <div className="flex justify-end">
            <div ref={leftRef} className="pointer-events-auto flex w-full max-w-[360px] flex-col gap-4 sm:gap-6" style={{ willChange: 'transform' }}>
              {left.map(p => <Tile key={p.id} p={p} onOpen={setOpen} />)}
            </div>
          </div>
          <div className="flex justify-start">
            <div ref={rightRef} className="pointer-events-auto flex w-full max-w-[360px] flex-col gap-4 pt-[calc(var(--vu)*18)] sm:gap-6" style={{ willChange: 'transform' }}>
              {right.map(p => <Tile key={p.id} p={p} onOpen={setOpen} />)}
            </div>
          </div>
        </div>
      </div>

      <Detail p={open} onClose={close} />
    </section>
  );
}

function BuildsBar() {
  const [open, setOpen] = useState<Project | null>(null);
  const close = useCallback(() => setOpen(null), []);

  return (
    <section id="builds" className="relative border-t border-black/10 bg-white py-24 sm:py-32" style={{ zIndex: 2 }}>
      <div className="px-6 text-center">
        <Reveal delay={0.1} y={50} blur={18} scale={0.95} duration={1.1}>
          <h2 className="text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(38px, 8vw, 72px)', lineHeight: 1.0, letterSpacing: '-0.03em' }}>
            Builds
          </h2>
        </Reveal>
        <Reveal delay={0.2} y={24} blur={8} duration={0.85}>
          <p className="mx-auto mt-4 text-black/48" style={{ fontSize: 'clamp(14px, 1.8vw, 17px)', lineHeight: 1.65, maxWidth: '34ch' }}>
            Apps, hardware, and the web.
          </p>
        </Reveal>
      </div>

      <Reveal delay={0.25} y={40} blur={10} duration={1}>
        <div
          className="mx-auto mt-12 flex max-w-5xl snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 [scrollbar-width:none] sm:mt-16 sm:gap-6 sm:px-8 md:grid md:grid-cols-3 md:overflow-visible md:px-10 [&::-webkit-scrollbar]:hidden"
        >
          {BUILDS.map(p => (
            <div key={p.id} className="w-[76vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none">
              <Tile p={p} onOpen={setOpen} aspect="4/3" className="max-w-none" />
            </div>
          ))}
        </div>
      </Reveal>

      <Detail p={open} onClose={close} />
    </section>
  );
}

export default function ProjectTiles() {
  return (
    <div id="projects">
      <TileSection id="research" title="Research" blurb="Tap any tile for the details." projects={RESEARCH} bordered={false} lead />
      <BuildsBar />
    </div>
  );
}
