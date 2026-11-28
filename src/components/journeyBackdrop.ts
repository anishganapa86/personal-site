type Strip = { key: string; c: HTMLCanvasElement; night?: HTMLCanvasElement; top: number; x0: number };

const strips: Record<string, Strip | undefined> = {};

const mod = (a: number, m: number) => ((a % m) + m) % m;
const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const rng = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

function surface(w: number, h: number, dpr: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function cached(name: string, key: string, build: () => Omit<Strip, 'key'>) {
  const hit = strips[name];
  if (hit && hit.key === key) return hit;
  const made = { key, ...build() };
  strips[name] = made;
  return made;
}

function nightOf(S: Strip) {
  if (!S.night) {
    const n = document.createElement('canvas');
    n.width = S.c.width;
    n.height = S.c.height;
    const g = n.getContext('2d')!;
    g.drawImage(S.c, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(52,28,88,0.42)';
    g.fillRect(0, 0, n.width, n.height);
    S.night = n;
  }
  return S.night;
}

function mountains(P: number, bandH: number, mobile: boolean, dpr: number) {
  const { c, g } = surface(P, bandH, dpr);
  const col = mobile ? 3 : 4;
  const tau = Math.PI * 2;
  const hAt = (x: number) =>
    bandH *
    (0.3 +
      0.13 * Math.sin((tau * 2 * x) / P + 0.7) +
      0.07 * Math.sin((tau * 5 * x) / P + 2.1) +
      0.26 * Math.pow(1 - Math.abs(Math.sin((Math.PI * 7 * x) / P + 0.4)), 2.4) +
      0.05 * Math.sin((tau * 13 * x) / P + 1.3));
  for (let x = 0; x < P; x += col) {
    const h = Math.round(hAt(x) / col) * col;
    const shadow = hAt(x + col * 3) > h;
    g.fillStyle = shadow ? '#a7bfe3' : '#93aed8';
    g.fillRect(x, bandH - h, col, h);
    g.fillStyle = shadow ? '#bed1ec' : '#a3bbe0';
    g.fillRect(x, bandH - h, col, col);
  }
  return c;
}

function roundTree(g: CanvasRenderingContext2D, x: number, base: number, u: number, size: number, dark: string, mid: string, light: string, trunkH: number) {
  g.fillStyle = '#6b4a2e';
  g.fillRect(x - u, base - trunkH, u * 2, trunkH);
  const cy = base - trunkH - size * u * 0.6;
  const blob = (bx: number, by: number, r: number, col: string) => {
    g.fillStyle = col;
    for (let yy = -r; yy <= r; yy++) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
      g.fillRect(Math.round(bx - half * u), Math.round(by + yy * u), half * u * 2, u);
    }
  };
  blob(x, cy, size, dark);
  blob(x - size * u * 0.35, cy - size * u * 0.3, Math.round(size * 0.7), mid);
  blob(x - size * u * 0.5, cy - size * u * 0.5, Math.max(1, Math.round(size * 0.35)), light);
}

function redMesa(g: CanvasRenderingContext2D, x: number, w: number, h: number, bandH: number, u: number, lean: number) {
  const strata = ['#c58052', '#bb774b', '#cb875a', '#b37049', '#c88457', '#b9744a'];
  const thick = [2, 3, 1, 4, 2, 1, 3, 2];
  const top = bandH - h;
  for (let y = top; y < bandH; y += u) {
    const k = (y - top) / h;
    const flare = Math.round((k * k * lean * 2.2) / u) * u;
    const x0 = Math.round(x + lean - flare);
    const x1 = Math.round(x + w - lean + flare);
    const row = Math.round((y - top) / u);
    let acc = 0;
    let band = 0;
    while (acc + thick[band % thick.length] <= row) acc += thick[band++ % thick.length];
    g.fillStyle = strata[band % strata.length];
    g.fillRect(x0, y, x1 - x0, u);
    g.fillStyle = '#9a5a39';
    g.fillRect(x1 - Math.round((x1 - x0) * 0.22), y, Math.round((x1 - x0) * 0.22), u);
    g.fillStyle = '#d99a6c';
    g.fillRect(x0, y, u, u);
  }
  g.fillStyle = '#e3a87b';
  g.fillRect(Math.round(x + lean), top, Math.round(w - lean * 2), u);
  g.fillStyle = '#8f5233';
  g.fillRect(Math.round(x + lean), top + u, Math.round(w - lean * 2), u);
}

function dune(g: CanvasRenderingContext2D, i: number, h: number, bandH: number, u: number, rising: boolean, base: string, lit: string, shade: string, crest: string) {
  g.fillStyle = rising ? lit : shade;
  g.fillRect(i, bandH - h, u, h);
  g.fillStyle = base;
  g.fillRect(i, bandH - h + u * 2, u, Math.max(0, h - u * 2));
  g.fillStyle = crest;
  g.fillRect(i, bandH - h, u, u);
}

function butte(g: CanvasRenderingContext2D, x: number, w: number, h: number, bandH: number, u: number) {
  const top = bandH - h;
  const strata = ['#c97e4c', '#bf7446', '#d08a57', '#b86d41'];
  for (let y = top; y < bandH; y += u) {
    const k = (y - top) / h;
    const flare = k > 0.7 ? Math.round((((k - 0.7) / 0.3) ** 2 * w * 0.45) / u) * u : 0;
    const x0 = x - flare;
    const x1 = x + w + flare;
    g.fillStyle = '#7d4528';
    g.fillRect(x0 - u, y, x1 - x0 + u * 2, u);
    g.fillStyle = strata[Math.floor((y - top) / (u * 3)) % strata.length];
    g.fillRect(x0, y, x1 - x0, u);
    g.fillStyle = '#9c5734';
    g.fillRect(x1 - Math.round((x1 - x0) * 0.3), y, Math.round((x1 - x0) * 0.3), u);
    g.fillStyle = '#e4a172';
    g.fillRect(x0, y, u, u);
  }
  g.fillStyle = '#7d4528';
  g.fillRect(x - u, top - u, w + u * 2, u);
  g.fillStyle = '#eab084';
  g.fillRect(x, top, w, u);
}

function midStrip(len: number, x0: number, bandH: number, mobile: boolean, dpr: number, splitL: number, retL: number) {
  const { c, g } = surface(len, bandH, dpr);
  const r = rng(37);
  const u = mobile ? 3 : 4;
  const greenK = (lx: number) => Math.max(1 - smooth((lx - (splitL - 300)) / 240), smooth((lx - (retL + 40)) / 240));
  const sandK = (lx: number) => smooth((lx - (splitL - 80)) / 240) * (1 - smooth((lx - (retL - 200)) / 240));
  const backH = (lx: number) => bandH * (0.44 + 0.12 * Math.sin(lx * 0.0031 + 0.5) + 0.07 * Math.sin(lx * 0.0093 + 2));
  const frontH = (lx: number) => bandH * (0.24 + 0.08 * Math.sin(lx * 0.0047 + 1.2) + 0.05 * Math.sin(lx * 0.013));
  const duneBack = (lx: number) => bandH * (0.34 + 0.1 * Math.sin(lx * 0.0042 + 0.8) + 0.06 * Math.sin(lx * 0.011 + 2.6));
  const duneFront = (lx: number) => bandH * (0.18 + 0.09 * Math.sin(lx * 0.0058 + 2.2) + 0.04 * Math.sin(lx * 0.017 + 0.4));
  const q = (v: number) => Math.round(v / u) * u;

  for (let i = 0; i < len; i += u) {
    const lx = i + x0;
    const gk = greenK(lx);
    if (gk <= 0) continue;
    const h = q(backH(lx) * gk);
    if (h <= 0) continue;
    g.fillStyle = '#a9d18a';
    g.fillRect(i, bandH - h, u, h);
    g.fillStyle = '#bfdea2';
    g.fillRect(i, bandH - h, u, u);
  }
  for (let i = 0; i < len; i += u) {
    const lx = i + x0;
    const sk = sandK(lx);
    if (sk <= 0) continue;
    const h = q(duneBack(lx) * sk);
    if (h <= 0) continue;
    dune(g, i, h, bandH, u, duneBack(lx + u * 4) > duneBack(lx), '#ecd2a6', '#f4e0bc', '#dfc193', '#f8e9cc');
  }

  let mx = splitL + 60 + r() * 120;
  while (mx < retL - 260) {
    const kind = r();
    if (kind < 0.55) {
      const w = Math.round((mobile ? 90 : 140) + r() * (mobile ? 120 : 200));
      const h = q(bandH * (0.55 + r() * 0.35));
      const lean = Math.round((mobile ? 6 : 10) + r() * (mobile ? 10 : 18));
      redMesa(g, mx - x0, w, h, bandH, u, lean);
      mx += w;
    } else {
      const n = 1 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) {
        const w = q((mobile ? 18 : 28) + r() * (mobile ? 16 : 26));
        const h = q(bandH * (0.6 + r() * 0.35));
        butte(g, Math.round(mx - x0), w, h, bandH, u);
        mx += w + (mobile ? 14 : 24) + r() * 30;
      }
    }
    mx += 90 + r() * (mobile ? 160 : 300);
  }

  let tx = x0 + 40;
  while (tx < x0 + len) {
    const i = tx - x0;
    if (i > 0 && (tx < splitL - 360 || tx > retL + 320)) roundTree(g, i, bandH - frontH(tx) * greenK(tx) + u * 2, u, 3 + Math.floor(r() * 3), '#4f8a3c', '#64a24a', '#80bb5e', u * 2);
    tx += 60 + r() * 140;
  }

  for (let i = 0; i < len; i += u) {
    const lx = i + x0;
    const gk = greenK(lx);
    if (gk <= 0) continue;
    const h = q(frontH(lx) * gk);
    if (h <= 0) continue;
    g.fillStyle = '#76b354';
    g.fillRect(i, bandH - h, u, h);
    g.fillStyle = '#95cb6c';
    g.fillRect(i, bandH - h, u, u);
  }
  for (let i = 0; i < len; i += u) {
    const lx = i + x0;
    const sk = sandK(lx);
    if (sk <= 0) continue;
    const h = q(duneFront(lx) * sk);
    if (h <= 0) continue;
    dune(g, i, h, bandH, u, duneFront(lx + u * 4) > duneFront(lx), '#e3c088', '#f0d4a0', '#d0a96f', '#f7e2b8');
  }
  return c;
}

