import { useEffect, useRef } from 'react';

/*
 * Twilight pixel landscape behind the hero: the knight's castle on a hill,
 * a lake reflecting the sunset, fireflies, drifting clouds and the odd flock
 * of birds. Everything is drawn into a small low-res buffer and scaled up
 * with smoothing off, so it stays crisp and cheap. Layers shift slightly with
 * the cursor for depth. Pauses off screen; one still frame for reduced motion.
 */

type RGB = [number, number, number];

const TAU = Math.PI * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const SKY = ['#1a1d48', '#22265b', '#2d2d69', '#3b3475', '#503b80', '#693e85', '#844786', '#a05384', '#bb617e', '#d27476', '#e38b6f', '#efa56f', '#f5bd78', '#f8d08a'];
const GLOW: RGB = [255, 222, 160];

const C = {
  sun: '#ffe8b0',
  sunRim: '#ffd48e',
  far: '#6d5590',
  farLit: '#9474a6',
  mid: '#463a73',
  midLit: '#5d4b86',
  midTree: '#3b3068',
  midTreeLit: '#4f4080',
  near: '#1f1a42',
  nearLit: '#2e2858',
  pine: '#18153a',
  pineLit: '#2a2453',
  flag: '#e0505a',
  flagLit: '#f27a72',
  flagDark: '#b33a4c',
  pole: '#2a2350',
  windows: ['#ffd27f', '#ffc467', '#ffe09e'],
  cloudTop: '#8e5d93',
  cloudMid: '#bf7896',
  cloudLit: '#f0a487',
  bird: '#2a2350',
};

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const bayer = (x: number, y: number) => BAYER[((y & 3) << 2) | (x & 3)];

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function surface(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// Castle sprite (31×30 art px): two towers, curtain wall and a central keep,
// lit from the left where the sun sets. Windows and the flag are drawn per frame.
const CASTLE_W = 31;
const CASTLE_H = 30;
const CASTLE_MID = 15;
const CASTLE_COLORS: Record<string, string> = {
  S: '#3b3268', // stone
  D: '#2a2350', // faces turned away from the sun
  L: '#a1739a', // warm rim light from the sunset
  T: '#4d4282', // top edges catching the sky
  B: '#322a5b', // brick seams
  G: '#110d26', // gate
  P: '#2a2350', // portcullis
};
const CASTLE = (() => {
  const g = Array.from({ length: CASTLE_H }, () => Array<string>(CASTLE_W).fill('.'));
  const fill = (x0: number, y0: number, w: number, h: number, ch: string) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (y >= 0 && y < CASTLE_H && x >= 0 && x < CASTLE_W) g[y][x] = ch;
  };
  fill(0, 7, 7, CASTLE_H - 7, 'S'); // left tower
  fill(24, 7, 7, CASTLE_H - 7, 'S'); // right tower
  fill(7, 14, 17, CASTLE_H - 14, 'S'); // curtain wall
  fill(12, 1, 7, CASTLE_H - 1, 'S'); // keep
  for (const x of [0, 2, 4, 6, 24, 26, 28, 30]) fill(x, 6, 1, 1, 'S');
  for (const x of [8, 10, 20, 22]) fill(x, 13, 1, 1, 'S');
  for (const x of [12, 14, 16, 18]) fill(x, 0, 1, 1, 'S');
  for (let y = 0; y < CASTLE_H; y++)
    for (let x = 0; x < CASTLE_W; x++) if (g[y][x] === 'S' && y % 4 === 2 && (x + (Math.floor(y / 4) % 2) * 2) % 4 === 0) g[y][x] = 'B';
  fill(5, 7, 2, 7, 'D');
  fill(29, 7, 2, CASTLE_H - 7, 'D');
  fill(17, 1, 2, 13, 'D');
  fill(13, 23, 5, 7, 'G');
  fill(14, 22, 3, 1, 'G');
  for (const x of [14, 16]) fill(x, 24, 1, 6, 'P');
  fill(13, 26, 5, 1, 'P');
  const out = g.map(row => row.slice());
  for (let y = 0; y < CASTLE_H; y++) {
    for (let x = 0; x < CASTLE_W; x++) {
      const ch = g[y][x];
      if (ch === '.' || ch === 'G' || ch === 'P') continue;
      if (x === 0 || g[y][x - 1] === '.') out[y][x] = 'L';
      else if ((y === 0 || g[y - 1][x] === '.') && ch !== 'D') out[y][x] = 'T';
    }
  }
  return out;
})();
const CASTLE_WINDOWS = [
  [3, 10],
  [3, 18],
  [27, 10],
  [27, 18],
  [15, 4],
  [9, 18],
  [21, 18],
];

