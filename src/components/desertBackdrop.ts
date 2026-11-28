type Layer = { key: string; c: HTMLCanvasElement; lights?: HTMLCanvasElement; night?: HTMLCanvasElement; top: number; P: number };

const layers: Record<string, Layer | undefined> = {};

const mod = (a: number, m: number) => ((a % m) + m) % m;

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

function cached(name: string, key: string, build: () => Layer) {
  const hit = layers[name];
  if (hit && hit.key === key) return hit;
  const made = build();
  layers[name] = made;
  return made;
}

function blit(ctx: CanvasRenderingContext2D, L: Layer, src: HTMLCanvasElement, off: number, W: number, dpr: number) {
  const x0 = -mod(off, L.P);
  const w = src.width / dpr;
  const h = src.height / dpr;
  for (let x = x0; x < W; x += L.P) ctx.drawImage(src, Math.round(x), L.top, w, h);
}

function mountains(P: number, bandH: number, mobile: boolean, dpr: number, groundY: number) {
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
    const next = hAt(x + col * 3);
    const shadow = next > h;
    g.fillStyle = shadow ? '#a7bfe3' : '#93aed8';
    g.fillRect(x, bandH - h, col, h);
    g.fillStyle = shadow ? '#bed1ec' : '#a3bbe0';
    g.fillRect(x, bandH - h, col, col);
  }
  const hAt2 = (x: number) =>
    bandH *
    (0.16 +
      0.08 * Math.sin((tau * 3 * x) / P + 2.4) +
      0.14 * Math.pow(1 - Math.abs(Math.sin((Math.PI * 9 * x) / P + 1.1)), 2.0) +
      0.04 * Math.sin((tau * 17 * x) / P));
  for (let x = 0; x < P; x += col) {
    const h = Math.round(hAt2(x) / col) * col;
    const shadow = hAt2(x + col * 3) > h;
    g.fillStyle = shadow ? '#9aaed1' : '#8a9fc6';
    g.fillRect(x, bandH - h, col, h);
  }
  return { c, top: groundY - bandH };
}

function skyline(P: number, bandH: number, mobile: boolean, dpr: number, groundY: number, cx: number) {
  const { c, g } = surface(P, bandH, dpr);
  const lit = surface(P, bandH, dpr);
  const r = rng(91);
  const u = mobile ? 2 : 3;
  const span = Math.min(P * 0.5, mobile ? 360 : 820);
  type Tower = { x: number; w: number; h: number; kind: number };
  const towers: Tower[] = [];
  let x = cx - span / 2;
  while (x < cx + span / 2) {
    const d = Math.abs(x - cx) / (span / 2);
    const w = Math.round((mobile ? 14 : 22) + r() * (mobile ? 16 : 26));
    const h = Math.round(bandH * (0.25 + (1 - d) * 0.55 * (0.55 + r() * 0.45)));
    towers.push({ x: Math.round(x), w, h, kind: Math.floor(r() * 4) });
    x += w + Math.round(r() * (mobile ? 4 : 8)) - (mobile ? 2 : 3);
  }
  towers.push({ x: Math.round(cx + span * 0.12), w: mobile ? 6 : 8, h: Math.round(bandH * 0.98), kind: 9 });
  towers.sort((a, b) => b.h - a.h);
  const draw = (t: Tower) => {
    const top = bandH - t.h;
    const xx = mod(t.x, P);
    const body = t.kind % 2 ? '#8796b5' : '#7d8cad';
    g.fillStyle = body;
    if (t.kind === 9) {
      g.fillRect(xx, top + u * 8, t.w, t.h - u * 8);
      g.fillStyle = '#7d8cad';
      g.fillRect(xx - u * 3, top + u * 5, t.w + u * 6, u * 4);
      g.fillRect(xx + t.w / 2 - u / 2, top, u, u * 5);
      lit.g.fillStyle = '#ff6b5b';
      lit.g.fillRect(xx + t.w / 2 - u / 2, top, u, u);
      lit.g.fillStyle = '#ffe1a3';
      lit.g.fillRect(xx - u * 2, top + u * 6, t.w + u * 4, u);
      return;
    }
    g.fillRect(xx, top, t.w, t.h);
    if (t.kind === 2) g.fillRect(xx + Math.round(t.w * 0.3), top - u * 4, Math.max(u, Math.round(t.w * 0.4)), u * 4);
    if (t.kind === 3) {
      g.fillStyle = '#93a1bf';
      g.fillRect(xx, top, Math.max(u, Math.round(t.w * 0.25)), t.h);
    }
    g.fillStyle = 'rgba(255,255,255,0.10)';
    for (let wy = top + u * 2; wy < bandH - u * 2; wy += u * 3) {
      for (let wx = xx + u; wx < xx + t.w - u; wx += u * 2) {
        g.fillRect(wx, wy, u, u);
        if (r() < 0.38) {
          lit.g.fillStyle = r() < 0.15 ? '#fff4d6' : '#ffd27a';
          lit.g.fillRect(wx, wy, u, u);
        }
      }
    }
    if (t.kind === 2) {
      lit.g.fillStyle = '#ff6b5b';
      lit.g.fillRect(xx + Math.round(t.w * 0.5) - Math.floor(u / 2), top - u * 4, u, u);
    }
  };
  towers.forEach(draw);
  return { c, lights: lit.c, top: groundY - bandH };
}

