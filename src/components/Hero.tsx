import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GithubIcon, LinkedinIcon, InstagramIcon, MailIcon, ResumeIcon } from './icons';
import { GITHUB, LINKEDIN, INSTAGRAM, EMAIL, RESUME } from '../links';
import HeroKnight from './HeroKnight';
import PixelScene from './PixelScene';

const NAME = ['Anish', 'Ganapa'];
const LETTER_COUNT = NAME.join('').length;
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$&';

type SlotProps = { final: string; delay: number; pool?: string[]; elRef?: (el: HTMLSpanElement | null) => void; onLanded?: () => void };

const pick = (chars: string | string[]) => chars[Math.floor(Math.random() * chars.length)];

function SlotLetter({ final, delay, pool, elRef, onLanded }: SlotProps) {
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;
  // read through a ref so the spin uses the latest pool without restarting
  const poolRef = useRef(pool);
  poolRef.current = pool;
  const [display, setDisplay] = useState(() => pick(pool ?? CHARS));
  const [landed, setLanded] = useState(false);

  // once the pool is known (measured before first paint), swap out any starting
  // character that isn't in it, so the very first frame already fits the panel
  useLayoutEffect(() => {
    if (pool && !landed && !pool.includes(display)) setDisplay(pick(pool));
  }, [pool, landed, display]);

  useEffect(() => {
    setLanded(false);
    const SPIN = 9;
    const SETTLE = 5;
    const FRAME_MS = 40;
    let frame = 0;
    let lastTime = 0;
    let raf: number;
    const random = () => pick(poolRef.current ?? CHARS);

    const tick = (now: number) => {
      if (now - lastTime < FRAME_MS) { raf = requestAnimationFrame(tick); return; }
      lastTime = now;
      if (frame < SPIN) {
        setDisplay(random());
      } else if (frame < SPIN + SETTLE) {
        const p = (frame - SPIN) / SETTLE;
        setDisplay(Math.random() < p * p ? final : random());
      } else {
        setDisplay(final);
        setLanded(true);
        landedRef.current?.();
        return;
      }
      frame++;
      raf = requestAnimationFrame(tick);
    };

    const t = setTimeout(() => { raf = requestAnimationFrame(tick); }, delay);
    return () => { clearTimeout(t); cancelAnimationFrame(raf); };
  }, [final, delay]);

  return (
    <span
      ref={elRef}
      aria-hidden="true"
      style={{
        display: 'inline-block',
        color: landed ? '#fff' : 'rgba(255,255,255,0.4)',
        transition: 'color 0.2s ease',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {display}
    </span>
  );
}

const LINKS = [
  { label: 'GitHub', href: GITHUB, Icon: GithubIcon, external: true },
  { label: 'LinkedIn', href: LINKEDIN, Icon: LinkedinIcon, external: true },
  { label: 'Instagram', href: INSTAGRAM, Icon: InstagramIcon, external: true },
  { label: 'Email', href: `mailto:${EMAIL}`, Icon: MailIcon, external: false },
  { label: 'Resume', href: RESUME, Icon: ResumeIcon, external: true },
];

export default function Hero() {
  const [showScroll, setShowScroll] = useState(false);
  const onKnightLanded = useCallback(() => setShowScroll(true), []);
  const [landedCount, setLandedCount] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const baselineRef = useRef<HTMLSpanElement>(null);
  const sizerRef = useRef<HTMLSpanElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [nameWidth, setNameWidth] = useState<number>();
  const [spinWidth, setSpinWidth] = useState<number>();
  const [pools, setPools] = useState<string[][]>();
  const onLanded = useCallback(() => setLandedCount(n => n + 1), []);

  useEffect(() => {
    const fallback = setTimeout(() => setShowScroll(true), 4500);
    return () => clearTimeout(fallback);
  }, []);

  // Size the panel for the spin. Each slot only cycles through characters at
  // most ~0.12em wider than its final letter (no 18px "@" in an "i" slot), and
  // the name reserves the widest those picks can add up to, so letters never
  // spill out and never get squeezed. Once everything lands it eases back to
  // the name's own width. Layout effect, so it's all in place before first paint.
  useLayoutEffect(() => {
    const sizer = sizerRef.current;
    const probe = probeRef.current;
    if (!sizer || !probe) return;
    // computed widths are layout widths, unaffected by the entrance animation's scale
    const widthOf = (node: Element) => parseFloat(getComputedStyle(node).width);
    const measure = () => {
      const finals = [...sizer.querySelectorAll(':scope > span > span')].map(widthOf);
      const charWidth = new Map<string, number>();
      for (const c of CHARS) {
        probe.textContent = c;
        charWidth.set(c, widthOf(probe));
      }
      probe.textContent = '';
      const total = widthOf(sizer);
      const gaps = total - finals.reduce((sum, w) => sum + w, 0);
      const allowance = parseFloat(getComputedStyle(sizer).fontSize) * 0.12;
      const chars = [...CHARS];
      const nextPools = finals.map(final => {
        const fits = chars.filter(c => charWidth.get(c)! <= final + allowance);
        // very narrow slots still get some variety: the closest-width characters
        return fits.length >= 6 ? fits : [...chars].sort((x, y) => Math.abs(charWidth.get(x)! - final) - Math.abs(charWidth.get(y)! - final)).slice(0, 6);
      });
      const widest = nextPools.reduce((sum, pool, i) => sum + Math.max(finals[i], ...pool.map(c => charWidth.get(c)!)), gaps);
      setNameWidth(Math.ceil(total) + 1);
      setSpinWidth(Math.ceil(widest) + 1);
      setPools(nextPools);
    };
    measure();
    document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(sizer);
    return () => ro.disconnect();
  }, []);

  const allLanded = landedCount >= LETTER_COUNT;

  let letterIndex = 0;

  return (
    <section
      className="relative flex min-h-[calc(var(--vu-min)*100)] flex-col px-3 pb-[92px] pt-[72px] sm:px-6 sm:pt-[80px] lg:px-8"
      style={{ zIndex: 1 }}
    >
      <div className="mx-auto w-full max-w-[1240px] 2xl:max-w-none">
        <div
          ref={cardRef}
          className="hero-in relative isolate w-full overflow-hidden rounded-[22px] bg-[#2d2d69] shadow-[0_40px_90px_-40px_rgba(0,0,0,0.55)] ring-1 ring-black/10 sm:rounded-[28px]"
          style={{ height: 'clamp(440px, calc(var(--vu-min) * 100 - 172px), 1000px)' }}
        >
          <PixelScene className="absolute left-0 top-0" />

          <div
            className="glass hero-in absolute inset-x-3 bottom-3 z-[1] rounded-[18px] p-5 sm:inset-x-auto sm:bottom-6 sm:left-6 sm:max-w-[calc(100%-48px)] sm:rounded-[22px] sm:p-7"
            style={{ ['--d' as string]: '0.08s' }}
          >
            <h1
              aria-label={NAME.join(' ')}
              className="relative whitespace-nowrap text-white"
              style={{
                // room for the widest possible scramble, then ease in to the name once it lands
                width: allLanded ? nameWidth : (spinWidth ?? nameWidth),
                transition: 'width 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
                fontFamily: 'var(--font-heading)',
                fontSize: 'clamp(36px, 5.2vw, 74px)',
                fontWeight: 500,
                letterSpacing: '-0.035em',
                lineHeight: 0.95,
              }}
            >
              {NAME.map((word, w) => (
                <span key={word}>
                  {w > 0 && ' '}
                  {word.split('').map(char => {
                    const i = letterIndex++;
                    return (
                      <SlotLetter
                        key={i}
                        final={char}
                        delay={120 + i * 45}
                        pool={pools?.[i]}
                        elRef={el => { letterRefs.current[i] = el; }}
                        onLanded={onLanded}
                      />
                    );
                  })}
                </span>
              ))}
              <span ref={baselineRef} aria-hidden="true" style={{ display: 'inline-block', width: 0, height: 0 }} />
              <span ref={probeRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0" />
              <span ref={sizerRef} aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0">
                {NAME.map((word, w) => (
                  <span key={word}>
                    {w > 0 && ' '}
                    {word.split('').map((char, i) => (
                      <span key={i} style={{ display: 'inline-block' }}>{char}</span>
                    ))}
                  </span>
                ))}
              </span>
            </h1>

            <div className="hero-in mt-5 flex flex-wrap items-center gap-2 sm:mt-6" style={{ ['--d' as string]: '0.45s' }}>
              {LINKS.map(({ label, href, Icon, external }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  title={label}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="glass-chip flex h-10 w-10 items-center justify-center rounded-full text-white/85 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:text-black"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          <HeroKnight
            sectionRef={cardRef}
            letterRefs={letterRefs}
            baselineRef={baselineRef}
            ready={allLanded}
            onTouchdown={onKnightLanded}
          />
        </div>
      </div>

      <div
        className="absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center"
        style={{ opacity: showScroll ? 1 : 0, transition: 'opacity 0.6s ease' }}
      >
        <span className="mb-3 text-[10px] uppercase tracking-[0.3em] text-black/40">Scroll</span>
        <span className="block h-[3px] w-[3px] rounded-full bg-black" />
        <span className="relative block h-12 w-[1.5px] overflow-hidden bg-black/25">
          <span className="absolute left-0 top-0 block h-1/2 w-full bg-black" style={{ animation: 'scrollDown 1.8s ease-in-out infinite' }} />
        </span>
      </div>
    </section>
  );
}
