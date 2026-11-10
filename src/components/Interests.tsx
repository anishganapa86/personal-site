import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { drawDiamond, drawSprite, HEAD_TOP_ROW, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';
import { subscribe, viewport, docTop, sectionProgress, css, lockScroll, requestFrame } from '../lib/scroll';

type Item = {
  id: string;
  num: string;
  img: string;
  alt: string;
  label: string;
  sublabel: string;
  ratio: number;
};

const ITEMS: Item[] = [
  { id: 'lego', num: '01', img: '/interest-lego.png', alt: 'Lego collection', label: 'Lego', sublabel: 'Building & collecting', ratio: 4 / 5 },
  { id: 'noodles', num: '02', img: '/interest-noodles.png', alt: 'Hotpot noodle dish', label: 'Noodles', sublabel: 'Trying every dish', ratio: 1 },
  { id: 'pc', num: '03', img: '/interest-pc.png', alt: 'PC setup', label: 'Tech / PC', sublabel: 'Where everything gets built', ratio: 1 },
  { id: 'games', num: '04', img: '/interest-gaming.png', alt: 'Elden Ring screenshot', label: 'Video games', sublabel: 'Elden Ring & more', ratio: 4 / 5 },
  { id: 'photo', num: '05', img: '/interest-unlv.png', alt: 'UNLV campus', label: 'Photography', sublabel: 'Documenting places', ratio: 3 / 4 },
  { id: 'music', num: '06', img: '/interest-viola.png', alt: 'Playing viola', label: 'Music', sublabel: 'Viola', ratio: 3 / 2 },
];

const SKY = '#7cb8ee';
const touch = window.matchMedia('(pointer: coarse)').matches;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

const CLOUD = [
  '....XXXX......',
  '..XXXXXXXX.XX.',
  '.XXXXXXXXXXXXX',
  'XXXXXXXXXXXXXX',
  '.XXXXXXXXXXXX.',
];

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, px: number) {
  ctx.fillStyle = '#ffffff';
  CLOUD.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === 'X') ctx.fillRect(Math.round(x + c * px), Math.round(y + r * px), px, px);
  });
}

function drawCastle(ctx: CanvasRenderingContext2D, W: number, groundY: number, H: number, cam: number, mobile: boolean) {
  const wallH = Math.round(H * (mobile ? 0.24 : 0.28));
  const wallTop = groundY - wallH;
  const off = cam * 0.5;
  const mod = (a: number, m: number) => ((a % m) + m) % m;

  const farOff = cam * 0.15;
  ctx.fillStyle = '#a8cff0';
  for (let x = -8; x < W + 8; x += 8) {
    const wx = x + farOff;
    const h = 40 + 30 * Math.sin(wx * 0.006) + 18 * Math.sin(wx * 0.017 + 1.7);
    const sx = x - mod(farOff, 8);
    ctx.fillRect(Math.round(sx), Math.round(wallTop - (mobile ? h * 0.7 : h)), 8, Math.round((mobile ? h * 0.7 : h)) + 4);
  }
  ctx.fillStyle = '#93c2ec';
  ctx.fillRect(0, wallTop - 6, W, 6);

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

  for (let x = -mod(off, m * 2); x < W; x += m * 2) {
    ctx.fillStyle = stone;
    ctx.fillRect(Math.round(x), wallTop - m, m, m);
    ctx.fillStyle = '#b4b0a8';
    ctx.fillRect(Math.round(x), wallTop - m, m, 3);
  }
  ctx.fillStyle = stone;
  ctx.fillRect(0, wallTop, W, wallH);
  bricks(0, wallTop, W, wallH);
  ctx.fillStyle = '#b4b0a8';
  ctx.fillRect(0, wallTop, W, 3);

  const slitGap = mobile ? 120 : 170;
  ctx.fillStyle = dark;
  for (let x = -mod(off, slitGap) + slitGap / 2; x < W; x += slitGap) {
    ctx.fillRect(Math.round(x), Math.round(wallTop + wallH * 0.3), mobile ? 4 : 6, mobile ? 16 : 24);
  }

  const towerW = mobile ? 70 : 108;
  const towerUp = mobile ? 56 : 92;
  const towerGap = mobile ? 620 : 880;
  for (let k = -1; k < Math.ceil((W + off) / towerGap) + 1; k++) {
    const tx = Math.round(k * towerGap + towerGap * 0.6 - off);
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
    const pole = tx + towerW / 2;
    const poleTop = ty - tm - (mobile ? 40 : 58);
    ctx.fillStyle = '#2b2a28';
    ctx.fillRect(Math.round(pole - 1), Math.round(poleTop), 3, ty - tm - poleTop);
    ctx.fillStyle = '#b23a3a';
    const fp = mobile ? 3 : 4;
    for (let r = 0; r < 6; r++) {
      const len = (6 - Math.abs(r - 2.5) * 2) * fp * 1.6;
      ctx.fillRect(Math.round(pole + 2), Math.round(poleTop + r * fp), Math.round(len), fp);
    }
  }
}