function saguaro(g: CanvasRenderingContext2D, x: number, base: number, u: number, r: () => number) {
  const h = Math.round(16 + r() * 10) * u;
  const w = u * 4;
  const body = (bx: number, by: number, bw: number, bh: number) => {
    g.fillStyle = '#2f6a2a';
    g.fillRect(bx - 1, by - 1, bw + 2, bh + 1);
    g.fillStyle = '#4f9a3f';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#6cb555';
    g.fillRect(bx + u, by, u, bh);
    g.fillStyle = '#3a7a2f';
    g.fillRect(bx + bw - u, by, u, bh);
    g.fillStyle = '#4f9a3f';
    g.fillRect(bx + u, by - u, bw - u * 2, u);
  };
  body(x, base - h, w, h);
  const arm = (side: number, at: number, up: number) => {
    const ay = base - h + at;
    const ax = side < 0 ? x - u * 3 : x + w;
    g.fillStyle = '#2f6a2a';
    g.fillRect(ax - 1, ay - 1, u * 3 + 2, u * 3 + 2);
    g.fillStyle = '#4f9a3f';
    g.fillRect(ax, ay, u * 3, u * 3);
    body(side < 0 ? x - u * 4 : x + w + u, ay - up, u * 3, up + u * 3);
  };
  if (r() < 0.85) arm(-1, Math.round(h * (0.35 + r() * 0.2)), Math.round(h * (0.2 + r() * 0.15)));
  if (r() < 0.7) arm(1, Math.round(h * (0.25 + r() * 0.2)), Math.round(h * (0.15 + r() * 0.2)));
  if (r() < 0.4) {
    g.fillStyle = '#f2c4d8';
    g.fillRect(x + u, base - h - u * 2, u, u);
    g.fillRect(x + u * 2, base - h - u * 2, u, u);
  }
}