type Cloud = { c: HTMLCanvasElement; x: number; y: number; v: number; w: number };
type Scene = {
  lw: number;
  lh: number;
  M: number;
  horizon: number;
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  near: HTMLCanvasElement;
  sun: { x: number; y: number; r: number };
  stars: { x: number; y: number; ph: number; w: number; big: boolean }[];
  windows: { x: number; y: number; ph: number; w: number }[];
  flag: { x: number; y: number };
  clouds: Cloud[];
  flies: { x: number; y: number; ph: number; ph2: number; w: number }[];
};

function makeCloud(r: () => number, scale: number): HTMLCanvasElement {
  const w = Math.round((16 + r() * 30) * scale);
  const h = 3 + Math.floor(r() * 4);
  const { c, g } = surface(w, h);
  const bumps = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ x: 2 + r() * (w - 4), rr: 1.5 + r() * (h - 1) }));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let inside = y >= h - 2 && x >= 1 && x <= w - 2;
      for (const b of bumps) if ((x - b.x) ** 2 + ((y - (h - 2)) * 1.4) ** 2 <= b.rr * b.rr) inside = true;
      if (!inside) continue;
      const up = h - 1 - y;
      g.fillStyle =
        up === 0 ? C.cloudLit : up === 1 ? (bayer(x, y) > 0.5 ? C.cloudLit : C.cloudMid) : up === 2 ? C.cloudMid : bayer(x, y) > 0.7 ? C.cloudMid : C.cloudTop;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function pine(g: CanvasRenderingContext2D, x: number, base: number, h: number, litDir: 1 | -1) {
  g.fillStyle = C.pine;
  g.fillRect(x, base - 2, 1, 2);
  const tiers = Math.max(2, Math.round(h / 7));
  const step = (h - 2) / (tiers + 0.6);
  for (let k = 0; k < tiers; k++) {
    const top = base - h + Math.round(k * step);
    const th = Math.round(step * 1.6);
    for (let j = 0; j < th; j++) {
      const y = top + j;
      if (y >= base - 1) break;
      const hw = Math.round(0.6 + (j / th) * (1.6 + k * 1.25));
      g.fillStyle = C.pine;
      g.fillRect(x - hw, y, hw * 2 + 1, 1);
      g.fillStyle = C.pineLit;
      g.fillRect(litDir > 0 ? x + hw : x - hw, y, 1, 1);
    }
  }
}

