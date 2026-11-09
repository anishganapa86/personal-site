import Lenis from 'lenis';

export type ScrollSub = {
  measure?: () => void;
  update: (y: number) => void;
};

const subs = new Set<ScrollSub>();
let raf = 0;
let dirty = true;
let lenis: Lenis | null = null;
let started = false;
let lvhProbe: HTMLDivElement | null = null;
let lockCount = 0;

export const viewport = { w: 0, h: 0, lvh: 0 };

function readViewport() {
  viewport.w = window.innerWidth;
  viewport.h = window.innerHeight;
  if (!lvhProbe) {
    lvhProbe = document.createElement('div');
    lvhProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.appendChild(lvhProbe);
  }
  viewport.lvh = Math.max(viewport.h, lvhProbe.offsetHeight);
}

function frame() {
  raf = 0;
  if (dirty) {
    dirty = false;
    readViewport();
    subs.forEach(s => s.measure?.());
  }
  const y = window.scrollY;
  subs.forEach(s => s.update(y));
}

export function requestFrame() {
  if (!raf) raf = requestAnimationFrame(frame);
}

export function invalidate() {
  dirty = true;
  requestFrame();
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('resize', invalidate);
  window.addEventListener('orientationchange', invalidate);
  new ResizeObserver(invalidate).observe(document.body);
  document.fonts?.ready.then(invalidate);
  window.addEventListener('load', invalidate);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  if (!reduce && finePointer) {
    lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      lerp: 0.12,
      smoothWheel: true,
      syncTouch: false,
    });
    lenis.on('scroll', () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      frame();
    });
  }
}

export function subscribe(sub: ScrollSub) {
  start();
  subs.add(sub);
  invalidate();
  return () => { subs.delete(sub); };
}

export function lockScroll(locked: boolean) {
  lockCount = Math.max(0, lockCount + (locked ? 1 : -1));
  const on = lockCount > 0;
  document.body.style.overflow = on ? 'hidden' : '';
  if (lenis) { if (on) lenis.stop(); else lenis.start(); }
}

export function sectionProgress(top: number, height: number, y: number) {
  const total = Math.max(1, height - viewport.h);
  return Math.max(0, Math.min(1, (y - top) / total));
}

export function docTop(el: Element) {
  return el.getBoundingClientRect().top + window.scrollY;
}

const cache = new WeakMap<object, Record<string, string>>();

export function css(el: HTMLElement | SVGElement | null | undefined, prop: string, value: string) {
  if (!el) return;
  let c = cache.get(el);
  if (!c) { c = {}; cache.set(el, c); }
  if (c[prop] === value) return;
  c[prop] = value;
  el.style.setProperty(prop, value);
}

export function attr(el: Element | null | undefined, name: string, value: string) {
  if (!el) return;
  let c = cache.get(el);
  if (!c) { c = {}; cache.set(el, c); }
  const key = `@${name}`;
  if (c[key] === value) return;
  c[key] = value;
  el.setAttribute(name, value);
}
