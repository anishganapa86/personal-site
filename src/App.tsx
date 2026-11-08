import { useCallback, useState } from 'react';
import BackgroundVideo from './components/BackgroundVideo';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Walkthrough from './components/Walkthrough';
import Microscope from './components/Microscope';
import ProjectTiles from './components/ProjectTiles';
import Interests from './components/Interests';
import Footer from './components/Footer';
import PixelLoader from './components/PixelLoader';

const BOOT_KEY = 'ag-booted';

function shouldBoot() {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return !window.localStorage.getItem(BOOT_KEY);
  } catch {
    return false;
  }
}

export default function App() {
  const [booting, setBooting] = useState(shouldBoot);
  const [ready, setReady] = useState(() => !booting);

  const reveal = useCallback(() => {
    try { window.localStorage.setItem(BOOT_KEY, '1'); } catch (e) { void e; }
    setReady(true);
  }, []);
  const done = useCallback(() => setBooting(false), []);

  return (
    <>
      {booting && <PixelLoader onReveal={reveal} onDone={done} />}
      <BackgroundVideo />
      <Navbar />
      {ready ? <Hero /> : <div className="h-[100svh]" aria-hidden="true" />}
      <Walkthrough />
      <Microscope />
      <ProjectTiles />
      <Interests />
      <Footer />
    </>
  );
}