function barrel(g: CanvasRenderingContext2D, x: number, base: number, u: number) {
  const w = u * 5;
  const h = u * 4;
  g.fillStyle = '#2f6a2a';
  g.fillRect(x - 1, base - h - 1, w + 2, h + 1);
  g.fillRect(x + u - 1, base - h - u - 1, w - u * 2 + 2, u + 1);
  g.fillStyle = '#5aa147';
  g.fillRect(x, base - h, w, h);
  g.fillRect(x + u, base - h - u, w - u * 2, u);
  g.fillStyle = '#3f8034';
  for (let k = 1; k < 5; k += 2) g.fillRect(x + k * u, base - h, Math.max(1, Math.round(u / 2)), h);
  g.fillStyle = '#f2c94c';
  g.fillRect(x + u * 2, base - h - u * 2, u, u);
  g.fillStyle = '#e86a4a';
  g.fillRect(x + u, base - h - u * 2, u, u);
  g.fillRect(x + u * 3, base - h - u * 2, u, u);
}

function skull(g: CanvasRenderingContext2D, x: number, base: number, u: number) {
  g.fillStyle = '#f1e9d8';
  g.fillRect(x, base - u * 3, u * 4, u * 3);
  g.fillRect(x - u * 2, base - u * 4, u * 2, u);
  g.fillRect(x + u * 4, base - u * 4, u * 2, u);
  g.fillRect(x - u * 3, base - u * 5, u, u);
  g.fillRect(x + u * 6, base - u * 5, u, u);
  g.fillStyle = '#6b5a45';
  g.fillRect(x + u, base - u * 2, u, u);
  g.fillRect(x + u * 2, base - u * 2, u, u);
  g.fillStyle = '#d7ccb6';
  g.fillRect(x, base - u, u * 4, u);
}

function tumbleweed(g: CanvasRenderingContext2D, x: number, base: number, u: number, r: () => number) {
  const rad = 4 + Math.floor(r() * 2);
  for (let i = 0; i < rad * rad * 3; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad;
    g.fillStyle = r() < 0.5 ? '#a8865a' : '#8a6a44';
    g.fillRect(Math.round(x + Math.cos(a) * d * u), Math.round(base - rad * u + Math.sin(a) * d * u), u, u);
  }
}

