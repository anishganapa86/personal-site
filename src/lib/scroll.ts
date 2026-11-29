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
let lockW = -1;
let lockH = 0;
let minH = 0;
let settleTimer = 0;
const touch = window.matchMedia('(pointer: coarse)').matches;
const root = document.documentElement;
const vars: Record<string, string> = {};

export const viewport = { w: 0, h: 0, lvh: 0 };

function setVar(name: string, px: number) {
  const v = `${(px / 100).toFixed(3)}px`;
  if (vars[name] === v) return;
  vars[name] = v;
  root.style.setProperty(name, v);
}

function readViewport() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (!lvhProbe) {
    lvhProbe = document.createElement('div');
    lvhProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.appendChild(lvhProbe);
  }
  const large = Math.max(h, lvhProbe.offsetHeight);
  if (!touch || w !== lockW) {
    lockW = w;
    lockH = large;
    minH = h;
  } else {
    lockH = Math.max(lockH, large);
  }
  viewport.w = w;
  viewport.h = touch ? lockH : h;
  viewport.lvh = lockH;
  setVar('--vu', lockH);
  setVar('--vu-min', touch ? minH : h);
}

export function primeViewport() {
  readViewport();
}

function onResize() {
  if (touch && window.innerWidth === lockW) {
    clearTimeout(settleTimer);
    settleTimer = window.setTimeout(invalidate, 250);
    return;
  }
  invalidate();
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

let scrollingTimer = 0;
let scrolling = false;
function markScrolling() {
  if (!scrolling) {
    scrolling = true;
    root.classList.add('is-scrolling');
  }
  clearTimeout(scrollingTimer);
  scrollingTimer = window.setTimeout(() => {
    scrolling = false;
    root.classList.remove('is-scrolling');
  }, 180);
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener('scroll', requestFrame, { passive: true });
  window.addEventListener('scroll', markScrolling, { passive: true });
  window.addEventListener('resize', onResize);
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

const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'];
const swallow = (e: Event) => {
  if (e instanceof KeyboardEvent && !SCROLL_KEYS.includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
};

export function pauseScroll(on: boolean) {
  const opts = { passive: false, capture: true } as const;
  if (on) {
    if (lenis) lenis.scrollTo(lenis.animatedScroll, { immediate: true, force: true });
    window.addEventListener('wheel', swallow, opts);
    window.addEventListener('keydown', swallow, opts);
  } else {
    window.removeEventListener('wheel', swallow, opts);
    window.removeEventListener('keydown', swallow, opts);
  }
}

export function jumpTo(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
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

/** Smooth-scroll to a document y (or snap there when reduced motion is on). */
export function glideTo(y: number) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (lenis) lenis.scrollTo(y, reduce ? { immediate: true, force: true } : { duration: 1.2, force: true });
  else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
}
