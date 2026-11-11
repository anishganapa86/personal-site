import { useCallback, useEffect, useRef, useState } from 'react';
import { GithubIcon, LinkedinIcon, InstagramIcon, MailIcon } from './icons';
import { GITHUB, LINKEDIN, INSTAGRAM, EMAIL } from '../links';
import HeroKnight from './HeroKnight';

const NAME = 'Anish';
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$&';

type SlotProps = { final: string; delay: number; elRef?: (el: HTMLSpanElement | null) => void; onLanded?: () => void };

function SlotLetter({ final, delay, elRef, onLanded }: SlotProps) {
  const landedRef = useRef(onLanded);
  landedRef.current = onLanded;
  const [display, setDisplay] = useState(CHARS[Math.floor(Math.random() * CHARS.length)]);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    setLanded(false);
    const SPIN = 20;
    const SETTLE = 8;
    const FRAME_MS = 48;
    let frame = 0;
    let lastTime = 0;
    let raf: number;

    const tick = (now: number) => {
      if (now - lastTime < FRAME_MS) { raf = requestAnimationFrame(tick); return; }
      lastTime = now;
      if (frame < SPIN) {
        setDisplay(CHARS[Math.floor(Math.random() * CHARS.length)]);
      } else if (frame < SPIN + SETTLE) {
        const p = (frame - SPIN) / SETTLE;
        setDisplay(Math.random() < p * p ? final : CHARS[Math.floor(Math.random() * CHARS.length)]);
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
      style={{
        display: 'inline-block',
        color: landed ? 'black' : 'rgba(0,0,0,0.38)',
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
];

export default function Hero() {
  const [showSub, setShowSub] = useState(false);
  const [showScroll, setShowScroll] = useState(false);
  const onKnightArrived = useCallback(() => setShowScroll(true), []);
  const [landedCount, setLandedCount] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const baselineRef = useRef<HTMLSpanElement>(null);
  const onLanded = useCallback(() => setLandedCount(n => n + 1), []);

  useEffect(() => {
    const t = setTimeout(() => setShowSub(true), 1500);
    const fallback = setTimeout(() => setShowScroll(true), 9000);
    return () => { clearTimeout(t); clearTimeout(fallback); };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative flex h-[calc(var(--vu-min)*100)] flex-col items-center justify-center overflow-hidden px-5 text-center sm:px-8"
      style={{ zIndex: 1 }}
    >
      <h1
        className="leading-none"
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: 'clamp(84px, 15vw, 190px)',
          fontWeight: 500,
          letterSpacing: '-0.03em',
          lineHeight: 0.9,
        }}
      >
        {NAME.split('').map((char, i) => (
          <SlotLetter
            key={i}
            final={char}
            delay={80 + i * 150}
            elRef={el => { letterRefs.current[i] = el; }}
            onLanded={onLanded}
          />
        ))}
        <span ref={baselineRef} aria-hidden="true" style={{ display: 'inline-block', width: 0, height: 0 }} />
      </h1>

      <div
        style={{
          opacity: showSub ? 1 : 0,
          transform: showSub ? 'translateY(0)' : 'translateY(12px)',
          transition: 'opacity 0.65s ease, transform 0.65s cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        <p
          className="mx-auto mt-6 text-black/75"
          style={{ fontSize: 'clamp(16px, 2.1vw, 21px)', lineHeight: 1.45, maxWidth: '30ch' }}
        >
          I write code to make sense of biology.
        </p>

        <div className="mt-7 flex items-center justify-center gap-2">
          {LINKS.map(({ label, href, Icon, external }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              title={label}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-black/15 bg-white/60 text-black backdrop-blur-sm pointer-coarse:bg-white/80 pointer-coarse:backdrop-blur-none transition-all duration-200 hover:-translate-y-0.5 hover:bg-black hover:text-white"
            >
              <Icon size={17} />
            </a>
          ))}
        </div>
      </div>

      <div
        className="absolute bottom-0 left-1/2 flex -translate-x-1/2 flex-col items-center"
        style={{ opacity: showScroll ? 1 : 0, transition: 'opacity 0.8s ease 0.3s' }}
      >
        <span className="mb-3 text-[10px] uppercase tracking-[0.3em] text-black/40">Scroll</span>
        <span className="block h-[3px] w-[3px] rounded-full bg-black" />
        <span className="relative block h-16 w-[1.5px] overflow-hidden bg-black/25">
          <span className="absolute left-0 top-0 block h-1/2 w-full bg-black" style={{ animation: 'scrollDown 1.8s ease-in-out infinite' }} />
        </span>
      </div>

      <HeroKnight sectionRef={sectionRef} letterRefs={letterRefs} baselineRef={baselineRef} ready={landedCount >= NAME.length} onArrived={onKnightArrived} />
    </section>
  );
}
