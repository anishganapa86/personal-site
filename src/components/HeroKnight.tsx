import { useEffect, useRef, type RefObject } from 'react';
import { ACTIVE, CHARACTERS, SPRITE_H, SPRITE_W } from './pixelSprite';

type Pose = 'idle' | 'run1' | 'run2' | 'jump' | 'sit' | 'tap';
type Spot = { letter: number; f: number };
type Action =
  | { kind: 'fall'; to: Spot; strength: number }
  | { kind: 'hop'; to: Spot | null; extra: number; dur?: number; strength: number }
  | { kind: 'run'; to: number }
  | { kind: 'pose'; frame: Pose; dur: number; dir?: 1 | -1 }
  | { kind: 'tap'; dur: number }
  | { kind: 'call'; fn: () => void };

type Glyph = {
  el: HTMLSpanElement;
  left: number;
  tops: Float32Array;
  minTop: number;
  wL: number;
  wR: number;
  bounceAt: number;
  amp: number;
  offset: number;
};

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CHAR = CHARACTERS[ACTIVE];
const PALETTE = CHAR.palette as Record<string, string>;
const BLANK = '.'.repeat(SPRITE_W);
const TOP = CHAR.frames.idle.slice(0, 14);
const POSES: Record<Pose, string[]> = {
  idle: CHAR.frames.idle,
  run1: CHAR.frames.run1,
  run2: CHAR.frames.run2,
  jump: CHAR.frames.jump,
  sit: [BLANK, BLANK, ...TOP, '..MMMMMMMMM.', '..MMM...KKKK'],
  tap: [...TOP, '...MMMMMM...', '...MM..MMM..', '...MM...KKK.', '..KKK.......'],
};

const IDLE_POOL = ['look', 'look', 'tap', 'tap', 'sit', 'hop', 'hop2'] as const;
type IdleKind = (typeof IDLE_POOL)[number];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function drawPose(ctx: CanvasRenderingContext2D, pose: Pose, x: number, y: number, s: number) {
  const rows = POSES[pose];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const color = PALETTE[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * s, y + r * s, s, s);
    }
  }
}

type Props = {
  sectionRef: RefObject<HTMLElement>;
  letterRefs: RefObject<(HTMLSpanElement | null)[]>;
  baselineRef: RefObject<HTMLSpanElement>;
  ready: boolean;
  onTouchdown?: () => void;
};

