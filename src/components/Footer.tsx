import { RESUME } from '../links';

export default function Footer() {
  return (
    <footer className="relative border-t border-black/10 bg-white px-5 py-6 sm:px-8 md:px-10" style={{ zIndex: 2 }}>
      <p className="mx-auto flex w-full max-w-5xl items-center justify-center gap-3 text-[12px] text-black/35">
        <span>© {new Date().getFullYear()} Anish Ganapa</span>
        <span aria-hidden="true">·</span>
        <a href={RESUME} target="_blank" rel="noopener noreferrer" className="text-black/55 underline decoration-black/20 underline-offset-4 transition-colors hover:text-black hover:decoration-black">
          Resume
        </a>
      </p>
    </footer>
  );
}