function redrock(P: number, bandH: number, mobile: boolean, dpr: number, groundY: number) {
  const { c, g } = surface(P, bandH, dpr);
  const r = rng(37);
  const u = mobile ? 3 : 4;
  const strata = ['#c58052', '#bb774b', '#cb875a', '#b37049', '#c88457', '#b9744a'];
  const thick = [2, 3, 1, 4, 2, 1, 3, 2];
  let x = r() * 120;
  while (x < P - 40) {
    const w = Math.round((mobile ? 90 : 140) + r() * (mobile ? 140 : 240));
    const h = Math.round(bandH * (0.45 + r() * 0.5) / u) * u;
    const lean = Math.round((mobile ? 6 : 10) + r() * (mobile ? 10 : 18));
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
    x += w + 60 + r() * (mobile ? 160 : 320);
  }
  const tau = Math.PI * 2;
  for (let xx = 0; xx < P; xx += u) {
    const h = Math.round((bandH * (0.16 + 0.06 * Math.sin((tau * 4 * xx) / P + 0.3) + 0.04 * Math.sin((tau * 11 * xx) / P + 1.9))) / u) * u;
    g.fillStyle = '#d4a47a';
    g.fillRect(xx, bandH - h, u, h);
    g.fillStyle = '#e2b88f';
    g.fillRect(xx, bandH - h, u, u);
  }
  return { c, top: groundY - bandH };
}

function joshua(g: CanvasRenderingContext2D, x: number, base: number, u: number, r: () => number) {
  const trunk = '#6e5c47';
  const bark = '#57483a';
  const h = Math.round(16 + r() * 10) * u;
  const tw = u * (r() < 0.5 ? 2 : 3);
  g.fillStyle = trunk;
  g.fillRect(x, base - h, tw, h);
  g.fillStyle = bark;
  for (let y = base - h; y < base; y += u * 2) g.fillRect(x + (Math.round(y / u) % 4 ? 0 : tw - u), y, u, u);
  const tuft = (cx: number, cy: number) => {
    const spikes: [number, number][] = [[0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0], [2, -1], [-2, -1], [1, 1], [-1, 1], [2, 0], [-2, 0], [0, -2], [1, -2], [-1, -2]];
    g.fillStyle = '#3e5a2c';
    g.fillRect(cx - u, cy - u, u * 3, u * 2);
    spikes.forEach(([dx, dy], i) => {
      g.fillStyle = i % 3 ? '#5f7f3d' : '#86a556';
      g.fillRect(cx + dx * u, cy + dy * u, u, u);
      if (Math.abs(dx) + Math.abs(dy) > 1 && i % 2) g.fillRect(cx + dx * u * 1.5, cy + dy * u * 1.5, u, u);
    });
  };
  const arms = 2 + Math.floor(r() * 2);
  for (let a = 0; a < arms; a++) {
    const side = a % 2 ? 1 : -1;
    const len = Math.round(4 + r() * 6);
    let ax = x + (side > 0 ? tw - u : 0);
    let ay = base - h + Math.round(r() * 4) * u;
    for (let s = 0; s < len; s++) {
      ax += side * u;
      if (s % 2 === 0) ay -= u;
      g.fillStyle = trunk;
      g.fillRect(ax, ay, u * 2, u * 2);
    }
    for (let s = 0; s < 3; s++) {
      ay -= u;
      g.fillRect(ax, ay, u * 2, u);
    }
    tuft(ax + u / 2, ay - u);
    if (r() < 0.5) {
      let bx = ax;
      let by = ay + u * 3;
      for (let s = 0; s < 4; s++) {
        bx -= side * u;
        by -= u;
        g.fillStyle = trunk;
        g.fillRect(bx, by, u * 2, u * 2);
      }
      tuft(bx, by - u * 2);
    }
  }
  tuft(x + Math.floor(tw / 2), base - h - u);
}