function build(lw: number, lh: number): Scene {
  const r = rng(20261128);
  const portrait = lh > lw * 0.9;
  const M = 10;
  const LW = lw + M * 2;
  const horizon = Math.round(lh * (portrait ? 0.5 : 0.62));
  const sunX = Math.round(lw * (portrait ? 0.4 : 0.6));
  const sunR = clamp(Math.round(Math.min(lw, lh) * 0.085), 7, 18);
  const sunY = horizon - Math.round(horizon * 0.2);

  // sky: dithered bands with a dithered glow around the sun
  const { c: sky, g: sg } = surface(lw, horizon);
  const img = sg.createImageData(lw, horizon);
  const cols = SKY.map(hex);
  const n = cols.length;
  const glowR = sunR * 5;
  for (let y = 0; y < horizon; y++) {
    const t = Math.pow(y / Math.max(1, horizon - 1), 1.15) * (n - 1);
    const i = Math.floor(t);
    const f = t - i;
    for (let x = 0; x < lw; x++) {
      const th = bayer(x, y);
      // solid bands, dithered only across the last 40% of each band
      let c = cols[f > 0.6 && (f - 0.6) / 0.4 > th ? Math.min(i + 1, n - 1) : i];
      // glow as three solid rings around the sun, again dithered only at ring edges
      const q = Math.max(0, 1 - Math.hypot(x - sunX, y - sunY) / glowR) ** 1.3 * 3;
      let ring = Math.floor(q);
      if (ring < 3 && q - ring > 0.7 && (q - ring - 0.7) / 0.3 > th) ring++;
      if (ring > 0) c = mix(c, GLOW, ring * 0.13);
      const o = (y * lw + x) * 4;
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  }
  sg.putImageData(img, 0, 0);
  for (let dy = -sunR; dy <= sunR; dy++) {
    for (let dx = -sunR; dx <= sunR; dx++) {
      const d2 = dx * dx + dy * dy;
      if (d2 > sunR * sunR + sunR * 0.8) continue;
      sg.fillStyle = d2 >= (sunR - 1.2) ** 2 ? C.sunRim : C.sun;
      sg.fillRect(sunX + dx, sunY + dy, 1, 1);
    }
  }

  // a column is lit when the ground next to it, on the sun's side, is lower
  const litCol = (hAt: (x: number) => number, x: number) => {
    const toward = x - M < sunX ? 1 : -1;
    return hAt(x + toward) < hAt(x);
  };

  const castleX = M + Math.round(lw * (portrait ? 0.74 : 0.8));

  // far mountains, with a valley where the sun sets and a dip behind the castle
  const { c: far, g: fg } = surface(LW, horizon);
  const hf = (x: number) => {
    const u = x / LW;
    let h =
      0.2 +
      0.09 * Math.sin(TAU * 1.3 * u + 0.5) +
      0.06 * Math.sin(TAU * 3.2 * u + 1.7) +
      0.035 * Math.sin(TAU * 7.1 * u + 0.2) +
      0.16 * Math.pow(1 - Math.abs(Math.sin(Math.PI * 2.4 * u + 0.35)), 3);
    h -= 0.12 * Math.exp(-(((x - M - sunX) / (lw * 0.09)) ** 2));
    h -= 0.07 * Math.exp(-(((x - castleX) / (lw * 0.06)) ** 2));
    return Math.max(2, Math.round(h * horizon));
  };
  for (let x = 0; x < LW; x++) {
    const h = hf(x);
    fg.fillStyle = C.far;
    fg.fillRect(x, horizon - h, 1, h);
    if (litCol(hf, x)) {
      fg.fillStyle = C.farLit;
      fg.fillRect(x, horizon - h, 1, 2);
    }
  }

  // mid hills, small trees, and the castle on a flat hilltop
  const half = Math.ceil(CASTLE_W / 2) + 2;
  const plateau = Math.max(8, Math.round(horizon * 0.12));
  const { c: mid, g: mg } = surface(LW, horizon);
  const hm = (x: number) => {
    const u = x / LW;
    const base = (0.07 + 0.035 * Math.sin(TAU * 1.7 * u + 2.2) + 0.025 * Math.sin(TAU * 4.3 * u + 0.4)) * horizon;
    const dx = Math.abs(x - castleX);
    const hill = dx <= half ? plateau : plateau * Math.exp(-(((dx - half) / (lw * 0.05)) ** 2));
    return Math.max(1, Math.round(Math.max(base, hill)));
  };
  for (let x = 0; x < LW; x++) {
    const h = hm(x);
    mg.fillStyle = C.mid;
    mg.fillRect(x, horizon - h, 1, h);
    if (litCol(hm, x)) {
      mg.fillStyle = C.midLit;
      mg.fillRect(x, horizon - h, 1, 1);
    }
  }
  const treeCount = Math.round(lw / 14);
  for (let k = 0; k < treeCount; k++) {
    const x = Math.round(M + r() * lw);
    if (Math.abs(x - castleX) < half + 6) continue;
    const base = horizon - hm(x) + 1;
    const s = 1 + Math.floor(r() * 2);
    mg.fillStyle = C.mid;
    mg.fillRect(x, base - 2, 1, 2);
    mg.fillStyle = C.midTree;
    for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) if (dx * dx + dy * dy <= s * s + s) mg.fillRect(x + dx, base - 2 - s + dy, 1, 1);
    mg.fillStyle = C.midTreeLit;
    mg.fillRect(x + (x - M < sunX ? s : -s), base - 2 - s, 1, 1);
  }

  const cLeft = castleX - CASTLE_MID;
  const cTop = horizon - plateau - CASTLE_H + 1;
  for (let y = 0; y < CASTLE_H; y++) {
    for (let x = 0; x < CASTLE_W; x++) {
      const color = CASTLE_COLORS[CASTLE[y][x]];
      if (!color) continue;
      mg.fillStyle = color;
      mg.fillRect(cLeft + x, cTop + y, 1, 1);
    }
  }
  mg.fillStyle = C.pole;
  mg.fillRect(cLeft + CASTLE_MID, cTop - 6, 1, 6);
  const windows = CASTLE_WINDOWS.map(([x, y]) => ({ x: cLeft + x, y: cTop + y, ph: r() * TAU, w: 1.5 + r() * 3 }));
  const flag = { x: cLeft + CASTLE_MID + 1, y: cTop - 6 };

  // near shore and pines framing both edges
  const { c: near, g: ng } = surface(LW, lh);
  const shore = (x: number) => lh - Math.round(lh * 0.05 + 2 * Math.sin(x * 0.07) + 1.5 * Math.sin(x * 0.19 + 1));
  for (let x = 0; x < LW; x++) {
    const y = shore(x);
    ng.fillStyle = C.near;
    ng.fillRect(x, y, 1, lh - y);
    ng.fillStyle = C.nearLit;
    ng.fillRect(x, y, 1, 1);
    if (r() < 0.22) {
      const rh = 1 + Math.floor(r() * 3);
      ng.fillStyle = r() < 0.5 ? C.nearLit : C.near;
      ng.fillRect(x, y - rh, 1, rh);
    }
  }
  const pineMax = portrait ? 0.26 : 0.38;
  const pineMin = portrait ? 0.12 : 0.18;
  const clusters: [number, number, 1 | -1][] = [
    [M - 6, M + Math.round(lw * (portrait ? 0.2 : 0.16)), 1],
    [M + Math.round(lw * (portrait ? 0.82 : 0.87)), LW + 6, -1],
  ];
  for (const [a, b, dir] of clusters) {
    const trees: { x: number; h: number }[] = [];
    for (let x = a; x <= b; x += 4 + Math.floor(r() * 5)) {
      const edge = dir > 0 ? 1 - (x - a) / Math.max(1, b - a) : (x - a) / Math.max(1, b - a);
      trees.push({ x, h: Math.round(lh * (pineMin + (pineMax - pineMin) * edge * (0.7 + r() * 0.3))) });
    }
    trees.sort((p, q) => q.h - p.h);
    for (const t of trees) pine(ng, t.x, shore(t.x) + 1, t.h, dir);
  }

  const cloudScale = Math.sqrt(lw / 300);
  const clouds: Cloud[] = Array.from({ length: Math.round(lw / 55) + 2 }, () => {
    const c = makeCloud(r, cloudScale);
    return { c, w: c.width, x: r() * (lw + 40) - 20, y: Math.round(horizon * (0.1 + r() * 0.45)), v: 1.2 + r() * 2 };
  });

  const stars = Array.from({ length: Math.round((lw * horizon) / 260) }, () => ({
    x: Math.floor(r() * lw),
    y: Math.floor(r() * horizon * 0.5),
    ph: r() * TAU,
    w: 0.6 + r() * 2.2,
    big: r() < 0.08,
  }));

  const flies = Array.from({ length: portrait ? 8 : 14 }, () => ({
    x: r() * lw,
    y: horizon + 3 + r() * Math.max(1, lh - horizon - 6),
    ph: r() * TAU,
    ph2: r() * TAU,
    w: 0.7 + r() * 1.4,
  }));

  return { lw, lh, M, horizon, sky, far, mid, near, sun: { x: sunX, y: sunY, r: sunR }, stars, windows, flag, clouds, flies };
}