function Lightbox({ item, onClose }: { item: Item | null; onClose: () => void }) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    lockScroll(true);
    return () => { document.removeEventListener('keydown', onKey); lockScroll(false); };
  }, [item, onClose]);

  if (!item) return null;

  return createPortal(
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/85 p-5 backdrop-blur-[8px] pointer-coarse:bg-black/92 pointer-coarse:backdrop-blur-none sm:p-8"
      style={{ animation: 'fadeUp 0.25s ease both' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-label={item.label}
    >
      <div className="relative w-full max-w-3xl">
        <img src={item.img} alt={item.alt} decoding="async" className="block w-full border-4 border-white object-contain" style={{ maxHeight: '78vh', background: '#111', imageRendering: 'auto' }} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center border-[3px] border-black bg-white text-black shadow-[3px_3px_0_#000] transition-transform hover:-translate-y-0.5"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
        <div className="mt-4 flex items-center justify-between gap-4">
          <span className="text-[11px] text-white sm:text-[13px]" style={pixelFont}>{item.num} {item.label.toUpperCase()}</span>
          <span className="text-[11px] uppercase tracking-[0.14em] text-white/50">{item.sublabel}</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function Interests() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const countRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Item | null>(null);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let lastW = -1;
    let mobile = false;
    let scale = 4;
    let groundY = 0;
    let charX = 0;
    let spacing = 0;
    let blockSize = 48;
    let jumpH = 84;
    let reach = 95;
    let camEnd = 1;
    let blocks: number[] = [];
    let lastScroll = 0;
    let idleTimer = 0;
    let top = 0;
    let lastH = -1;
    let height = 0;
    let lastKey = '';

    const layout = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const widthChanged = w !== lastW;
      const sizeChanged = widthChanged || h !== lastH;
      lastW = w;
      lastH = h;
      W = w;
      H = h;
      mobile = W < 768;
      if (sizeChanged) {
        const dpr = touch ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        lastKey = '';
      }
      scale = mobile ? 3 : 5;
      groundY = H - (mobile ? 64 : 84);
      charX = W * (mobile ? 0.18 : 0.26);
      spacing = mobile ? Math.max(W * 0.86, 300) : Math.max(W * 0.42, 480);
      blockSize = mobile ? 36 : 56;
      jumpH = mobile ? 62 : 92;
      reach = mobile ? 72 : 100;
      const x0 = charX + W * (mobile ? 0.62 : 0.48);
      blocks = ITEMS.map((_, i) => x0 + i * spacing);
      camEnd = blocks[blocks.length - 1] - charX + spacing * 0.5;
      if (widthChanged || !section.style.height) section.style.height = `${Math.round(viewport.h + camEnd * 1.15)}px`;
      top = docTop(section);
      height = section.offsetHeight;
      ITEMS.forEach((item, i) => {
        const el = cardRefs.current[i];
        if (!el) return;
        const availH = blockBottom() - blockSize - 26 - (mobile ? 96 : 116);
        const baseW = mobile ? Math.min(W - 48, 250) : 320;
        const imgW = Math.max(120, Math.min(baseW, (availH - (mobile ? 46 : 54)) * item.ratio));
        cardW[i] = imgW;
        css(el, 'width', `${imgW}px`);
      });
    };
    const cardW: number[] = [];

    const blockBottom = () => groundY - jumpH - (SPRITE_H - HEAD_TOP_ROW) * scale;

    const drawBlock = (cx: number, top: number, used: boolean) => {
      const s = blockSize;
      const x = Math.round(cx - s / 2);
      const y = Math.round(top);
      const b = mobile ? 3 : 4;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - 2, y - 2, s + 4, s + 4);
      ctx.fillStyle = used ? '#8d887f' : '#2b2b2b';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = used ? '#a8a399' : '#5a5a5a';
      ctx.fillRect(x, y, s, b);
      ctx.fillRect(x, y, b, s);
      ctx.fillStyle = used ? '#6f6a62' : '#0e0e0e';
      ctx.fillRect(x, y + s - b, s, b);
      ctx.fillRect(x + s - b, y, b, s);
      if (!used) drawDiamond(ctx, x + s / 2, y + s / 2, mobile ? 5 : 6, '#fbfaf7');
    };

    const draw = (y: number) => {
      const rectTop = top - y;
      if (rectTop > viewport.h || rectTop + height < 0) return;
      const p = sectionProgress(top, height, y);
      const cam = p * camEnd;
      const charWX = cam + charX;
      const moving = performance.now() - lastScroll < 150;
      const key = `${p}|${moving}`;
      if (key === lastKey) return;
      lastKey = key;

      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, W, H);

      const cloudPx = mobile ? 4 : 6;
      const span = W + 500;
      for (let k = 0; k < 7; k++) {
        const wx = k * 330 + ((k * 137) % 120);
        const sx = ((((wx - cam * 0.3) % span) + span) % span) - 250;
        const sy = H * (0.12 + ((k * 53) % 26) / 100);
        drawCloud(ctx, sx, sy, cloudPx);
      }

      drawCastle(ctx, W, groundY, H, cam, mobile);

      ctx.fillStyle = '#5f5b55';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = '#827e77';
      ctx.fillRect(0, groundY, W, 4);
      ctx.fillStyle = '#4b4843';
      const brickW = mobile ? 28 : 36;
      const brickH = mobile ? 14 : 18;
      for (let r = 0; groundY + 6 + r * brickH < H; r++) {
        const y = groundY + 6 + r * brickH;
        ctx.fillRect(0, y + brickH - 2, W, 2);
        const off = r % 2 ? brickW / 2 : 0;
        const start = -((cam + off) % brickW);
        for (let x = start; x < W; x += brickW) ctx.fillRect(Math.round(x), y, 2, brickH - 2);
      }

      let jumpY = 0;
      let hits = 0;
      let active = -1;
      const bTop = blockBottom() - blockSize;
      blocks.forEach((bx, i) => {
        const d = charWX - bx;
        if (Math.abs(d) < reach) jumpY = Math.max(jumpY, jumpH * (1 - (d / reach) ** 2));
        const hit = d >= 0;
        if (hit) { hits++; active = i; }
        const sx = bx - cam;
        if (sx < -blockSize * 2 || sx > W + blockSize * 2) return;
        const bump = hit && d < 40 ? -10 * Math.sin((d / 40) * Math.PI) : 0;
        drawBlock(sx, bTop + bump, hit);
        if (hit && d < 140) {
          const t = d / 140;
          ctx.globalAlpha = 1 - t;
          drawDiamond(ctx, sx, bTop - 16 - t * 70, mobile ? 3 : 5, '#141414');
          ctx.globalAlpha = 1;
        }
      });

      const shadowW = (SPRITE_W - 4) * scale * (1 - (jumpY / jumpH) * 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(Math.round(charX - shadowW / 2), groundY - 2, Math.round(shadowW), 4);

      let frame: FrameName = 'idle';
      if (jumpY > 1) frame = 'jump';
      else if (moving) frame = Math.floor(charWX / 22) % 2 === 0 ? 'run1' : 'run2';
      drawSprite(ctx, frame, charX - (SPRITE_W * scale) / 2, groundY - SPRITE_H * scale - jumpY, scale);

      if (countRef.current) {
        const count = `${hits}/${ITEMS.length}`;
        if (countRef.current.textContent !== count) countRef.current.textContent = count;
      }
      css(hintRef.current, 'opacity', hits === 0 ? String(1 - smooth((charWX - (blocks[0] - reach * 2.2)) / 60)) : '0');

      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        if (i !== active) {
          css(el, 'opacity', '0');
          css(el, 'pointer-events', 'none');
          css(el, 'visibility', 'hidden');
          return;
        }
        const d = charWX - blocks[i];
        const k = smooth(d / 55);
        const imgW = cardW[i] ?? 0;
        const half = imgW / 2 + 6;
        const cx = Math.max(half + 12, Math.min(W - half - 12, blocks[i] - cam));
        css(el, 'visibility', 'visible');
        css(el, 'opacity', String(k));
        css(el, 'transform', `translate3d(${cx.toFixed(1)}px, ${(bTop - 26 + (1 - k) * 24).toFixed(1)}px, 0) translate(-50%, -100%) scale(${(0.7 + 0.3 * k).toFixed(3)})`);
        css(el, 'pointer-events', k > 0.6 ? 'auto' : 'none');
      });
    };

    let lastY = NaN;
    const unsub = subscribe({
      measure: () => { layout(); lastKey = ''; },
      update: (y) => {
        if (y !== lastY) {
          lastY = y;
          lastScroll = performance.now();
          clearTimeout(idleTimer);
          idleTimer = window.setTimeout(() => { lastKey = ''; requestFrame(); }, 170);
        }
        draw(y);
      },
    });
    return () => {
      unsub();
      clearTimeout(idleTimer);
    };
  }, []);

  return (
    <section id="interests" ref={sectionRef} className="relative" style={{ zIndex: 2, background: SKY }}>
      <div ref={stageRef} className="sticky top-0 h-[calc(var(--vu)*100)] overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 block" style={{ imageRendering: 'pixelated' }} aria-hidden="true" />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-5 pt-20 sm:px-8 sm:pt-24">
          <div>
            <p className="text-[13px] text-black sm:text-[16px]" style={pixelFont}>INTERESTS</p>
            <p className="mt-2 text-[12px] text-black/50 sm:text-[13px]">Things outside the lab</p>
          </div>
          <div className="text-right">
            <p className="text-[9px] text-black/50 sm:text-[10px]" style={pixelFont}>FOUND</p>
            <p className="mt-2 text-[13px] text-black sm:text-[16px]" style={pixelFont}><span ref={countRef}>0/6</span></p>
          </div>
        </div>

        <div ref={hintRef} className="pointer-events-none absolute inset-x-0 top-[44%] text-center">
          <p className="animate-pulse text-[10px] text-black/70 sm:text-[12px]" style={pixelFont}>SCROLL TO RUN &gt;&gt;</p>
        </div>

        {ITEMS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            ref={el => { cardRefs.current[i] = el; }}
            onClick={() => setOpen(item)}
            aria-label={`Open ${item.label}`}
            className="absolute left-0 top-0 block border-[3px] border-[#141414] bg-white text-left shadow-[6px_6px_0_#141414] transition-[box-shadow] hover:shadow-[8px_8px_0_#141414]"
            style={{ opacity: 0, visibility: 'hidden', transformOrigin: '50% 100%' }}
          >
            <img src={item.img} alt={item.alt} loading="lazy" decoding="async" className="block w-full object-cover" style={{ aspectRatio: String(item.ratio) }} />
            <div className="flex items-center justify-between gap-2 border-t-[3px] border-[#141414] px-2.5 py-2 sm:px-3 sm:py-2.5">
              <span className="truncate text-[9px] text-black sm:text-[10px]" style={pixelFont}>{item.num} {item.label.toUpperCase()}</span>
              <span className="shrink-0 text-[10px] text-black/45 sm:text-[11px]">{item.sublabel}</span>
            </div>
          </button>
        ))}
      </div>

      <Lightbox item={open} onClose={close} />
    </section>
  );
}