function nearDesert(P: number, bandH: number, mobile: boolean, dpr: number, groundY: number) {
  const { c, g } = surface(P, bandH, dpr);
  const r = rng(5);
  const u = mobile ? 2 : 3;
  const plain = mobile ? 14 : 22;
  g.fillStyle = '#e1c08d';
  g.fillRect(0, bandH - plain, P, plain);
  g.fillStyle = '#ead0a5';
  g.fillRect(0, bandH - plain, P, u);
  for (let i = 0; i < P / 6; i++) {
    g.fillStyle = r() < 0.5 ? '#cfab78' : '#d8b886';
    g.fillRect(Math.round(r() * P), Math.round(bandH - plain + u + r() * (plain - u)), u, u);
  }
  let x = 60 + r() * 200;
  while (x < P - 80) {
    const kind = r();
    const base = bandH - Math.round(r() * (plain * 0.5));
    if (kind < 0.42) joshua(g, Math.round(x), base, u, r);
    else if (kind < 0.82) {
      const bw = Math.round(8 + r() * 8);
      for (let i = 0; i < bw * 3; i++) {
        const dx = (r() - 0.5) * bw;
        const dy = -Math.abs(r() * (bw * 0.6 - Math.abs(dx) * 0.6));
        g.fillStyle = r() < 0.5 ? '#76854a' : '#5e6c3a';
        g.fillRect(Math.round(x + dx * u), Math.round(base + dy * u - u), u, u);
      }
    } else {
      const rw = Math.round(5 + r() * 6) * u;
      const rh = Math.round(rw * 0.5);
      g.fillStyle = '#9c8670';
      g.fillRect(Math.round(x), base - rh, rw, rh);
      g.fillRect(Math.round(x + u), base - rh - u, rw - u * 2, u);
      g.fillStyle = '#b8a28a';
      g.fillRect(Math.round(x + u), base - rh, Math.round(rw * 0.45), u);
      g.fillStyle = '#7f6b57';
      g.fillRect(Math.round(x + rw * 0.65), base - rh, Math.round(rw * 0.35), rh);
    }
    x += (mobile ? 70 : 110) + r() * (mobile ? 200 : 320);
  }
  return { c, top: groundY - bandH };
}

export function drawDesert(ctx: CanvasRenderingContext2D, W: number, groundY: number, H: number, cam: number, mobile: boolean, dusk: number, dpr: number, skyX: number) {
  const P = Math.max(1600, Math.ceil(W / 256) * 256);
  const base = `${P}|${H}|${groundY}|${mobile}|${dpr}`;
  const mtnH = Math.round(H * (mobile ? 0.36 : 0.44));
  const skyH = Math.round(H * (mobile ? 0.3 : 0.36));
  const rockH = Math.round(H * (mobile ? 0.2 : 0.24));
  const nearH = Math.round(H * (mobile ? 0.2 : 0.24));
  const sx = Math.round(mod(skyX, P));

  const L1 = cached('mtn', base, () => ({ key: base, P, ...mountains(P, mtnH, mobile, dpr, groundY) }));
  const L2 = cached('sky', `${base}|${sx}`, () => ({ key: `${base}|${sx}`, P, ...skyline(P, skyH, mobile, dpr, groundY, sx) }));
  const L3 = cached('rock', base, () => ({ key: base, P, ...redrock(P, rockH, mobile, dpr, groundY) }));
  const L4 = cached('near', base, () => ({ key: base, P, ...nearDesert(P, nearH, mobile, dpr, groundY) }));

  const night = (L: Layer) => {
    if (!L.night) {
      const n = document.createElement('canvas');
      n.width = L.c.width;
      n.height = L.c.height;
      const g = n.getContext('2d')!;
      g.drawImage(L.c, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(52,28,88,0.42)';
      g.fillRect(0, 0, n.width, n.height);
      L.night = n;
    }
    return L.night;
  };

  const layer = (L: Layer, off: number) => {
    blit(ctx, L, L.c, off, W, dpr);
    if (dusk > 0) {
      ctx.globalAlpha = dusk;
      blit(ctx, L, night(L), off, W, dpr);
      ctx.globalAlpha = 1;
    }
  };

  layer(L1, cam * 0.06);
  layer(L2, cam * 0.12);
  if (dusk > 0.2 && L2.lights) {
    ctx.globalAlpha = Math.min(1, (dusk - 0.2) / 0.5);
    blit(ctx, L2, L2.lights, cam * 0.12, W, dpr);
    ctx.globalAlpha = 1;
  }
  layer(L3, cam * 0.26);
  layer(L4, cam * 0.55);
}

export const desertTop = (H: number, groundY: number, mobile: boolean) => groundY - Math.round(H * (mobile ? 0.36 : 0.44));