export default function HeroKnight({ sectionRef, letterRefs, baselineRef, ready, onTouchdown }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const clickRef = useRef<() => void>(() => {});
  const touchdownRef = useRef(onTouchdown);
  touchdownRef.current = onTouchdown;

  useEffect(() => {
    if (!ready) return;
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const hit = hitRef.current;
    const baselineEl = baselineRef.current;
    const letters = (letterRefs.current ?? []).filter((el): el is HTMLSpanElement => !!el);
    const ctx = canvas?.getContext('2d');
    if (!section || !canvas || !hit || !baselineEl || !ctx || letters.length === 0) return;

    const scratch = document.createElement('canvas');
    const sctx = scratch.getContext('2d', { willReadFrequently: true });
    if (!sctx) return;

    const last = letters.length - 1;
    let disposed = false;
    let raf = 0;
    let sleepTimer = 0;
    let inView = false;
    let pausedAt = 0;
    let startTimer = 0;
    let W = 0;
    let H = 0;
    let fs = 0;
    let s = 4;
    let foot = 16;
    let baseline = 0;
    let glyphs: Glyph[] = [];

    let pos = { x: 0, y: 0 };
    let frame: Pose = 'idle';
    let dir: 1 | -1 = 1;
    let spot: Spot = { letter: 0, f: 0.5 };
    let queue: Action[] = [];
    let cur: Action | null = null;
    let curStart = 0;
    let curDur = 0;
    let hopFrom: Spot = spot;
    let runFrom = 0;
    let visible = false;
    let arrived = false;
    let busy = false;
    let nextIdle = 0;
    let lastIdle: IdleKind | '' = '';
    let clicks = 0;
    let frameKey = '';
    let posKey = '';

    const measureGlyph = (el: HTMLSpanElement, secLeft: number, prev?: Glyph): Glyph => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const pad = Math.ceil(fs * 0.3);
      const w = Math.ceil(r.width) + pad * 2;
      const h = Math.ceil(fs * 1.5);
      const b = Math.ceil(fs * 1.1);
      scratch.width = w;
      scratch.height = h;
      sctx.clearRect(0, 0, w, h);
      sctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      sctx.textBaseline = 'alphabetic';
      sctx.fillStyle = '#000';
      sctx.fillText(el.textContent ?? '', pad, b);
      const data = sctx.getImageData(0, 0, w, h).data;
      const tops = new Float32Array(w).fill(Infinity);
      let inkL = -1;
      let inkR = -1;
      let minTop = Infinity;
      for (let x = 0; x < w; x++) {
        for (let y = 0; y < h; y++) {
          if (data[(y * w + x) * 4 + 3] > 110) {
            tops[x] = y - b;
            if (inkL < 0) inkL = x;
            inkR = x;
            if (tops[x] < minTop) minTop = tops[x];
            break;
          }
        }
      }
      if (inkL < 0) {
        inkL = pad;
        inkR = w - pad;
        minTop = -fs * 0.7;
      }
      const thr = minTop + fs * 0.07;
      let plL = inkL;
      let plR = inkR;
      for (let x = inkL; x <= inkR; x++) if (tops[x] <= thr) { plL = x; break; }
      for (let x = inkR; x >= inkL; x--) if (tops[x] <= thr) { plR = x; break; }
      const left = r.left - secLeft - pad;
      let wL = left + Math.max(plL, inkL + foot);
      let wR = left + Math.min(plR, inkR - foot);
      if (wR - wL < 5 * s) wL = wR = left + (plL + plR) / 2;
      return { el, left, tops, minTop, wL, wR, bounceAt: prev?.bounceAt ?? -1, amp: prev?.amp ?? 0, offset: prev?.offset ?? 0 };
    };

    const measureAll = () => {
      const sec = section.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(letters[0]).fontSize);
      if (glyphs.length && sec.width === W && sec.height === H && size === fs) return;
      W = sec.width;
      H = sec.height;
      fs = size;
      s = Math.max(2, Math.round(fs / 46));
      foot = 4 * s;
      baseline = baselineEl.getBoundingClientRect().bottom - sec.top;
      glyphs = letters.map((el, i) => measureGlyph(el, sec.left, glyphs[i]));
      hit.style.width = `${SPRITE_W * s}px`;
      hit.style.height = `${SPRITE_H * s}px`;
      frameKey = '';
      posKey = '';
    };

    const surface = (g: Glyph, cx: number) => {
      const a = Math.max(0, Math.floor(cx - foot - g.left));
      const b = Math.min(g.tops.length - 1, Math.ceil(cx + foot - g.left));
      let m = Infinity;
      for (let c = a; c <= b; c++) if (g.tops[c] < m) m = g.tops[c];
      if (m === Infinity) m = g.minTop;
      return baseline + m + g.offset;
    };

    const resolve = (p: Spot) => {
      const g = glyphs[p.letter];
      const x = g.wL + p.f * (g.wR - g.wL);
      return { x, y: surface(g, x) };
    };

    const land = (i: number, strength: number, now: number) => {
      if (reduce) return;
      const g = glyphs[i];
      g.bounceAt = now;
      g.amp = Math.min(0.05, 0.026 * strength) * fs;
    };

    const applyBounces = (now: number) => {
      for (const g of glyphs) {
        if (g.bounceAt < 0) continue;
        const dt = now - g.bounceAt;
        if (dt > 650) {
          g.bounceAt = -1;
          g.offset = 0;
          g.el.style.transform = '';
        } else {
          g.offset = g.amp * Math.exp(-dt / 140) * Math.sin((2 * Math.PI * dt) / 240);
          g.el.style.transform = `translateY(${g.offset.toFixed(2)}px)`;
        }
      }
    };

    const route = (from: number, to: number): Action[] => {
      const out: Action[] = [];
      const step = to > from ? 1 : -1;
      const exitF = step > 0 ? 1 : 0;
      const entryF = step > 0 ? 0 : 1;
      for (let i = from; i !== to; i += step) {
        out.push({ kind: 'run', to: exitF });
        out.push({ kind: 'hop', to: { letter: i + step, f: entryF }, extra: 9, strength: 1 });
        out.push({ kind: 'pose', frame: 'idle', dur: 70 });
      }
      return out;
    };

    const idleActions = (): Action[] => {
      let k: IdleKind;
      do k = IDLE_POOL[Math.floor(Math.random() * IDLE_POOL.length)];
      while (k === lastIdle);
      lastIdle = k;
      const hop: Action = { kind: 'hop', to: null, extra: 7, strength: 0.5 };
      switch (k) {
        case 'look':
          return [{ kind: 'pose', frame: 'idle', dur: 1500, dir: -1 }, { kind: 'pose', frame: 'idle', dur: 0, dir: 1 }];
        case 'tap':
          return [{ kind: 'tap', dur: 1700 }];
        case 'sit':
          return [{ kind: 'pose', frame: 'sit', dur: 4200 }];
        case 'hop':
          return [hop];
        case 'hop2':
          return [hop, { kind: 'pose', frame: 'idle', dur: 90 }, { ...hop }];
      }
    };

    const finish = (now: number) => {
      cur = null;
      if (queue.length === 0) nextIdle = now + rand(2400, 5200);
    };

    const begin = (a: Action, now: number) => {
      cur = a;
      curStart = now;
      if (a.kind !== 'call') visible = true;
      if (a.kind === 'pose' && a.dir) dir = a.dir;
      if (a.kind === 'run') {
        runFrom = spot.f;
        if (a.to !== spot.f) dir = a.to > spot.f ? 1 : -1;
      }
      if (a.kind === 'hop') {
        hopFrom = spot;
        const p0 = resolve(hopFrom);
        const p1 = resolve(a.to ?? hopFrom);
        const dx = p1.x - p0.x;
        if (Math.abs(dx) > 1) dir = dx > 0 ? 1 : -1;
        curDur = a.dur ?? clamp(280 + Math.abs(dx) * 1.1, 300, 560);
      }
    };

    const advance = (now: number) => {
      const a = cur;
      if (!a) return;
      const t = now - curStart;
      switch (a.kind) {
        case 'fall': {
          const p = resolve(a.to);
          const u = Math.min(1, t / 300);
          const y = p.y * u * u;
          frame = 'jump';
          if (u >= 1) {
            spot = a.to;
            pos = p;
            land(a.to.letter, a.strength, now);
            finish(now);
          } else pos = { x: p.x, y };
          break;
        }
        case 'hop': {
          const to = a.to ?? hopFrom;
          const p0 = resolve(hopFrom);
          const p1 = resolve(to);
          const u = Math.min(1, t / curDur);
          const lift = a.extra * s + Math.max(0, p0.y - p1.y);
          frame = 'jump';
          pos = { x: p0.x + (p1.x - p0.x) * u, y: p0.y + (p1.y - p0.y) * u - lift * 4 * u * (1 - u) };
          if (u >= 1) {
            spot = to;
            pos = p1;
            land(to.letter, a.strength, now);
            finish(now);
          }
          break;
        }
        case 'run': {
          const g = glyphs[spot.letter];
          const dist = Math.abs(a.to - runFrom) * (g.wR - g.wL);
          const dur = (dist / (42 * s)) * 1000;
          const u = dur <= 0 ? 1 : Math.min(1, t / dur);
          const f = runFrom + (a.to - runFrom) * u;
          pos = resolve({ letter: spot.letter, f });
          frame = Math.floor((u * dist) / (4.5 * s)) % 2 ? 'run2' : 'run1';
          if (u >= 1) {
            spot = { letter: spot.letter, f: a.to };
            finish(now);
          }
          break;
        }
        case 'pose':
          frame = a.frame;
          pos = resolve(spot);
          if (t >= a.dur) finish(now);
          break;
        case 'tap':
          frame = Math.floor(t / 170) % 2 ? 'tap' : 'idle';
          pos = resolve(spot);
          if (t >= a.dur) finish(now);
          break;
        case 'call':
          a.fn();
          finish(now);
          break;
      }
    };

    const step = (now: number) => {
      for (let guard = 0; guard < 8; guard++) {
        if (!cur) {
          const nextAction = queue.shift();
          if (nextAction) begin(nextAction, now);
          else if (arrived && !reduce && now >= nextIdle) {
            queue = idleActions();
            begin(queue.shift()!, now);
          } else break;
        }
        advance(now);
        if (cur) break;
      }
      if (!cur) {
        frame = 'idle';
        pos = resolve(spot);
      }
    };

    const draw = () => {
      if (!visible) return;
      const left = Math.round(pos.x - (SPRITE_W * s) / 2);
      const top = Math.round(pos.y - SPRITE_H * s);
      const fk = `${frame}|${dir}`;
      if (fk !== frameKey) {
        frameKey = fk;
        ctx.setTransform(dir, 0, 0, 1, dir < 0 ? SPRITE_W : 0, 0);
        ctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
        drawPose(ctx, frame, 0, 0, 1);
      }
      const pk = `${left}|${top}`;
      if (pk !== posKey) {
        if (!posKey) hit.style.visibility = 'visible';
        posKey = pk;
        hit.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      }
    };

    const resting = () => {
      if (cur || queue.length || !arrived) return false;
      for (const g of glyphs) if (g.bounceAt >= 0) return false;
      return true;
    };

    const kick = () => {
      clearTimeout(sleepTimer);
      sleepTimer = 0;
      if (!raf && inView && !disposed) raf = requestAnimationFrame(loop);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      applyBounces(now);
      step(now);
      draw();
      if (resting()) {
        cancelAnimationFrame(raf);
        raf = 0;
        if (!reduce) sleepTimer = window.setTimeout(kick, Math.max(0, nextIdle - now));
      }
    };

    const start = () => {
      if (inView || disposed) return;
      inView = true;
      if (pausedAt) {
        const shift = performance.now() - pausedAt;
        curStart += shift;
        nextIdle += shift;
        for (const g of glyphs) if (g.bounceAt >= 0) g.bounceAt += shift;
        pausedAt = 0;
      }
      kick();
    };

    const stop = () => {
      if (!inView) return;
      inView = false;
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(sleepTimer);
      sleepTimer = 0;
      pausedAt = performance.now();
    };

    const markArrived = () => {
      arrived = true;
      if (!reduce) hit.style.pointerEvents = 'auto';
    };

    clickRef.current = () => {
      if (!arrived || busy) return;
      if (cur && (cur.kind === 'run' || cur.kind === 'hop' || cur.kind === 'fall')) return;
      cur = null;
      busy = true;
      const done: Action = { kind: 'call', fn: () => { busy = false; } };
      if (clicks++ % 2 === 0) {
        queue = [...route(spot.letter, 0), { kind: 'pose', frame: 'idle', dur: 350, dir: 1 }, ...route(0, last), done];
      } else {
        queue = [{ kind: 'hop', to: null, extra: 26, dur: 640, strength: 1.8 }, done];
      }
      kick();
    };

    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
    const ro = new ResizeObserver(() => {
      if (!glyphs.length) return;
      measureAll();
      kick();
    });

    canvas.width = SPRITE_W;
    canvas.height = SPRITE_H;

    document.fonts.ready.then(() => {
      if (disposed) return;
      measureAll();
      ro.observe(section);
      if (reduce) {
        spot = { letter: last, f: 0.5 };
        visible = true;
        markArrived();
        touchdownRef.current?.();
      } else {
        queue = [
          { kind: 'fall', to: { letter: 0, f: 0.5 }, strength: 1.4 },
          { kind: 'call', fn: () => touchdownRef.current?.() },
          { kind: 'pose', frame: 'idle', dur: 260 },
          ...route(0, last),
          { kind: 'call', fn: markArrived },
          { kind: 'pose', frame: 'idle', dur: 900 },
          { kind: 'pose', frame: 'idle', dur: 1300, dir: -1 },
          { kind: 'pose', frame: 'idle', dur: 0, dir: 1 },
        ];
      }
      startTimer = window.setTimeout(() => io.observe(section), 60);
    });

    return () => {
      disposed = true;
      clearTimeout(startTimer);
      clearTimeout(sleepTimer);
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      clickRef.current = () => {};
      for (const el of letters) el.style.transform = '';
    };
  }, [ready, sectionRef, letterRefs, baselineRef]);

  return (
    <button
      ref={hitRef}
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={() => clickRef.current()}
      className="absolute left-0 top-0 cursor-pointer border-0 bg-transparent p-0"
      style={{ visibility: 'hidden', pointerEvents: 'none', zIndex: 2, WebkitTapHighlightColor: 'transparent' }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" style={{ imageRendering: 'pixelated' }} />
    </button>
  );
}
