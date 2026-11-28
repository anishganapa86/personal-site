export default function Footer() {
  return (
    <footer className="relative border-t border-black/10 bg-white px-5 py-6 sm:px-8 md:px-10" style={{ zIndex: 2 }}>
      <p className="mx-auto w-full max-w-5xl text-center text-[12px] text-black/35">© {new Date().getFullYear()} Anish Ganapa</p>
    </footer>
  );
}
