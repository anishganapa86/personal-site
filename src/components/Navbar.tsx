import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { EMAIL, RESUME } from '../links';
import { docTop, glideTo, lockScroll } from '../lib/scroll';
import MusicToggle from './MusicToggle';

const pixelFont = { fontFamily: 'var(--font-pixel)' };

type Stage = { label: string; target: string; end?: boolean; reset?: boolean };

// `end` lands at the bottom of the section: Interests finishes on the "Let's talk" screen
const STAGES: Stage[] = [
  { label: 'ABOUT', target: 'about' },
  { label: 'WHAT I DO', target: 'what-i-do' },
  { label: 'RESEARCH', target: 'research' },
  { label: 'BUILDS', target: 'builds' },
  { label: 'INTERESTS', target: 'interests', reset: true },
  { label: 'CONTACT', target: 'interests', end: true },
];

const DESKTOP: { label: string; stage?: number; href?: string }[] = [
  { label: 'About',     stage: 0 },
  { label: 'Projects',  stage: 2 },
  { label: 'Interests', stage: 4 },
  { label: 'Contact',   stage: 5 },
  { label: 'Resume',    href: RESUME },
];

function stageY(s: Stage) {
  const el = document.getElementById(s.target);
  if (!el) return null;
  const top = docTop(el);
  return s.end ? top + el.offsetHeight - window.innerHeight : top;
}

