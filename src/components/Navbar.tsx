import { useState } from 'react';
import { RESUME } from '../links';
import MusicToggle from './MusicToggle';

const TABS: { label: string; href: string; external?: boolean }[] = [
  { label: 'About',      href: '#about'     },
  { label: 'Projects',   href: '#projects'  },
  { label: 'Interests',  href: '#interests' },
  { label: 'Resume',     href: RESUME, external: true },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <nav
        className={`fixed left-0 top-0 flex w-full items-center justify-between px-5 py-4 sm:px-8 sm:py-5 ${open ? 'mix-blend-normal' : 'mix-blend-difference pointer-coarse:mix-blend-normal lite:mix-blend-normal'}`}
        style={{ zIndex: 10 }}
      >
        <MusicToggle dark={open} />

        {/* desktop links */}
        <div className="hidden items-center gap-4 text-[13px] text-white md:flex lg:gap-6 lg:text-[15px] lite:rounded-full lite:bg-white/85 lite:px-5 lite:py-2 lite:text-black lite:shadow-[0_1px_6px_rgba(0,0,0,0.12)]">
          {TABS.map(tab => (
            <a key={tab.href} href={tab.href} {...(tab.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="transition-opacity hover:opacity-60">
              {tab.label}
            </a>
          ))}
        </div>

        {/* hamburger */}
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen(v => !v)}
          className={`flex flex-col gap-[5px] p-2 md:hidden pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:items-center pointer-coarse:justify-center pointer-coarse:rounded-full pointer-coarse:p-0 lite:h-11 lite:w-11 lite:items-center lite:justify-center lite:rounded-full lite:p-0 ${open ? '' : 'pointer-coarse:bg-white/85 pointer-coarse:shadow-[0_1px_6px_rgba(0,0,0,0.12)] lite:bg-white/85 lite:shadow-[0_1px_6px_rgba(0,0,0,0.12)]'}`}
        >
          <span className={`h-[2px] w-6 transition-all duration-300 ${open ? 'bg-black' : 'bg-white pointer-coarse:bg-black lite:bg-black'}`}
            style={{ transform: open ? 'translateY(7px) rotate(45deg)' : 'none' }} />
          <span className={`h-[2px] w-6 transition-all duration-300 ${open ? 'bg-black' : 'bg-white pointer-coarse:bg-black lite:bg-black'}`}
            style={{ opacity: open ? 0 : 1 }} />
          <span className={`h-[2px] w-6 transition-all duration-300 ${open ? 'bg-black' : 'bg-white pointer-coarse:bg-black lite:bg-black'}`}
            style={{ transform: open ? 'translateY(-7px) rotate(-45deg)' : 'none' }} />
        </button>
      </nav>

      {/* mobile overlay */}
      <div
        className="fixed inset-0 flex flex-col items-start justify-center gap-5 bg-white/96 px-8 md:hidden"
        style={{
          zIndex: 9,
          opacity: open ? 1 : 0,
          visibility: open ? 'visible' : 'hidden',
          pointerEvents: open ? 'auto' : 'none',
          transition: open ? 'opacity 0.25s ease' : 'opacity 0.25s ease, visibility 0s linear 0.25s',
        }}
      >
        {TABS.map(tab => (
          <a
            key={tab.href}
            href={tab.href}
            {...(tab.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="text-[28px] font-medium text-black"
            onClick={() => setOpen(false)}
          >
            {tab.label}
          </a>
        ))}
      </div>
    </>
  );
}
