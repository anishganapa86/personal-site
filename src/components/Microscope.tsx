import { useEffect, useRef } from 'react';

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

const CELLS = [
  { x: 14, y: 22, r: 46, d: 0.6 },
  { x: 78, y: 18, r: 34, d: 0.9 },
  { x: 86, y: 64, r: 52, d: 0.4 },
  { x: 22, y: 76, r: 38, d: 0.8 },
  { x: 52, y: 90, r: 28, d: 1.0 },
  { x: 60, y: 8, r: 24, d: 0.5 },
  { x: 6, y: 50, r: 30, d: 0.7 },
  { x: 94, y: 40, r: 22, d: 0.3 },
  { x: 38, y: 12, r: 18, d: 0.95 },
  { x: 70, y: 84, r: 20, d: 0.65 },
];

const MAGS = [4, 10, 40, 100];
const SCALES = ['500 µm', '200 µm', '50 µm', '10 µm'];

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function Microscope() {
  const sectionRef = useRef<HTMLElement>(null);
  const darkRef = useRef<HTMLDivElement>(null);
  const fovRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const magRef = useRef<HTMLSpanElement>(null);
  const scaleRef = useRef<HTMLSpanElement>(null);
  const focusRef = useRef<HTMLSpanElement>(null);
  const chipRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastMag = -1;

    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const total = section.offsetHeight - vh;
      const p = reduce ? 0.7 : Math.max(0, Math.min(1, -rect.top / total));
      const mobile = vw < 768;
      const rMax = mobile ? Math.max(vw * 0.6, vh * 0.36) : Math.min(vw, vh) * 0.46;
      const cover = Math.hypot(vw, vh) / 2 + 20;

      const grow = smooth(p / 0.28);
      const exit = smooth((p - 0.84) / 0.16);
      const r = lerp(lerp(5, rMax, grow), cover, exit);
      const focus = smooth((p - 0.16) / 0.34);

      if (darkRef.current) darkRef.current.style.opacity = String(smooth(p / 0.18) * (1 - exit));
      if (fovRef.current) {
        fovRef.current.style.width = `${r * 2}px`;
        fovRef.current.style.height = `${r * 2}px`;
        fovRef.current.style.boxShadow = `inset 0 0 ${lerp(20, 90, grow) * (1 - exit)}px rgba(0,0,0,${(0.38 * (1 - exit)).toFixed(3)})`;
      }
      if (cellsRef.current) {
        const zoom = lerp(0.5, 1.6, smooth(p / 0.6));
        cellsRef.current.style.transform = `scale(${zoom.toFixed(3)}) rotate(${(p * 14).toFixed(2)}deg)`;
        cellsRef.current.style.filter = `blur(${lerp(9, 1.5, focus).toFixed(2)}px)`;
        cellsRef.current.style.opacity = String(0.9 * (1 - exit));
      }
      if (contentRef.current) {
        contentRef.current.style.opacity = String(lerp(0, 1, smooth((p - 0.12) / 0.2)) * (1 - smooth((p - 0.86) / 0.08)));
        contentRef.current.style.filter = `blur(${lerp(16, 0, focus).toFixed(2)}px)`;
        contentRef.current.style.transform = `scale(${lerp(1.3, 1, focus).toFixed(3)})`;
      }
      chipRefs.current.forEach((c, i) => {
        if (!c) return;
        const t = smooth((p - 0.42 - i * 0.008) / 0.08);
        c.style.opacity = String(t);
        c.style.transform = `translateY(${lerp(8, 0, t).toFixed(1)}px)`;
      });
      const mi = Math.min(3, Math.floor(smooth(p / 0.5) * 3.999));
      if (mi !== lastMag) {
        lastMag = mi;
        if (magRef.current) magRef.current.textContent = `${MAGS[mi]}×`;
        if (scaleRef.current) scaleRef.current.textContent = SCALES[mi];
      }
      if (focusRef.current) focusRef.current.style.width = `${(focus * 100).toFixed(1)}%`;
      if (hudRef.current) hudRef.current.style.opacity = String(smooth((p - 0.1) / 0.12) * (1 - exit));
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

  let chip = 0;
  const chipCls = 'inline-block rounded-full border px-3 py-1';

  return (
    <section id="what-i-do" ref={sectionRef} className="relative" style={{ height: '300vh', zIndex: 2 }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div ref={darkRef} className="absolute inset-0 bg-[#0b0b0b]" style={{ opacity: 0 }} />

        <div
          ref={fovRef}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#f4f2ec]"
          style={{ width: 10, height: 10 }}
        >
          <div className="absolute inset-0">
            <div ref={cellsRef} className="absolute inset-0" style={{ willChange: 'transform, filter' }}>
              {CELLS.map((c, i) => (
                <div
                  key={i}
                  className="absolute rounded-full border border-black/35"
                  style={{
                    left: `${c.x}%`,
                    top: `${c.y}%`,
                    width: `${c.r * 0.34}%`,
                    aspectRatio: '1 / 1',
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(circle at ${40 + c.d * 10}% ${35 + c.d * 10}%, rgba(0,0,0,0.12) 0 ${10 + c.d * 6}%, rgba(0,0,0,0.04) ${12 + c.d * 6}% 70%, rgba(0,0,0,0.1) 100%)`,
                    opacity: 0.5 + c.d * 0.5,
                    animation: `drift ${18 + i * 3}s ease-in-out ${-i * 2}s infinite alternate`,
                  }}
                />
              ))}
            </div>
            <div className="pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-black/10" />
            <div className="pointer-events-none absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-black/10" />
          </div>

          <div className="absolute inset-0 flex items-center justify-center px-6">
            <div ref={contentRef} className="w-full max-w-[min(560px,calc(100vw-40px))] text-center" style={{ opacity: 0, willChange: 'transform, filter, opacity' }}>
              <div className="mb-3 flex items-center justify-center gap-3 text-[11px] uppercase tracking-[0.25em] text-black/45">
                <span className="tabular-nums">04</span>
                <span className="h-px w-8 bg-black/20" />
                <span>Up close</span>
              </div>
              <h2 className="text-black" style={{ fontFamily: 'var(--font-heading)', fontSize: 'clamp(38px, 6vw, 64px)', lineHeight: 0.95, letterSpacing: '-0.03em' }}>
                What I do
              </h2>

              <p className="mt-7 text-[10px] uppercase tracking-[0.25em] text-black/40">Fields</p>
              <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap justify-center gap-1.5 sm:gap-2">
                {FIELDS.map(f => {
                  const idx = chip++;
                  return (
                    <span key={f} ref={el => { chipRefs.current[idx] = el; }} className={`${chipCls} border-black bg-black text-[12px] text-white sm:text-[13px]`} style={{ opacity: 0 }}>
                      {f}
                    </span>
                  );
                })}
              </div>

              <p className="mt-6 text-[10px] uppercase tracking-[0.25em] text-black/40">Tools</p>
              <div className="mx-auto mt-3 flex max-w-[500px] flex-wrap justify-center gap-1.5 sm:gap-2">
                {TOOLS.map(t => {
                  const idx = chip++;
                  return (
                    <span key={t} ref={el => { chipRefs.current[idx] = el; }} className={`${chipCls} border-black/20 bg-white/70 text-[11.5px] text-black/75 sm:text-[12.5px]`} style={{ opacity: 0 }}>
                      {t}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div ref={hudRef} className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between px-5 pb-6 font-mono text-[10px] uppercase tracking-[0.18em] text-white/70 sm:px-8 sm:pb-8" style={{ opacity: 0 }}>
          <div className="flex flex-col gap-2">
            <span>Obj <span ref={magRef} className="text-white">4×</span></span>
            <span className="flex items-center gap-2">
              Focus
              <span className="relative block h-[3px] w-16 overflow-hidden rounded-full bg-white/20">
                <span ref={focusRef} className="absolute inset-y-0 left-0 block bg-white" style={{ width: 0 }} />
              </span>
            </span>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="block h-[2px] w-12 bg-white" />
            <span ref={scaleRef}>500 µm</span>
          </div>
        </div>
      </div>
    </section>
  );
}
