import { useEffect, useRef } from 'react';
import { CLOUD_W, drawCloud, drawDiamond, drawSprite, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';

const SKY = '#7cb8ee';
const touch = window.matchMedia('(pointer: coarse)').matches;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const HOP = 700;
const REST = 420;
const CYCLE = (HOP + REST) * 2;

export default function ThankYou() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!stage || !canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let raf = 0;
    let visible = false;

    const layout = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w === W && h === H) return;
      W = w;
      H = h;
      const dpr = touch ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };

    const draw = (now: number) => {
      const mobile = W < 768;
      const scale = H < 520 ? 3 : mobile ? 4 : 5;
      const cx = Math.round(W / 2);
      const platY = Math.round(H * (mobile ? 0.66 : 0.68));
      const towerW = mobile ? 140 : 190;
      const over = mobile ? 14 : 20;
      const capH = mobile ? 14 : 20;
      const mw = mobile ? 18 : 26;
      const capX = cx - towerW / 2 - over;
      const capW = towerW + over * 2;
      const spriteW = SPRITE_W * scale;
      const spriteH = SPRITE_H * scale;
      const reachX = capW / 2 - mw - spriteW / 2 - 4;
      const jumpH = 11 * scale;
      const poleH = 34 * scale;

      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#a8cff0';
      for (let x = 0; x < W + 8; x += 8) {
        const h = H * 0.16 + 34 * Math.sin(x * 0.006 + 0.4) + 18 * Math.sin(x * 0.017 + 1.7);
        ctx.fillRect(x, Math.round(H - h), 8, Math.round(h) + 2);
      }

      const cloudPx = mobile ? 4 : 6;
      const span = W + 400;
      for (let k = 0; k < 6; k++) {
        const base = k * 310 + ((k * 137) % 120);
        const sx = ((base + now * 0.008 * (1 + (k % 3) * 0.35)) % span) - 200;
        const sy = H * (0.3 + ((k * 53) % 30) / 100);
        drawCloud(ctx, sx, sy, cloudPx);
      }

      const stone = '#9b978f';
      const mortar = '#86827b';
      const edge = '#6c6861';
      const light = '#b4b0a8';
      const dark = '#3b3936';
      const bw = mobile ? 24 : 32;
      const bh = mobile ? 12 : 16;
      const tx = cx - towerW / 2;
      const bodyY = platY + capH;

      ctx.fillStyle = edge;
      ctx.fillRect(tx - 2, bodyY, towerW + 4, H - bodyY);
      ctx.fillStyle = stone;
      ctx.fillRect(tx, bodyY, towerW, H - bodyY);
      ctx.fillStyle = mortar;
      for (let r = 0; bodyY + r * bh < H; r++) {
        const y = bodyY + r * bh;
        ctx.fillRect(tx, y, towerW, 2);
        for (let x = tx + (r % 2 ? bw / 2 : 0); x < tx + towerW; x += bw) ctx.fillRect(Math.round(x), y, 2, bh);
      }
      ctx.fillStyle = edge;
      ctx.fillRect(tx, bodyY, towerW, 4);
      const ww = mobile ? 14 : 20;
      const wh = mobile ? 22 : 32;
      const wy = bodyY + (mobile ? 26 : 36);
      ctx.fillStyle = dark;
      ctx.fillRect(Math.round(cx - ww / 2), wy + 4, ww, wh - 4);
      ctx.fillRect(Math.round(cx - ww / 2 + 3), wy, ww - 6, 4);

      ctx.fillStyle = edge;
      ctx.fillRect(capX - 2, platY - 2, capW + 4, capH + 4);
      ctx.fillStyle = stone;
      ctx.fillRect(capX, platY, capW, capH);
      ctx.fillStyle = light;
      ctx.fillRect(capX, platY, capW, 3);
      [capX, capX + capW - mw].forEach(mx => {
        ctx.fillStyle = edge;
        ctx.fillRect(mx - 2, platY - mw - 2, mw + 4, mw + 2);
        ctx.fillStyle = stone;
        ctx.fillRect(mx, platY - mw, mw, mw);
        ctx.fillStyle = light;
        ctx.fillRect(mx, platY - mw, mw, 3);
      });

      const t = reduce ? HOP + REST / 2 : now % CYCLE;
      let u = 1;
      let dir = 1;
      let rest = -1;
      if (t < HOP) u = t / HOP;
      else if (t < HOP + REST) rest = (t - HOP) / REST;
      else if (t < HOP * 2 + REST) { dir = -1; u = (t - HOP - REST) / HOP; }
      else { dir = -1; rest = (t - HOP * 2 - REST) / REST; }
      const hopping = rest < 0;
      const kx = cx + dir * reachX * (u * 2 - 1);
      const lift = hopping ? jumpH * 4 * u * (1 - u) : 0;
      const frame: FrameName = hopping ? 'jump' : 'idle';

      const knight = () => {
        const shadowW = (SPRITE_W - 4) * scale * (1 - (lift / jumpH) * 0.5);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(Math.round(kx - shadowW / 2), platY - 2, Math.round(shadowW), 4);
        ctx.save();
        ctx.translate(Math.round(kx), 0);
        ctx.scale(dir, 1);
        drawSprite(ctx, frame, -spriteW / 2, platY - spriteH - lift, scale);
        ctx.restore();
        if (!hopping && !reduce) {
          ctx.globalAlpha = 1 - rest;
          drawDiamond(ctx, kx, platY - spriteH - 14 - rest * 34, mobile ? 3 : 4, '#141414');
          ctx.globalAlpha = 1;
        }
      };

      const flag = () => {
        const poleTop = platY - poleH;
        ctx.fillStyle = '#2b2a28';
        ctx.fillRect(cx - 1, poleTop, 3, poleH);
        ctx.fillRect(cx - 3, poleTop - 4, 7, 4);
        ctx.fillStyle = '#b23a3a';
        const fp = mobile ? 4 : 6;
        const cols = 9;
        for (let c = 0; c < cols; c++) {
          const rows = Math.max(1, 6 - Math.round(c * 0.55));
          const sway = reduce ? 0 : Math.round(Math.sin(now / 210 - c * 0.75) * Math.min(1, c / 3) * 1.4);
          const y = poleTop + ((6 - rows) / 2) * fp + sway * (fp / 2);
          ctx.fillRect(cx + 2 + c * fp, Math.round(y), fp, rows * fp);
        }
      };

      if (dir === 1) { knight(); flag(); } else { flag(); knight(); }

      const bankPx = mobile ? 6 : 9;
      const step = CLOUD_W * bankPx * 0.8;
      const drift = (now * 0.012) % step;
      for (let x = -step - drift; x < W + step; x += step) {
        drawCloud(ctx, x, H - bankPx * 4.6 + (Math.round(x / step + now * 0.012 / step) % 2 ? bankPx : 0), bankPx);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      draw(now);
      if (visible && !reduce && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    const ro = new ResizeObserver(() => { layout(); kick(); });
    ro.observe(stage);
    const io = new IntersectionObserver(entries => {
      visible = entries.some(e => e.isIntersecting);
      if (visible) kick();
    });
    io.observe(stage);
    const onVis = () => { if (!document.hidden && visible) kick(); };
    document.addEventListener('visibilitychange', onVis);
    layout();
    kick();

    return () => {
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section id="thanks" className="relative border-t-4 border-[#141414]" style={{ zIndex: 2, background: SKY }}>
      <div ref={stageRef} className="relative h-[calc(var(--vu)*100)] overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 block" style={{ imageRendering: 'pixelated' }} aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-5 pt-20 text-center sm:pt-24">
          <p className="text-[9px] text-black/50 sm:text-[10px]" style={pixelFont}>STAGE CLEAR</p>
          <h2 className="mt-4 text-[20px] text-black sm:text-[30px]" style={pixelFont}>THANK YOU!</h2>
          <p className="mt-4 text-[12px] text-black/60 sm:text-[14px]">Thanks for making it all the way to the end.</p>
        </div>
      </div>
    </section>
  );
}
