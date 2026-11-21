import { useEffect, useRef } from 'react';

const ARROW = [
  'O.......',
  'OO......',
  'OKO.....',
  'OKKO....',
  'OKKKO...',
  'OKKKKO..',
  'OKKKKKO.',
  'OKKKKKKO',
  'OKKKKOOO',
  'OKKOKKO.',
  'OKO.OKKO',
  'OO..OKKO',
  '.....OO.',
];

const HAND = [
  '...OO......',
  '..OKKO.....',
  '..OKKO.....',
  '..OKKOOO...',
  '..OKKOKKOO.',
  'OOOKKOKKOKO',
  'OKOKKKKKKKO',
  'OKKKKKKKKKO',
  '.OKKKKKKKKO',
  '..OKKKKKKO.',
  '..OKKKKKKO.',
  '...OOOOOO..',
];

const COLORS: Record<string, string> = { O: '#fbfaf7', K: '#141414' };
const SCALE = 2;

function cursorUrl(grid: string[]) {
  const w = grid[0].length * SCALE;
  const h = grid.length * SCALE;
  let rects = '';
  grid.forEach((row, y) => {
    [...row].forEach((c, x) => {
      const fill = COLORS[c];
      if (fill) rects += `<rect x='${x * SCALE}' y='${y * SCALE}' width='${SCALE}' height='${SCALE}' fill='${fill}'/>`;
    });
  });
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' shape-rendering='crispEdges'>${rects}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const CLICKABLE = 'a, button, [role="button"], label, summary, select, .cursor-pointer';

function installCursorStyles() {
  const style = document.createElement('style');
  style.dataset.pixelCursor = '';
  const arrow = `${cursorUrl(ARROW)} 1 1, auto`;
  const hand = `${cursorUrl(HAND)} 7 1, pointer`;
  style.textContent = `
@media (pointer: fine) {
  html, html * { cursor: ${arrow}; }
  html :is(${CLICKABLE}), html :is(${CLICKABLE}) * { cursor: ${hand}; }
  html :is(input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]) { cursor: text; }
}`;
  document.head.appendChild(style);
  return () => style.remove();
}

type Bit = { x: number; y: number; vx: number; vy: number; born: number; life: number; big: boolean };

const GRID = 4;
const STEPS = 4;
const MAX_BITS = 120;
const SPACING = 7;

const snap = (v: number) => Math.round(v / GRID) * GRID;

export default function PixelCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (!fine) return;
    const removeStyles = installCursorStyles();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (reduce || !canvas || !ctx) return removeStyles;

    const bits: Bit[] = [];
    let raf = 0;
    let lastX = NaN;
    let lastY = NaN;
    let carry = 0;
    let dpr = 1;

    const resize = () => {
      dpr = 1;
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    const spawn = (x: number, y: number, now: number, vx = 0, vy = 0, life = 140 + Math.random() * 120) => {
      if (bits.length >= MAX_BITS) bits.shift();
      const jx = (Math.floor(Math.random() * 5) - 2) * GRID;
      const jy = (Math.floor(Math.random() * 5) - 2) * GRID;
      bits.push({
        x: x + 4 + jx,
        y: y + 8 + jy,
        vx,
        vy,
        born: now,
        life,
        big: Math.random() < 0.22,
      });
    };

    const draw = () => {
      raf = 0;
      const now = performance.now();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.fillStyle = '#ffffff';
      let alive = 0;
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        const t = (now - b.born) / b.life;
        if (t >= 1) continue;
        bits[alive++] = b;
        const step = Math.floor(t * STEPS);
        const size = (b.big ? GRID * 2 : GRID) - (step >= 2 ? GRID / 2 : 0) * (b.big ? 2 : 1);
        const age = (now - b.born) / 1000;
        const fall = Math.floor(t * 3) * GRID;
        const x = snap(b.x + b.vx * age);
        const y = snap(b.y + b.vy * age) + fall;
        ctx.globalAlpha = 1 - step / STEPS;
        ctx.fillRect(x, y, size, size);
      }
      bits.length = alive;
      ctx.globalAlpha = 1;
      if (alive) raf = requestAnimationFrame(draw);
      else canvas.style.visibility = 'hidden';
    };

    const kick = () => {
      if (raf) return;
      canvas.style.visibility = 'visible';
      raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (Number.isNaN(lastX)) { lastX = e.clientX; lastY = e.clientY; return; }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist > 400) { lastX = e.clientX; lastY = e.clientY; carry = 0; return; }
      carry += dist;
      while (carry >= SPACING) {
        carry -= SPACING;
        const f = 1 - carry / Math.max(dist, 1);
        spawn(lastX + dx * f, lastY + dy * f, now);
      }
      lastX = e.clientX;
      lastY = e.clientY;
      kick();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
        const sp = 70 + Math.random() * 60;
        spawn(e.clientX - 4, e.clientY - 8, now, Math.cos(a) * sp, Math.sin(a) * sp, 420 + Math.random() * 520);
      }
      kick();
    };

    const onLeave = () => { lastX = NaN; lastY = NaN; carry = 0; };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      removeStyles();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full pointer-coarse:hidden"
      style={{ zIndex: 9999, mixBlendMode: 'difference', visibility: 'hidden', imageRendering: 'pixelated' }}
    />
  );
}