function joshua(g: CanvasRenderingContext2D, x: number, base: number, u: number, r: () => number) {
  const trunk = '#6e5c47';
  const h = Math.round(16 + r() * 10) * u;
  const tw = u * (r() < 0.5 ? 2 : 3);
  g.fillStyle = trunk;
  g.fillRect(x, base - h, tw, h);
  g.fillStyle = '#57483a';
  for (let y = base - h; y < base; y += u * 2) g.fillRect(x + (Math.round(y / u) % 4 ? 0 : tw - u), y, u, u);
  const tuft = (cx: number, cy: number) => {
    const spikes: [number, number][] = [[0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0], [2, -1], [-2, -1], [1, 1], [-1, 1], [2, 0], [-2, 0], [0, -2], [1, -2], [-1, -2]];
    g.fillStyle = '#3e5a2c';
    g.fillRect(cx - u, cy - u, u * 3, u * 2);
    spikes.forEach(([dx, dy], i) => {
      g.fillStyle = i % 3 ? '#5f7f3d' : '#86a556';
      g.fillRect(cx + dx * u, cy + dy * u, u, u);
    });
  };
  const arms = 2 + Math.floor(r() * 2);
  for (let a = 0; a < arms; a++) {
    const side = a % 2 ? 1 : -1;
    const len = Math.round(4 + r() * 6);
    let ax = x + (side > 0 ? tw - u : 0);
    let ay = base - h + Math.round(r() * 4) * u;
    g.fillStyle = trunk;
    for (let s = 0; s < len; s++) {
      ax += side * u;
      if (s % 2 === 0) ay -= u;
      g.fillRect(ax, ay, u * 2, u * 2);
    }
    for (let s = 0; s < 3; s++) {
      ay -= u;
      g.fillRect(ax, ay, u * 2, u);
    }
    tuft(ax + u / 2, ay - u);
  }
  tuft(x + Math.floor(tw / 2), base - h - u);
}

function oak(g: CanvasRenderingContext2D, x: number, base: number, u: number, r: () => number) {
  const trunkH = Math.round(8 + r() * 6) * u;
  g.fillStyle = '#5e3f26';
  g.fillRect(x - u, base - trunkH, u * 3, trunkH);
  g.fillStyle = '#7a5434';
  g.fillRect(x - u, base - trunkH, u, trunkH);
  const size = 6 + Math.floor(r() * 4);
  const cx = x;
  const cy = base - trunkH - size * u * 0.5;
  const blob = (bx: number, by: number, rr: number, col: string) => {
    g.fillStyle = col;
    for (let yy = -rr; yy <= rr; yy++) {
      const half = Math.round(Math.sqrt(Math.max(0, rr * rr - yy * yy)) * 1.15);
      g.fillRect(Math.round(bx - half * u), Math.round(by + yy * u), half * u * 2, u);
    }
  };
  blob(cx - size * u * 0.45, cy + u * 2, Math.round(size * 0.7), '#3f7a32');
  blob(cx + size * u * 0.45, cy + u * 2, Math.round(size * 0.7), '#3f7a32');
  blob(cx, cy, size, '#4c8c3a');
  blob(cx - u * 2, cy - u * 2, Math.round(size * 0.65), '#62a548');
  blob(cx - u * 3, cy - u * 3, Math.round(size * 0.3), '#86c262');
}