// the stage the reader is in right now, so the menu opens with it selected
function currentStage() {
  const probe = window.scrollY + window.innerHeight / 3;
  let idx = 0;
  STAGES.forEach((s, i) => {
    if (s.end) return;
    const y = stageY(s);
    if (y !== null && y <= probe) idx = i;
  });
  return idx;
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const go = useCallback((i: number) => {
    // Contact skips the Interests quest straight to its "Let's talk" ending
    if (STAGES[i].end) window.dispatchEvent(new Event('interests:finish'));
    // Interests always opens on its Press Start screen
    if (STAGES[i].reset) window.dispatchEvent(new Event('interests:reset'));
    const y = stageY(STAGES[i]);
    setOpen(false);
    if (y !== null) requestAnimationFrame(() => glideTo(y));
  }, []);

  const openMenu = () => {
    setSel(currentStage());
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    lockScroll(true);
    return () => lockScroll(false);
  }, [open]);

  useEffect(() => {
    if (open) itemRefs.current[sel]?.focus({ preventScroll: true });
  }, [open, sel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Cosmos-style chrome: transparent over the hero and the game, a quiet frosted bar
  // everywhere else, with the current section marked and a hairline of page progress
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const y = window.scrollY;
      const game = document.getElementById('interests')?.getBoundingClientRect();
      const inGame = !!game && game.top <= 64 && game.bottom > 64;
      setSolid(y > window.innerHeight * 0.8 && !inGame);
      // black pill on the link for the section you're in (What I do counts as About, Builds as Projects,
      // and the Interests "Let's talk" ending counts as Contact)
      const stage = currentStage();
      const ended = inGame && document.getElementById('interests')?.dataset.ended === '1';
      setActive(y < window.innerHeight * 0.6 ? -1
        : ended ? DESKTOP.findIndex(d => d.label === 'Contact')
        : DESKTOP.findIndex(d => d.stage !== undefined && (d.stage === stage || (d.stage === 0 && stage === 1) || (d.stage === 2 && stage === 3))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('interests:state', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('interests:state', onScroll);
    };
  }, []);

  // one pill that slides between links instead of jumping
  const linkRefs = useRef<(HTMLElement | null)[]>([]);
  const [ind, setInd] = useState({ x: 0, y: 0, w: 0, h: 0, show: false, instant: true });
  const prevActive = useRef(-1);
  useLayoutEffect(() => {
    const place = () => {
      const el = active >= 0 ? linkRefs.current[active] : null;
      if (!el) {
        setInd(p => ({ ...p, show: false }));
        prevActive.current = -1;
        return;
      }
      setInd({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, show: true, instant: prevActive.current < 0 });
      prevActive.current = active;
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [active]);

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel(i => (i + 1) % STAGES.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel(i => (i - 1 + STAGES.length) % STAGES.length); }
  };

  const bar = open ? 'bg-white' : solid ? 'bg-black' : 'bg-white pointer-coarse:bg-black lite:bg-black';

  return (
    <>
      <nav
        className={`fixed left-0 top-0 flex w-full items-center justify-between px-5 transition-[padding,background-color,border-color] duration-300 sm:px-8 ${
          open ? 'mix-blend-normal py-4 sm:py-5'
          : solid ? 'border-b border-black/[0.06] bg-white/80 py-2.5 mix-blend-normal backdrop-blur-md sm:py-3 lite:bg-white lite:backdrop-blur-none'
          : 'border-b border-transparent py-4 mix-blend-difference sm:py-5 pointer-coarse:mix-blend-normal lite:mix-blend-normal'}`}
        style={{ zIndex: 10, paddingTop: `max(${solid && !open ? 10 : 16}px, env(safe-area-inset-top))`, paddingLeft: 'max(20px, env(safe-area-inset-left))', paddingRight: 'max(20px, env(safe-area-inset-right))' }}
      >
        <MusicToggle dark={solid && !open} />

        <div className="flex items-center gap-4 lg:gap-6">
          {/* desktop links */}
          <div className={`relative hidden items-center gap-1 text-[13px] md:flex lg:text-[14px] ${solid ? 'text-black' : 'text-white lite:rounded-full lite:bg-white/85 lite:px-3 lite:py-1 lite:text-black lite:shadow-[0_1px_6px_rgba(0,0,0,0.12)]'} ${open ? 'md:invisible' : ''}`}>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-0 top-0 rounded-full ${solid ? 'bg-black' : 'bg-white lite:bg-black'}`}
              style={{
                width: ind.w,
                height: ind.h,
                transform: `translate(${ind.x}px, ${ind.y}px)`,
                opacity: ind.show ? 1 : 0,
                transition: ind.instant ? 'opacity 0.2s ease' : 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), width 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, background-color 0.3s ease',
              }}
            />
            {DESKTOP.map((item, i) => {
              const on = i === active;
              const pill = `relative rounded-full px-3 py-1.5 transition-colors duration-300 ${
                on ? (solid ? 'text-white' : 'text-black lite:text-white')
                : solid ? 'hover:bg-black/[0.07]' : 'hover:bg-white/20 lite:hover:bg-black/[0.07]'}`;
              return item.href ? (
                <a key={item.label} ref={el => { linkRefs.current[i] = el; }} href={item.href} target="_blank" rel="noopener noreferrer" className={pill}>
                  {item.label}
                </a>
              ) : (
                <button key={item.label} ref={el => { linkRefs.current[i] = el; }} type="button" onClick={() => go(item.stage!)} className={pill} aria-current={on ? 'true' : undefined}>
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* phones: the current section as a pill; tapping it opens the menu */}
          {active >= 0 && !open && (
            <button
              type="button"
              onClick={openMenu}
              aria-label={`Current section: ${DESKTOP[active].label}. Open menu`}
              className={`rounded-full px-3.5 py-1.5 text-[13px] md:hidden ${solid ? 'bg-black text-white' : 'bg-white text-black shadow-[0_1px_6px_rgba(0,0,0,0.12)]'}`}
            >
              {DESKTOP[active].label}
            </button>
          )}

          {/* stage select toggle */}
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? 'Close stage select' : 'Open stage select'}
            aria-expanded={open}
            aria-controls="stage-select"
            onClick={() => (open ? setOpen(false) : openMenu())}
            className={`flex flex-col gap-[5px] p-2 pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:items-center pointer-coarse:justify-center pointer-coarse:rounded-full pointer-coarse:p-0 lite:h-11 lite:w-11 lite:items-center lite:justify-center lite:rounded-full lite:p-0 ${open ? '' : 'pointer-coarse:bg-white/85 pointer-coarse:shadow-[0_1px_6px_rgba(0,0,0,0.12)] lite:bg-white/85 lite:shadow-[0_1px_6px_rgba(0,0,0,0.12)]'}`}
          >
            <span className={`h-[2px] w-6 transition-all duration-300 ${bar}`} style={{ transform: open ? 'translateY(7px) rotate(45deg)' : 'none' }} />
            <span className={`h-[2px] w-6 transition-all duration-300 ${bar}`} style={{ opacity: open ? 0 : 1 }} />
            <span className={`h-[2px] w-6 transition-all duration-300 ${bar}`} style={{ transform: open ? 'translateY(-7px) rotate(-45deg)' : 'none' }} />
          </button>
        </div>
      </nav>

      {/* stage select overlay, styled like the Interests loading gate */}
      <div
        id="stage-select"
        role="dialog"
        aria-modal="true"
        aria-label="Stage select"
        className="fixed inset-0 flex flex-col items-center justify-center overflow-y-auto bg-[#0d0d0d] px-6 py-24"
        style={{
          zIndex: 9,
          opacity: open ? 1 : 0,
          visibility: open ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          transition: open ? 'opacity 0.25s ease' : 'opacity 0.25s ease, visibility 0s linear 0.25s',
        }}
      >
        <ul className="flex w-full max-w-[460px] flex-col items-center" onKeyDown={onListKey}>
          {STAGES.map((s, i) => {
            const active = i === sel;
            return (
              <li key={s.label}>
                <button
                  ref={el => { itemRefs.current[i] = el; }}
                  type="button"
                  tabIndex={open ? 0 : -1}
                  onClick={() => go(i)}
                  onMouseEnter={() => setSel(i)}
                  onFocus={() => setSel(i)}
                  className="block w-full py-1.5 text-center outline-none sm:py-2"
                >
                  <span
                    className={`inline-block rounded-full px-5 py-2.5 text-[15px] transition-colors sm:px-6 sm:py-3 sm:text-[20px] ${active ? 'bg-white text-[#0d0d0d]' : 'text-white/45 hover:bg-white/10 hover:text-white'}`}
                    style={pixelFont}
                  >
                    {s.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-10 flex flex-wrap justify-center gap-3 sm:mt-12">
          <a
            href={RESUME}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={open ? 0 : -1}
            className="border-2 border-white/80 px-4 py-3 text-[10px] text-white transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black focus-visible:outline-none"
            style={pixelFont}
          >
            RESUME
          </a>
          <a
            href={`mailto:${EMAIL}`}
            tabIndex={open ? 0 : -1}
            className="border-2 border-white/80 px-4 py-3 text-[10px] text-white transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black focus-visible:outline-none"
            style={pixelFont}
          >
            EMAIL
          </a>
        </div>
      </div>
    </>
  );
}