type Bird = { x: number; y: number; ph: number };
type Flock = { dir: 1 | -1; v: number; birds: Bird[] };

export default function PixelScene({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;

    let S: Scene | null = null;
    // The art is built at low res (1 unit = P screen px), but the canvas is
    // backed at screen res and drawn through a scale(P) transform with
    // smoothing off. Pixels stay crisp, yet parallax layers can move by
    // single screen pixels instead of jumping a whole art pixel at a time.
    const buf = { c: canvas, g: ctx };
    let refl = surface(1, 1);
    let P = 4;
    let t = 3;
    let raf = 0;
    let last = 0;
    let inView = false;
    let disposed = false;
    let flocks: Flock[] = [];
    let nextFlock = 2.5;
    const ptr = { target: 0, x: 0 };

    const resize = () => {
      // layout size, unaffected by the card's entrance-animation scale
      const W = host.clientWidth;
      const H = host.clientHeight;
      if (!W || !H) return;
      P = W < 500 ? 3 : clamp(Math.round(H / 160), 3, 5);
      const lw = Math.ceil(W / P);
      const lh = Math.ceil(H / P);
      canvas.style.width = `${lw * P}px`;
      canvas.style.height = `${lh * P}px`;
      if (!S || S.lw !== lw || S.lh !== lh) {
        S = build(lw, lh);
        flocks = [];
      }
      if (canvas.width !== lw * P || canvas.height !== lh * P) {
        canvas.width = lw * P;
        canvas.height = lh * P;
        refl = surface(lw * P, lh * P);
      }
      ctx.setTransform(P, 0, 0, P, 0, 0);
      ctx.imageSmoothingEnabled = false;
      render();
    };

    const spawnFlock = (sc: Scene) => {
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const y0 = Math.round(sc.horizon * (0.22 + Math.random() * 0.26));
      const x0 = dir > 0 ? -8 : sc.lw + 8;
      const count = 2 + Math.floor(Math.random() * 3);
      flocks.push({
        dir,
        v: 9 + Math.random() * 4,
        birds: Array.from({ length: count }, (_, i) => {
          const rank = Math.ceil(i / 2);
          return { x: x0 - dir * rank * 6, y: y0 + (i % 2 ? 1 : -1) * rank * 3, ph: Math.random() };
        }),
      });
    };

    const update = (dt: number) => {
      if (!S) return;
      t += dt;
      ptr.x += (ptr.target - ptr.x) * Math.min(1, dt * 3);
      for (const c of S.clouds) {
        c.x += c.v * dt;
        if (c.x > S.lw + 6) c.x = -c.w - 6;
      }
      if (t >= nextFlock) {
        spawnFlock(S);
        nextFlock = t + 7 + Math.random() * 9;
      }
      for (const f of flocks) for (const b of f.birds) b.x += f.dir * f.v * dt;
      flocks = flocks.filter(f => f.birds.some(b => b.x > -12 && b.x < S!.lw + 12));
    };

    const render = () => {
      if (!S) return;
      const { lw, lh, M, horizon, sun } = S;
      const b = buf.g;
      const px = ptr.x;
      // snap to whole screen pixels (1/P of an art pixel)
      const snap = (v: number) => Math.round(v * P) / P;

      b.clearRect(0, 0, lw, lh);
      b.drawImage(S.sky, 0, 0);

      for (const s of S.stars) {
        const a = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.w + s.ph)) ** 2) * (1 - s.y / (horizon * 0.55));
        b.fillStyle = `rgba(255,243,222,${a})`;
        b.fillRect(s.x, s.y, 1, 1);
        if (s.big) {
          b.fillStyle = `rgba(255,243,222,${a * 0.4})`;
          b.fillRect(s.x - 1, s.y, 1, 1);
          b.fillRect(s.x + 1, s.y, 1, 1);
          b.fillRect(s.x, s.y - 1, 1, 1);
          b.fillRect(s.x, s.y + 1, 1, 1);
        }
      }

      for (const c of S.clouds) b.drawImage(c.c, snap(c.x - px), c.y);

      b.drawImage(S.far, snap(-M - px * 2), 0);
      const midOff = snap(-M - px * 4);
      b.drawImage(S.mid, midOff, 0);

      for (const w of S.windows) {
        const k = 0.5 + 0.5 * Math.sin(t * w.w + w.ph);
        b.fillStyle = C.windows[k > 0.66 ? 2 : k > 0.33 ? 0 : 1];
        b.fillRect(w.x + midOff, w.y, 1, 2);
      }
      // pennant: three rows deep near the pole, tapering to a point
      for (let i = 0; i < 5; i++) {
        const dy = Math.round(Math.sin(t * 5 - i * 0.9) * 0.6);
        for (const row of i < 3 ? [0, 1, 2] : [1]) {
          b.fillStyle = row === 0 ? C.flagLit : row === 2 ? C.flagDark : C.flag;
          b.fillRect(S.flag.x + midOff + i, S.flag.y + row + dy, 1, 1);
        }
      }

      b.fillStyle = C.bird;
      for (const f of flocks) {
        for (const bird of f.birds) {
          const x = Math.round(bird.x);
          const y = bird.y;
          if ((t * 5 + bird.ph * 2) % 2 < 1) {
            b.fillRect(x - 2, y, 1, 1);
            b.fillRect(x + 2, y, 1, 1);
            b.fillRect(x - 1, y + 1, 1, 1);
            b.fillRect(x + 1, y + 1, 1, 1);
            b.fillRect(x, y + 2, 1, 1);
          } else {
            b.fillRect(x, y + 1, 1, 1);
            b.fillRect(x - 1, y + 1, 1, 1);
            b.fillRect(x + 1, y + 1, 1, 1);
            b.fillRect(x - 2, y + 2, 1, 1);
            b.fillRect(x + 2, y + 2, 1, 1);
          }
        }
      }

      // lake: mirrored, rippling copy of everything above the horizon
      refl.g.clearRect(0, 0, refl.c.width, refl.c.height);
      refl.g.drawImage(buf.c, 0, 0);
      const lakeH = lh - horizon;
      for (let row = 0; row < lakeH; row++) {
        const src = horizon - 1 - Math.floor(row * 0.9);
        if (src < 0) break;
        const off = Math.round(Math.sin(t * 1.4 + row * 0.85) * (0.6 + (row / lakeH) * 1.8));
        b.drawImage(refl.c, 0, src * P, lw * P, P, off - 2, horizon + row, lw + 4, 1);
      }
      const lake = b.createLinearGradient(0, horizon, 0, lh);
      lake.addColorStop(0, 'rgba(24,18,58,0.28)');
      lake.addColorStop(1, 'rgba(14,10,38,0.62)');
      b.fillStyle = lake;
      b.fillRect(0, horizon, lw, lakeH);
      b.fillStyle = 'rgba(255,214,150,0.28)';
      b.fillRect(0, horizon, lw, 1);
      b.fillStyle = 'rgba(255,226,170,0.7)';
      b.fillRect(sun.x - sun.r * 2, horizon, sun.r * 4, 1);
      for (let row = 2; row < lakeH * 0.8; row += 2) {
        const k = 1 - row / (lakeH * 0.8);
        if (Math.sin(t * 2.1 + row * 1.9) < 0.15) continue;
        const w = Math.max(1, Math.round(k * sun.r * 1.1 + Math.sin(t * 1.3 + row) * 1.5));
        b.fillStyle = `rgba(255,228,170,${0.25 + 0.6 * k})`;
        b.fillRect(Math.round(sun.x - w / 2 + Math.sin(t * 1.1 + row * 0.7)), horizon + row, w, 1);
      }

      b.drawImage(S.near, snap(-M - px * 8), 0);

      for (const f of S.flies) {
        const glow = Math.max(0, Math.sin(t * f.w + f.ph)) ** 3;
        if (glow < 0.05) continue;
        const x = Math.round(f.x + Math.sin(t * 0.3 + f.ph2) * 6);
        const y = Math.round(f.y + Math.sin(t * 0.5 + f.ph) * 3);
        b.fillStyle = `rgba(243,255,158,${glow})`;
        b.fillRect(x, y, 1, 1);
        b.fillStyle = `rgba(243,255,158,${glow * 0.3})`;
        b.fillRect(x - 1, y, 1, 1);
        b.fillRect(x + 1, y, 1, 1);
        b.fillRect(x, y - 1, 1, 1);
        b.fillRect(x, y + 1, 1, 1);
      }

    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (last && now - last < 15) return; // cap ~60fps so parallax glides on high-refresh screens
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033;
      last = now;
      update(dt);
      render();
    };

    const play = () => {
      if (reduce || raf || disposed || !inView || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      ptr.target = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    };
    const onLeave = () => { ptr.target = 0; };
    const onVis = () => (document.hidden ? pause() : play());

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) play();
      else pause();
    });
    io.observe(canvas);
    if (fine && !reduce) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
    }
    document.addEventListener('visibilitychange', onVis);
    resize();

    return () => {
      disposed = true;
      pause();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={`block ${className}`} style={{ imageRendering: 'pixelated' }} />;
}