function nearStrip(len: number, x0: number, bandH: number, mobile: boolean, dpr: number, castleL: number, splitL: number, retL: number, homeL: number) {
  const { c, g } = surface(len, bandH, dpr);
  const r = rng(5);
  const u = mobile ? 2 : 3;
  const plain = mobile ? 14 : 22;
  const a = Math.max(0, castleL - x0);
  const b = Math.max(a, splitL - x0);
  const e = Math.max(b, retL - x0);
  const hm = Math.max(e, homeL - x0);

  g.fillStyle = '#7fbd57';
  g.fillRect(a, bandH - plain, b - a, plain);
  g.fillStyle = '#9fd271';
  g.fillRect(a, bandH - plain, b - a, u);
  for (let i = a; i < b; i += u * 3) {
    if (r() < 0.5) continue;
    g.fillStyle = r() < 0.5 ? '#5f9a45' : '#6cab4d';
    g.fillRect(i, bandH - plain - u, u, u * 2);
  }
  for (let i = 0; i < (b - a) / 14; i++) {
    const fx = a + Math.round(r() * (b - a));
    g.fillStyle = ['#f4f1e6', '#f2c94c', '#e86a6a', '#c7a0f0'][Math.floor(r() * 4)];
    g.fillRect(fx, Math.round(bandH - plain + u + r() * (plain - u * 2)), u, u);
  }

  g.fillStyle = '#e8c690';
  g.fillRect(b, bandH - plain, e - b, plain);
  g.fillStyle = '#f4dcae';
  g.fillRect(b, bandH - plain, e - b, u);
  g.fillStyle = '#7fbd57';
  g.fillRect(e, bandH - plain, hm - e, plain);
  g.fillStyle = '#9fd271';
  g.fillRect(e, bandH - plain, hm - e, u);
  for (let i = e; i < hm; i += u * 3) {
    if (r() < 0.5) continue;
    g.fillStyle = r() < 0.5 ? '#5f9a45' : '#6cab4d';
    g.fillRect(i, bandH - plain - u, u, u * 2);
  }
  for (let i = 0; i < (hm - e) / 14; i++) {
    g.fillStyle = ['#f4f1e6', '#f2c94c', '#e86a6a', '#c7a0f0'][Math.floor(r() * 4)];
    g.fillRect(e + Math.round(r() * (hm - e)), Math.round(bandH - plain + u + r() * (plain - u * 2)), u, u);
  }
  for (let i = e - u * 2; i > Math.max(b, e - 120); i -= u * 2) {
    if (r() > 1 - (e - i) / 120) continue;
    g.fillStyle = '#7fbd57';
    g.fillRect(i, bandH - plain, u * 2, Math.round(plain * (1 - (e - i) / 120)));
  }
  for (let i = b; i < Math.min(len, b + 120); i += u * 2) {
    if (r() > 1 - (i - b) / 120) continue;
    g.fillStyle = '#7fbd57';
    g.fillRect(i, bandH - plain, u * 2, Math.round(plain * (1 - (i - b) / 120)));
  }
  for (let i = 0; i < (e - b) / 6; i++) {
    g.fillStyle = r() < 0.5 ? '#cfab78' : '#d8b886';
    g.fillRect(b + Math.round(r() * (e - b)), Math.round(bandH - plain + u + r() * (plain - u)), u, u);
  }

  let x = a + 80 + r() * 120;
  while (x < b - 60) {
    const base = bandH - Math.round(r() * (plain * 0.5));
    const k = r();
    if (k < 0.45) oak(g, Math.round(x), base, u, r);
    else if (k < 0.75) {
      const bw = Math.round(6 + r() * 6);
      for (let yy = 0; yy < bw * 0.6; yy++) {
        const half = Math.round(Math.sqrt(Math.max(0, (bw * 0.6) ** 2 - yy * yy)) * 1.4);
        g.fillStyle = yy > bw * 0.35 ? '#6cab4d' : '#4f8f3a';
        g.fillRect(Math.round(x - half * u), base - (yy + 1) * u, half * u * 2, u);
      }
    } else {
      const posts = 3 + Math.floor(r() * 3);
      for (let p = 0; p < posts; p++) {
        g.fillStyle = '#7a5434';
        g.fillRect(Math.round(x + p * u * 8), base - u * 7, u * 2, u * 7);
        g.fillStyle = '#9a7048';
        g.fillRect(Math.round(x + p * u * 8), base - u * 7, u * 2, u);
      }
      g.fillStyle = '#8a6240';
      g.fillRect(Math.round(x), base - u * 5, (posts - 1) * u * 8 + u * 2, u);
      g.fillRect(Math.round(x), base - u * 3, (posts - 1) * u * 8 + u * 2, u);
    }
    x += (mobile ? 70 : 110) + r() * (mobile ? 160 : 260);
  }

  x = b + 40 + r() * 80;
  let n = 0;
  while (x < e - 80) {
    const base = bandH - Math.round(r() * (plain * 0.5));
    const pick = n % 7;
    if (pick === 0 || pick === 3) saguaro(g, Math.round(x), base, u, r);
    else if (pick === 1) joshua(g, Math.round(x), base, u, r);
    else if (pick === 2) {
      barrel(g, Math.round(x), base, u);
      barrel(g, Math.round(x + u * 7), base + u, u);
    } else if (pick === 4) {
      const rw = Math.round(6 + r() * 6) * u;
      const rh = Math.round(rw * 0.55);
      g.fillStyle = '#7d4528';
      g.fillRect(Math.round(x) - 1, base - rh - u - 1, rw + 2, rh + u + 1);
      g.fillStyle = '#c47e52';
      g.fillRect(Math.round(x), base - rh, rw, rh);
      g.fillRect(Math.round(x + u), base - rh - u, rw - u * 2, u);
      g.fillStyle = '#e0a173';
      g.fillRect(Math.round(x + u), base - rh - u, Math.round(rw * 0.45), u);
      g.fillStyle = '#9c5734';
      g.fillRect(Math.round(x + rw * 0.65), base - rh, Math.round(rw * 0.35), rh);
      skull(g, Math.round(x + rw + u * 6), bandH - u, u);
    } else if (pick === 5) tumbleweed(g, Math.round(x), base, u, r);
    else {
      const bw = Math.round(8 + r() * 8);
      for (let i = 0; i < bw * 3; i++) {
        const dx = (r() - 0.5) * bw;
        const dy = -Math.abs(r() * (bw * 0.6 - Math.abs(dx) * 0.6));
        g.fillStyle = r() < 0.5 ? '#8a9a52' : '#6b7a3e';
        g.fillRect(Math.round(x + dx * u), Math.round(base + dy * u - u), u, u);
      }
    }
    n++;
    x += (mobile ? 60 : 90) + r() * (mobile ? 120 : 200);
  }
  x = e + 70 + r() * 60;
  while (x < hm - 70) {
    if (r() < 0.5) oak(g, Math.round(x), bandH - Math.round(r() * plain * 0.4), u, r);
    else {
      const base = bandH - Math.round(r() * plain * 0.4);
      const bw = Math.round(6 + r() * 6);
      for (let yy = 0; yy < bw * 0.6; yy++) {
        const half = Math.round(Math.sqrt(Math.max(0, (bw * 0.6) ** 2 - yy * yy)) * 1.4);
        g.fillStyle = yy > bw * 0.35 ? '#6cab4d' : '#4f8f3a';
        g.fillRect(Math.round(x - half * u), base - (yy + 1) * u, half * u * 2, u);
      }
    }
    x += (mobile ? 80 : 120) + r() * (mobile ? 100 : 160);
  }
  return c;
}

