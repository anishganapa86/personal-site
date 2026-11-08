import { GithubIcon, LinkedinIcon, InstagramIcon, MailIcon } from './icons';
import { GITHUB, LINKEDIN, INSTAGRAM, EMAIL } from '../links';

export default function Footer() {
  return (
    <footer className="relative border-t border-black/10 bg-white px-5 py-10 sm:px-8 md:px-10" style={{ zIndex: 2 }}>
      <div className="mx-auto flex w-full max-w-5xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <a href={`mailto:${EMAIL}`} className="group inline-flex items-center gap-2 text-[15px] text-black">
          <MailIcon size={16} />
          <span className="underline decoration-black/20 underline-offset-4 transition-colors group-hover:decoration-black">{EMAIL}</span>
        </a>
        <div className="flex items-center gap-4 text-black/60">
          <a href={GITHUB} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="transition-colors hover:text-black"><GithubIcon size={17} /></a>
          <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="transition-colors hover:text-black"><LinkedinIcon size={17} /></a>
          <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="transition-colors hover:text-black"><InstagramIcon size={17} /></a>
          <span className="text-[12px] text-black/35">© {new Date().getFullYear()} Anish Ganapa</span>
        </div>
      </div>
    </footer>
  );
}
