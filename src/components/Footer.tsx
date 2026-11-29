import { EMAIL, GITHUB, INSTAGRAM, LINKEDIN, RESUME } from '../links';
import { GithubIcon, InstagramIcon, LinkedinIcon, MailIcon, ResumeIcon } from './icons';
import { glideTo } from '../lib/scroll';

const LINKS = [
  { label: 'GitHub', href: GITHUB, Icon: GithubIcon, external: true },
  { label: 'LinkedIn', href: LINKEDIN, Icon: LinkedinIcon, external: true },
  { label: 'Instagram', href: INSTAGRAM, Icon: InstagramIcon, external: true },
  { label: 'Email', href: `mailto:${EMAIL}`, Icon: MailIcon, external: false },
  { label: 'Resume', href: RESUME, Icon: ResumeIcon, external: true },
];

// One quiet row, Cosmos-style: name, links as soft pills, a way back up.
// Hidden until the Interests quest reaches "Let's talk" (Interests.tsx toggles it).
export default function Footer() {
  return (
    <footer className="relative border-t border-black/10 bg-white px-4 pt-4 sm:px-8 md:px-10" style={{ zIndex: 2, display: 'none', paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 text-[12px] text-black/45">
        <span className="shrink-0">© {new Date().getFullYear()} Anish Ganapa</span>
        <nav aria-label="Elsewhere" className="flex items-center gap-0.5 sm:gap-1">
          {LINKS.map(({ label, href, Icon, external }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              title={label}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className="flex items-center gap-1.5 rounded-full px-2 py-1.5 text-black/55 transition-colors hover:bg-black/[0.06] hover:text-black sm:px-3"
            >
              <Icon size={14} />
              <span className="hidden md:inline">{label}</span>
            </a>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => glideTo(0)}
          className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1.5 text-black/55 transition-colors hover:bg-black/[0.06] hover:text-black sm:px-3"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          <span className="hidden sm:inline">Top</span>
        </button>
      </div>
    </footer>
  );
}