let wallCache: { key: string; c: HTMLCanvasElement } | null = null;

function wallStrip(W: number, wallH: number, m: number, bw: number, bh: number, dpr: number) {
  const key = `${W}|${wallH}|${m}|${bw}|${bh}|${dpr}`;
  if (wallCache?.key === key) return wallCache.c;
  const w = W + bw * 2;
  const { c, g } = surface(w, wallH + m, dpr);
  for (let x = 0; x < w; x += m * 2) {
    g.fillStyle = '#9b978f';
    g.fillRect(x, 0, m, m);
    g.fillStyle = '#b4b0a8';
    g.fillRect(x, 0, m, 3);
  }
  g.fillStyle = '#9b978f';
  g.fillRect(0, m, w, wallH);
  g.fillStyle = '#86827b';
  for (let r = 0; r * bh < wallH; r++) {
    const y = m + r * bh;
    g.fillRect(0, y, w, 2);
    const shift = r % 2 ? bw / 2 : 0;
    for (let x = -shift; x < w; x += bw) if (x >= 0) g.fillRect(x, y, 2, Math.min(bh, wallH - r * bh));
  }
  g.fillStyle = '#b4b0a8';
  g.fillRect(0, m, w, 3);
  wallCache = { key, c };
  return c;
}

function drawCastle(ctx: CanvasRenderingContext2D, W: number, groundY: number, H: number, cam: number, mobile: boolean, dpr: number, fromL: number, toL: number, gateRight: boolean) {
  const off = cam * 0.5;
  const fromS = Math.round(fromL - off);
  const toS = Math.round(toL - off);
  if (toS < -200 || fromS > W + 200) return;
  const wallH = Math.round(H * (mobile ? 0.24 : 0.28));
  const wallTop = groundY - wallH;
  const stone = '#9b978f';
  const mortar = '#86827b';
  const edge = '#6c6861';
  const dark = '#3b3936';
  const bw = mobile ? 24 : 32;
  const bh = mobile ? 12 : 16;
  const m = mobile ? 12 : 16;

  const bricks = (x0: number, y0: number, w: number, h: number) => {
    ctx.fillStyle = mortar;
    for (let r = 0; r * bh < h; r++) {
      const y = y0 + r * bh;
      ctx.fillRect(x0, y, w, 2);
      const shift = r % 2 ? bw / 2 : 0;
      for (let x = x0 - mod(off + shift, bw); x < x0 + w; x += bw) {
        if (x >= x0) ctx.fillRect(Math.round(x), y, 2, Math.min(bh, y0 + h - y));
      }
    }
  };

  const flag = (pole: number, poleTop: number, bottom: number) => {
    ctx.fillStyle = '#2b2a28';
    ctx.fillRect(Math.round(pole - 1), Math.round(poleTop), 3, bottom - poleTop);
    ctx.fillStyle = '#b23a3a';
    const fp = mobile ? 3 : 4;
    for (let r = 0; r < 6; r++) {
      const len = (6 - Math.abs(r - 2.5) * 2) * fp * 1.6;
      ctx.fillRect(Math.round(pole + 2), Math.round(poleTop + r * fp), Math.round(len), fp);
    }
  };

  ctx.save();
  ctx.beginPath();
  const ca = Math.max(-20, fromS);
  const cb = Math.min(W + 20, toS);
  ctx.rect(ca, -20, Math.max(0, cb - ca), H + 40);
  ctx.clip();
  const strip = wallStrip(W, wallH, m, bw, bh, dpr);
  ctx.drawImage(strip, -Math.round(mod(off, bw)), wallTop - m, strip.width / dpr, strip.height / dpr);
  const slitGap = mobile ? 120 : 170;
  ctx.fillStyle = dark;
  for (let x = -mod(off, slitGap) + slitGap / 2; x < W; x += slitGap) {
    ctx.fillRect(Math.round(x), Math.round(wallTop + wallH * 0.3), mobile ? 4 : 6, mobile ? 16 : 24);
  }
  const towerW = mobile ? 70 : 108;
  const towerUp = mobile ? 56 : 92;
  const towerGap = mobile ? 620 : 880;
  for (let k = -1; k < Math.ceil((W + off) / towerGap) + 1; k++) {
    const lx = k * towerGap + towerGap * 0.6;
    if (lx > toL - towerGap * 0.5 || lx < fromL + towerGap * 0.35) continue;
    const tx = Math.round(lx - off);
    if (tx > W + towerW || tx < -towerW * 2) continue;
    const ty = wallTop - towerUp;
    ctx.fillStyle = edge;
    ctx.fillRect(tx - 2, ty, towerW + 4, groundY - ty);
    ctx.fillStyle = stone;
    ctx.fillRect(tx, ty, towerW, groundY - ty);
    bricks(tx, ty, towerW, groundY - ty);
    const tm = Math.round(towerW / 5);
    for (let j = 0; j < 3; j++) {
      const mx = tx + j * tm * 2;
      ctx.fillStyle = edge;
      ctx.fillRect(mx - 2, ty - tm - 2, tm + 4, tm + 2);
      ctx.fillStyle = stone;
      ctx.fillRect(mx, ty - tm, tm, tm);
      ctx.fillStyle = '#b4b0a8';
      ctx.fillRect(mx, ty - tm, tm, 3);
    }
    const ww = mobile ? 14 : 20;
    const wh = mobile ? 22 : 32;
    const wx = tx + towerW / 2 - ww / 2;
    const wy = ty + (mobile ? 20 : 30);
    ctx.fillStyle = dark;
    ctx.fillRect(Math.round(wx), Math.round(wy + 4), ww, wh - 4);
    ctx.fillRect(Math.round(wx + 3), Math.round(wy), ww - 6, 4);
    flag(tx + towerW / 2, ty - tm - (mobile ? 40 : 58), ty - tm);
  }
  ctx.restore();

  const gw = mobile ? 96 : 150;
  const gUp = mobile ? 84 : 140;
  const gx = gateRight ? toS - gw : fromS;
  if (gx > W + 20 || gx < -gw - 20) return;
  const gy = wallTop - gUp;
  ctx.fillStyle = '#141414';
  ctx.fillRect(gx - 2, gy - 2, gw + 4, groundY - gy + 2);
  ctx.fillStyle = stone;
  ctx.fillRect(gx, gy, gw, groundY - gy);
  bricks(gx, gy, gw, groundY - gy);
  ctx.fillStyle = '#7a766f';
  ctx.fillRect(gx + gw - Math.round(gw * 0.22), gy, Math.round(gw * 0.22), groundY - gy);
  const tm = Math.round(gw / 7);
  for (let j = 0; j < 4; j++) {
    const mx = gx + j * tm * 2;
    ctx.fillStyle = '#141414';
    ctx.fillRect(mx - 2, gy - tm - 2, tm + 4, tm + 2);
    ctx.fillStyle = stone;
    ctx.fillRect(mx, gy - tm, tm, tm);
    ctx.fillStyle = '#b4b0a8';
    ctx.fillRect(mx, gy - tm, tm, 3);
  }
  const aw = Math.round(gw * 0.5);
  const ah = Math.round((groundY - gy) * 0.42);
  const ax = Math.round(gx + gw / 2 - aw / 2);
  ctx.fillStyle = '#141414';
  for (let y = 0; y < ah; y += 2) {
    const k = y < aw / 2 ? Math.sqrt(1 - ((aw / 2 - y) / (aw / 2)) ** 2) : 1;
    const half = Math.round((aw / 2) * k);
    ctx.fillRect(Math.round(gx + gw / 2 - half), groundY - ah + y, half * 2, 2);
  }
  ctx.fillStyle = '#5a4a3a';
  for (let x = ax + 4; x < ax + aw - 2; x += mobile ? 8 : 12) ctx.fillRect(x, groundY - ah + aw / 2, 2, ah - aw / 2);
  ctx.fillRect(ax + 2, groundY - ah * 0.55, aw - 4, 2);
  ctx.fillRect(ax + 2, groundY - ah * 0.25, aw - 4, 2);
  const ww = mobile ? 12 : 18;
  ctx.fillStyle = dark;
  ctx.fillRect(Math.round(gx + gw / 2 - ww / 2), gy + (mobile ? 18 : 28), ww, mobile ? 18 : 26);
  flag(gx + gw / 2, gy - tm - (mobile ? 46 : 70), gy - tm);
}


export type Zones = { castleX: number; desertX: number; returnX: number; homeX: number; camEnd: number };

let homeBuf: HTMLCanvasElement | null = null;

function specs(W: number, groundY: number, H: number, mobile: boolean, dpr: number, z: Zones) {
  const at = (X: number, f: number) => W / 2 + (X - W / 2) * f;
  const P = Math.max(1600, Math.ceil(W / 256) * 256);
  const mtnH = Math.round(H * (mobile ? 0.36 : 0.44));
  const midH = Math.round(H * (mobile ? 0.22 : 0.26));
  const nearH = Math.round(H * (mobile ? 0.2 : 0.24));
  const base = `${W}|${H}|${groundY}|${mobile}|${dpr}`;
  const fM = 0.26;
  const fN = 0.55;
  const x0 = -60;
  const midLen = Math.ceil(W * 2 + z.camEnd * fM + 120);
  const nearLen = Math.ceil(W * 2 + z.camEnd * fN + 120);
  const zkey = `${base}|${Math.round(z.castleX)}|${Math.round(z.desertX)}|${Math.round(z.returnX)}|${Math.round(z.homeX)}|${Math.round(z.camEnd)}`;
  return {
    at,
    P,
    fM,
    fN,
    x0,
    mtn: () => cached('mtn', `${base}|${P}`, () => ({ c: mountains(P, mtnH, mobile, dpr), top: groundY - mtnH, x0: 0 })),
    mid: () => cached('mid', zkey, () => ({ c: midStrip(midLen, x0, midH, mobile, dpr, at(z.desertX, fM), at(z.returnX, fM)), top: groundY - midH, x0 })),
    near: () => cached('near', zkey, () => ({ c: nearStrip(nearLen, x0, nearH, mobile, dpr, at(z.castleX, fN), at(z.desertX, fN), at(z.returnX, fN), at(z.homeX, fN)), top: groundY - nearH, x0 })),
  };
}

export function prewarmJourney(W: number, groundY: number, H: number, mobile: boolean, dpr: number, z: Zones, extra: (() => void)[]) {
  const sp = specs(W, groundY, H, mobile, dpr, z);
  const steps = [sp.mtn, sp.mid, sp.near, ...extra, () => nightOf(sp.mtn()), () => nightOf(sp.mid()), () => nightOf(sp.near())];
  let i = 0;
  const idle = (fn: () => void) => {
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (ric) ric(fn, { timeout: 600 });
    else window.setTimeout(fn, 50);
  };
  const next = () => {
    if (i >= steps.length) return;
    steps[i++]();
    idle(next);
  };
  idle(next);
}

export function drawJourney(ctx: CanvasRenderingContext2D, W: number, groundY: number, H: number, cam: number, mobile: boolean, dusk: number, dpr: number, z: Zones) {
  const { at, P, fM, fN, x0, ...sp } = specs(W, groundY, H, mobile, dpr, z);
  const mtn = sp.mtn();
  const mid = sp.mid();
  const near = sp.near();

  const draw = (S: Strip, src: HTMLCanvasElement, x: number) => ctx.drawImage(src, Math.round(x), S.top, src.width / dpr, src.height / dpr);
  const layer = (S: Strip, x: number) => {
    draw(S, S.c, x);
    if (dusk > 0) {
      ctx.globalAlpha = dusk;
      draw(S, nightOf(S), x);
      ctx.globalAlpha = 1;
    }
  };

  const mo = -mod(cam * 0.06, P);
  for (let x = mo; x < W; x += P) layer(mtn, x);
  layer(mid, x0 - cam * fM);
  drawCastle(ctx, W, groundY, H, cam, mobile, dpr, -1e6, at(z.castleX, 0.5), true);
  const homeL = W * 0.85 + (z.homeX - W * 0.85) * 0.5;
  if (homeL - cam * 0.5 < W + 200) {
    if (dusk > 0) {
      const bw = Math.ceil(W + 40);
      const bh = Math.ceil(groundY + 20);
      if (!homeBuf || homeBuf.width !== Math.ceil(bw * dpr) || homeBuf.height !== Math.ceil(bh * dpr)) {
        homeBuf = document.createElement('canvas');
        homeBuf.width = Math.ceil(bw * dpr);
        homeBuf.height = Math.ceil(bh * dpr);
      }
      const hb = homeBuf.getContext('2d')!;
      hb.setTransform(1, 0, 0, 1, 0, 0);
      hb.globalCompositeOperation = 'source-over';
      hb.clearRect(0, 0, homeBuf.width, homeBuf.height);
      hb.setTransform(dpr, 0, 0, dpr, 0, 0);
      hb.imageSmoothingEnabled = false;
      drawCastle(hb, W, groundY, H, cam, mobile, dpr, homeL, 1e6, false);
      hb.setTransform(1, 0, 0, 1, 0, 0);
      hb.globalCompositeOperation = 'source-atop';
      hb.fillStyle = `rgba(52,28,88,${(0.42 * dusk).toFixed(3)})`;
      hb.fillRect(0, 0, homeBuf.width, homeBuf.height);
      ctx.drawImage(homeBuf, 0, 0, bw, bh);
    } else drawCastle(ctx, W, groundY, H, cam, mobile, dpr, homeL, 1e6, false);
  }
  layer(near, x0 - cam * fN);
}
