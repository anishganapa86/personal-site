import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { drawCloud, drawDiamond, drawSprite, HEAD_TOP_ROW, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';
import { subscribe, viewport, docTop, sectionProgress, css, lockScroll, pauseScroll, requestFrame } from '../lib/scroll';
import LoadingGate, { type GateHandle } from './LoadingGate';
import { drawDesert } from './desertBackdrop';

type Item = {
  id: string;
  num: string;
  img: string;
  alt: string;
  label: string;
  sublabel: string;
  ratio: number;
  more?: { src: string; alt: string }[];
};

const ITEMS: Item[] = [
  { id: 'lego', num: '01', img: '/interest-lego.webp', alt: 'Lego collection', label: 'Lego', sublabel: 'Building & collecting', ratio: 4 / 5 },
  { id: 'noodles', num: '02', img: '/interest-noodles.webp', alt: 'Hotpot noodle dish', label: 'Noodles', sublabel: 'Trying every dish', ratio: 1, more: [
    { src: '/interest-noodles-2.webp', alt: 'Beef noodle soup with zucchini and fish cake' },
    { src: '/interest-noodles-3.webp', alt: 'Spicy braised beef noodle soup with bok choy' },
  ] },
  { id: 'pc', num: '03', img: '/interest-pc.webp', alt: 'PC setup', label: 'Tech / PC', sublabel: 'Where everything gets built', ratio: 1, more: [
    { src: '/interest-pc-2.webp', alt: 'MacBook on the desk in front of a backlit keyboard' },
  ] },
  { id: 'photo', num: '04', img: '/interest-unlv.webp', alt: 'UNLV campus', label: 'Photography', sublabel: 'Documenting places', ratio: 3 / 4, more: [
    { src: '/interest-photo-2.webp', alt: 'Orange and purple sunset clouds over a building and palm trees' },
    { src: '/interest-photo-3.webp', alt: 'Narrow city street at night with string lights in the trees' },
  ] },
  { id: 'music', num: '05', img: '/interest-viola.webp', alt: 'Playing viola', label: 'Music', sublabel: 'Viola', ratio: 3 / 2 },
  { id: 'games', num: '06', img: '/interest-gaming.webp', alt: 'Elden Ring screenshot', label: 'Video games', sublabel: 'Elden Ring & more', ratio: 4 / 5, more: [
    { src: '/interest-games-2.webp', alt: 'Expedition 33 scene on a monitor' },
    { src: '/interest-games-3.webp', alt: 'Sekiro boss fight against Genichiro' },
    { src: '/interest-games-4.webp', alt: 'Super Nintendo World mountain with question blocks' },
  ] },
];

const LOOT = ITEMS.length - 1;

const SKY = '#7cb8ee';
const touch = window.matchMedia('(pointer: coarse)').matches;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

const T_LEAP = 650;
const T_LAND = 1550;
const T_ZOOM = 1750;
const T_STEP = 2200;
const T_LOOP = 2650;
const FW0 = T_LOOP + 150;
const FW_GAP = 380;
const FW_RISE = 520;
const FW_BURST = 1100;
const FW_CYCLE = 6 * FW_GAP + FW_RISE + FW_BURST + 1600;
const FW_SPOTS: [number, number][] = [[0.17, 0.42], [0.83, 0.36], [0.27, 0.24], [0.73, 0.2], [0.09, 0.27], [0.91, 0.47]];
const FW_COLORS = ['#e23b3b', '#f2c230', '#4d8ff0', '#3aa04a', '#ff8ad8', '#fbfaf7'];

const hexRgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixHex = (a: string, b: string, t: number) => {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};
const HOP = 700;
const REST = 420;
const CYCLE = (HOP + REST) * 2;
const STEPS = 3;
const ALERT = 300;
const FLY0 = 200;
const LAND = 640;
const HOP1 = 900;
const CLASH = 1060;
const RECOIL = 1320;
const ANTIC0 = RECOIL;
const ANTIC = 1500;
const LUNGE = 70;
const SWEEP_MS = 110;
const LINGER = 90;
const FADE_MS = 170;
const HIT = ANTIC + LUNGE;
const STUN = 190;
const BOOM = HIT + STUN;
const SHAKE = 300;
const DROP0 = BOOM + 30;
const DROP1 = BOOM + 260;
const BOUNCE = 140;
const OPEN = BOOM + 420;
const LOOT_CARD = OPEN + 40;
const FIGHT_END = OPEN + 420;
const RET0 = BOOM + 80;
const RET1 = BOOM + 330;
const LOCK_MS = OPEN + 220;
const LEGO = 0;
const NOODLES = 1;
const N_LIFT = 520;
const N_CARD = 760;
const N_END = 1500;
const BOWL = [
  '............................OGgGGGGO..........',
  '............................OGGGgGGO..........',
  '............................OgGGGGgO..........',
  '.................OOOOOOOOOOOOGGgGGGO..........',
  '.........OOOOOOOOLLLLLLLLLLLLGGGGgGOO.........',
  '.....OOOOLLLLLLRRRRRRRRRRRRRRGgGGGGLLOOOO.....',
  '...OOLLLRRRRRRRRRRRRRRRRRRRRRGGGgGGRRRLLLOO...',
  '.OOLLRRRRRRBBBBBBBBBBBBBBBBBBgGGGGgRRRRRRLLOO.',
  'OLLRRREEEEEEBVvBBVvBBBVvBBBBBGGgGGGBBBBBRRRLLO',
  'OLRBBEVvYYYEEbNnNbbNNBNNBBBBPppppppPPPPPBBBRLO',
  'OLRBBEEYYoYEENbNbnNbVvbbNBBPpfpppPpfffppPBBRLO',
  'OjjLMMEEEoEEbbNbnNbnbbWWWKWWPppppPppppppPBLzzO',
  'OjjjjLMBBBBBVvBBNBnyNnWWKWKWVvPPPVvPPPPMMzzzzO',
  '.OjjjjjjjLLLBBBBBBBBBBBBBBBBBBBBBBLLLzMzzzzzO.',
  '.OjjjjjjjjkkkkkkkLLLLLLLLLLLLkkkkkzzzzzzzzzzO.',
  '..OjjjjjjjkkqqkkkkkkkkkkkkkkkkkkkkzzzzzzzzzO..',
  '..OjjjjjjjjkkqqkkkkkkkkkkkkkkkkkkkzzzzzzzzzO..',
  '...OrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrO...',
  '....OwrrrwrrrwrrrwrrrwrrrwrrrwrrrwrrrwrrrO....',
  '.....OrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrO.....',
  '......OjjjjjjkkqkkkkkkkkkkkkkkkkzzzzzzzO......',
  '.......OjjjjjjkqqkkkkkkkkkkkkkkzzzzzzzO.......',
  '........OOjjjjjkkkkkkkkkkkkkkkzzzzzzOO........',
  '..........OjjjjjkkkkkkkkkkkkkzzzzzzO..........',
  '...........OOOjjjkkkkkkkkkkkzzzzOOO...........',
  '.............OkkkkkkkkkkkkkzzzzzO.............',
  '.............OkkkkkkkkkkkkkzzzzzO.............',
  '.............OkkkkkkkkkkkkkzzzzzO.............',
  '.............OkkkkkkkkkkkkkzzzzzO.............',
  '..............OOOOOOOOOOOOOOOOOO..............',
];
const BOWL_PAL: Record<string, string> = {
  O: '#141414', L: '#e9e4da', R: '#2a2624', B: '#c9883c', b: '#dba455', y: '#f3c86a',
  k: '#2f2b29', j: '#1f1c1b', z: '#191716', q: '#5d5753', r: '#a32d22', w: '#f2ebdd',
  N: '#f4dc94', n: '#d8b86a', P: '#8a4630', p: '#c47a5c', f: '#f0d3bd',
  E: '#fbf6ea', e: '#e6dccb', Y: '#f2a227', o: '#e0781a', W: '#fbf7f2', K: '#e0708e',
  G: '#1d2a1e', g: '#2e3f2c', V: '#7cc35a', v: '#4f8f35', M: '#c9a35a',
};
const L_STEP = 110;
const L_FALL = 230;
const L_CARD = 1000;
const L_END = 1500;
const BRICKS: [number, number, number, string][] = [
  [-6, 0, 4, '#c91a09'],
  [-2, 0, 4, '#0055bf'],
  [2, 0, 4, '#f2cd37'],
  [-4, 1, 4, '#58ab41'],
  [0, 1, 4, '#c91a09'],
  [-2, 2, 4, '#f2cd37'],
  [-1, 3, 2, '#0055bf'],
];
const L_DONE = (BRICKS.length - 1) * L_STEP + L_FALL;
const PC = 2;
const PC_ON = 170;
const PC_BAR0 = 560;
const PC_BAR1 = 900;
const PC_FLASH = 930;
const PC_CARD = 990;
const PC_END = 1500;

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

const SLIME_IDLE = [
  '.....OOOO.....',
  '...OOGGGGOO...',
  '..OGGHHGGGGO..',
  '.OGGHHGGGGGGO.',
  '.OGGGGGGGGGGO.',
  'OGGGKGGGGKGGGO',
  'OGGGKGGGGKGGGO',
  'OGGGGGGGGGGGGO',
  'ODGGGGGGGGGGDO',
  '.OOOOOOOOOOOO.',
];

const SLIME_SQUASH = [
  '..............',
  '..............',
  '....OOOOOO....',
  '..OOGGHHGGOO..',
  '.OGGHHGGGGGGO.',
  'OGGGKGGGGKGGGO',
  'OGGGKGGGGKGGGO',
  'OGGGGGGGGGGGGO',
  'ODGGGGGGGGGGDO',
  'OOOOOOOOOOOOOO',
];

const SLIME_PAL: Record<string, string> = { O: '#141414', G: '#79c466', H: '#c4ecb4', D: '#4d8f40', K: '#141414' };
const FLASH_PAL: Record<string, string> = { O: '#141414', G: '#fbfaf7', H: '#fbfaf7', D: '#d8d3c9', K: '#141414' };

const BAT_UP = [
  'O..............O',
  'OO............OO',
  'OWO...O..O...OWO',
  'OWWO..OOOO..OWWO',
  'OWWWOOBBBBOOWWWO',
  '.OWWOBEBBEBOWWO.',
  '..OOOBBBBBBOOO..',
  '.....OBFFBO.....',
  '......OOOO......',
  '................',
];

const BAT_DOWN = [
  '................',
  '................',
  '......O..O......',
  '......OOOO......',
  '....OOBBBBOO....',
  '.OOWOBEBBEBOWOO.',
  'OWWWOBBBBBBOWWWO',
  'OWWO.OBFFBO.OWWO',
  'OWO...OOOO...OWO',
  'OO............OO',
];

const BAT_PAL: Record<string, string> = { O: '#141414', W: '#5d4a82', B: '#3b2f56', E: '#ff5a5a', F: '#fbfaf7' };
const BAT_FLASH: Record<string, string> = { O: '#141414', W: '#fbfaf7', B: '#fbfaf7', E: '#141414', F: '#141414' };

const VIOLA = [
  '....OOO....',
  '...OSSSO...',
  '....OSO....',
  '...OOSOO...',
  '....OSO....',
  '...OOSOO...',
  '....ONO....',
  '....ONO....',
  '....ONO....',
  '....ONO....',
  '....ONO....',
  '..OOBNBOO..',
  '.OBBBNBBBO.',
  '.OHBBNBBBO.',
  '.OHBBNBBBO.',
  '..OBBNBBO..',
  '..OBFNFBO..',
  '..OBFNFBO..',
  '.OHBBNBBBO.',
  '.OHBBYBBBO.',
  'OHBBBTBBBBO',
  'OHBBBTBBBBO',
  '.OBBBTBBBO.',
  '..OBBBBBO..',
  '...OOOOO...',
];
const VIOLA_PAL: Record<string, string> = { O: '#141414', S: '#6b3a1c', N: '#1c1a19', B: '#a8561f', H: '#d1843f', F: '#141414', Y: '#e8d9b5', T: '#1c1a19' };

const CHEST_SHUT = [
  '.OOOOOOOOOO.',
  'OWWWWWWWWWWO',
  'OWWWWWWWWWWO',
  'OOOOOYYOOOOO',
  'OWWWWYYWWWWO',
  'OWWWWWWWWWWO',
  'OWWWWWWWWWWO',
  'OOOOOOOOOOOO',
];

const CHEST_OPEN = [
  '.OOOOOOOOOO.',
  'OWWWWWWWWWWO',
  'OOOOOOOOOOOO',
  'OYYYYYYYYYYO',
  'OWWWWYYWWWWO',
  'OWWWWWWWWWWO',
  'OWWWWWWWWWWO',
  'OOOOOOOOOOOO',
];

const CHEST_PAL: Record<string, string> = { O: '#141414', W: '#9a6a3a', Y: '#f2c94c' };

function drawGrid(ctx: CanvasRenderingContext2D, grid: string[], pal: Record<string, string>, x: number, y: number, px: number) {
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(Math.round(x + c * px), Math.round(y + r * px), px, px);
    }
  }
}

const PHOTO = 3;
const MUSIC = 4;
const P_FLASH = 260;
const P_CARD = 720;
const P_END = 1400;
const S_ON = 260;
const S_CARD = 620;
const S_OFF = 1700;
const S_END = 2000;
const LAND_MS = 380;

const CAMERA = [
  '...OOOO.........',
  '.OOOOOOOOOOOOOO.',
  'OKKKKKKKKKKKKKKO',
  'OKWWKKKKOOOKKKKO',
  'OKKKKKKOLLLOKKKO',
  'OKKKKKOLLWLLOKKO',
  'OKKKKKOLLLLLOKKO',
  'OKKKKKKOLLLOKKKO',
  'OKKKKKKKOOOKKKKO',
  '.OOOOOOOOOOOOOO.',
];
const CAMERA_PAL: Record<string, string> = { O: '#141414', K: '#3d3b38', W: '#fbfaf7', L: '#6aa7d8' };

const NOTE = [
  '...XXXX',
  '...X..X',
  '...X..X',
  '...X...',
  '.XXX...',
  'XXXX...',
  'XXXX...',
  '.XX....',
];

type Arc = { xa: number; xb: number; ha: number; hb: number; peak: number };
type Column = { x: number; h: number };

const thumbOf = (src: string) => `/thumbs${src}`;

function Lightbox({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const [idx, setIdx] = useState(0);
  const touchX = useRef<number | null>(null);
  const shots = item ? [{ src: item.img, alt: item.alt }, ...(item.more ?? [])] : [];
  const n = shots.length;
  const go = useCallback((d: number) => setIdx(i => (n ? (i + d + n) % n : 0)), [n]);

  useEffect(() => { setIdx(0); }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    lockScroll(true);
    return () => { document.removeEventListener('keydown', onKey); lockScroll(false); };
  }, [item, onClose, go]);

  useEffect(() => {
    if (n < 2) return;
    const next = new Image();
    next.src = shots[(idx + 1) % n].src;
  }, [idx, n]);

  if (!item) return null;
  const cur = shots[Math.min(idx, n - 1)];
  const arrow = 'flex h-10 w-10 items-center justify-center border-[3px] border-black bg-white text-black shadow-[3px_3px_0_#000] transition-transform hover:-translate-y-0.5';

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
        <div
          className="relative"
          onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={e => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          }}
        >
          <img key={cur.src} src={cur.src} alt={cur.alt} decoding="async" className="block w-full border-4 border-white object-contain" style={{ maxHeight: n > 1 ? '64vh' : '78vh', background: '#111', imageRendering: 'auto', animation: 'fadeUp 0.2s ease both' }} />
          {n > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`absolute left-3 top-1/2 -translate-y-1/2 ${arrow}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="square"><path d="M15 5 8 12l7 7" /></svg>
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`absolute right-3 top-1/2 -translate-y-1/2 ${arrow}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="square"><path d="m9 5 7 7-7 7" /></svg>
              </button>
            </>
          )}
        </div>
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
          <span className="text-[11px] uppercase tracking-[0.14em] text-white/50">{n > 1 ? `${idx + 1} / ${n}` : item.sublabel}</span>
        </div>
        {n > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {shots.map((sh, i) => (
              <button
                key={sh.src}
                type="button"
                onClick={() => setIdx(i)}
                aria-label={`Photo ${i + 1}`}
                className={`h-14 w-14 shrink-0 overflow-hidden border-[3px] transition-[opacity,transform] sm:h-16 sm:w-16 ${i === idx ? 'border-white opacity-100' : 'border-white/25 opacity-55 hover:opacity-90'}`}
              >
                <img src={thumbOf(sh.src)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default function Interests() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gateRef = useRef<GateHandle>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const countRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const thanksRef = useRef<HTMLDivElement>(null);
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
    let groundCache: { key: string; c: HTMLCanvasElement } | null = null;
    let dpr = 1;
    let gateLen = 1;
    let runLen = 1;
    let endLen = 1;
    let endX = 0;
    let platY = 0;
    let poleH = 0;
    let towerW = 0;
    let capOver = 0;
    let merlon = 0;
    let flagPx = 4;
    let zoomMax = 1.7;
    let partying = false;
    let lastPaint = 0;
    let footH = 0;
    let LH = 0;
    let svhProbe: HTMLDivElement | null = null;
    let cut = 0;
    let t0 = NaN;
    let step = 40;
    let arcs: Arc[] = [];
    let columns: Column[] = [];
    let pitA = 0;
    let pitB = 0;
    let coins: { x: number; h: number }[] = [];
    let slimeX = 0;
    let atkX = 0;
    let slashT0 = NaN;
    let photoT0 = NaN;
    let pcT0 = NaN;
    let legoT0 = NaN;
    let noodT0 = NaN;
    let hitWX = 0;
    let lootX = 0;
    let stageT0 = NaN;
    let landT0 = NaN;
    let stageHold = 0;
    let stW = 200;
    let camD = 60;
    let locked = false;
    let lockTimer = 0;
    let camAtk = 0;
    let holdLen = 0;
    let slimePx = 4;
    let skyX = 0;
    const cardW: number[] = [];
    const anchorTop: number[] = [];

    const blockBottom = () => groundY - jumpH - (SPRITE_H - HEAD_TOP_ROW) * scale;
    const chestH = () => CHEST_SHUT.length * slimePx;
    const camPx = () => (mobile ? 3 : 4);
    const tripodH = () => (mobile ? 26 : 40);
    const camTop = () => groundY - tripodH() - CAMERA.length * camPx();
    const deskH = () => 9 * camPx();
    const legoPx = () => (mobile ? 1 : 2);
    const bowlPx = () => (mobile ? 2 : 3);
    const noodTop = () => groundY - bowlPx() * (BOWL.length + 20);
    const legoTop = () => groundY - Math.round(3.2 * legoPx()) - 4 * Math.round(9.6 * legoPx()) - 2 * legoPx();
    const pcTop = () => groundY - deskH() - 15 * camPx();
    const stH = () => Math.round(LH * (mobile ? 0.3 : 0.34));
    const batPx = () => (mobile ? 3 : 5);

    const pathAt = (wx: number) => {
      let h = 0;
      for (const a of arcs) {
        if (wx < a.xa) break;
        if (wx <= a.xb) {
          const u = (wx - a.xa) / (a.xb - a.xa);
          return { h: a.ha + (a.hb - a.ha) * u + a.peak * 4 * u * (1 - u), air: true };
        }
        h = a.hb;
      }
      return { h, air: false };
    };

    const floorAt = (wx: number) => {
      if (wx > pitA && wx < pitB) return -1;
      for (const c of columns) if (wx >= c.x && wx < c.x + step) return c.h;
      return 0;
    };

    const layout = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const widthChanged = w !== lastW;
      const sizeChanged = widthChanged || h !== lastH;
      lastW = w;
      lastH = h;
      W = w;
      H = h;
      if (touch && !svhProbe) {
        svhProbe = document.createElement('div');
        svhProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
        document.body.appendChild(svhProbe);
      }
      const svh = svhProbe?.offsetHeight || window.innerHeight;
      LH = touch ? Math.min(H, svh, window.innerHeight) : H;
      mobile = W < 768 || LH < 560;
      if (sizeChanged) {
        dpr = 1;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        lastKey = '';
      }
      scale = mobile ? 3 : 5;
      slimePx = mobile ? 4 : 6;
      groundY = LH - (mobile ? 64 : 84);
      charX = W * (mobile ? 0.18 : 0.26);
      spacing = mobile ? Math.max(W * 0.62, 230) : Math.max(W * 0.3, 380);
      blockSize = mobile ? 36 : 56;
      jumpH = mobile ? 62 : 92;
      reach = mobile ? 72 : 100;
      step = mobile ? 32 : 48;
      const canyon = mobile ? 130 : 210;

      const x0 = charX + W * (mobile ? 0.55 : 0.4);
      const b0 = x0;
      const b1 = x0 + spacing;
      const su = b1 + spacing * 0.6;
      pitA = su + (STEPS + 1) * step;
      pitB = pitA + canyon;
      const down0 = pitB + 2 * step;
      const descEnd = down0 + (STEPS - 1) * step;
      const b2 = descEnd + spacing * 0.55;
      blocks = [b0, b1, b2, b2 + spacing, b2 + spacing * 2];
      slimeX = blocks[blocks.length - 1] + spacing * 1.05 + blockSize * 2;
      const spriteW = SPRITE_W * scale;
      const slimeW = SLIME_IDLE[0].length * slimePx;
      atkX = slimeX - (spriteW / 2 + slimeW / 2 + (mobile ? 8 : 14));
      hitWX = atkX + spriteW * 1.3;
      lootX = hitWX + (mobile ? 14 : 26);

      columns = [];
      for (let k = 0; k < STEPS; k++) columns.push({ x: su + k * step, h: (k + 1) * step });
      columns.push({ x: su + STEPS * step, h: STEPS * step });
      columns.push({ x: pitB, h: STEPS * step });
      columns.push({ x: pitB + step, h: STEPS * step });
      for (let j = 0; j < STEPS - 1; j++) columns.push({ x: down0 + j * step, h: (STEPS - 1 - j) * step });

      arcs = [];
      for (let k = 0; k < STEPS; k++) {
        const L = su + k * step;
        arcs.push({ xa: L - step * 0.5, xb: L + step * 0.5, ha: k * step, hb: (k + 1) * step, peak: step * 0.45 });
      }
      const top3 = STEPS * step;
      const leap = { xa: pitA - step * 0.5, xb: pitB + step * 0.5, ha: top3, hb: top3, peak: jumpH * 1.15 };
      arcs.push(leap);
      for (let j = 0; j < STEPS; j++) {
        const D = down0 + j * step;
        arcs.push({ xa: D - step * 0.5, xb: D + step * 0.5, ha: (STEPS - j) * step, hb: (STEPS - 1 - j) * step, peak: step * 0.35 });
      }
      stW = mobile ? 230 : 380;
      camD = SPRITE_W * scale * 1.8;
      arcs.sort((a, b) => a.xa - b.xa);

      coins = [];
      const nCoins = mobile ? 4 : 5;
      const spriteH = SPRITE_H * scale;
      for (let i = 0; i < nCoins; i++) {
        const u = 0.18 + (0.64 * i) / (nCoins - 1);
        const cx = leap.xa + (leap.xb - leap.xa) * u;
        coins.push({ x: cx, h: top3 + leap.peak * 4 * u * (1 - u) + spriteH * 0.55 });
      }

      camEnd = lootX - charX + spacing * 1.2;
      skyX = camEnd * 0.12 + W * 0.3;
      gateLen = viewport.h * 0.3;
      camAtk = atkX - charX;
      holdLen = viewport.h * 0.45;
      stageHold = viewport.h * 0.35;
      runLen = camEnd * 1.1 + holdLen + stageHold;
      endLen = viewport.h * 0.55;
      endX = camEnd + W * 0.7;
      towerW = mobile ? 140 : 190;
      capOver = mobile ? 14 : 20;
      merlon = mobile ? 18 : 26;
      flagPx = mobile ? 3 : 5;
      zoomMax = mobile ? 1.3 : 1.4;
      platY = groundY - Math.round(LH * 0.34);
      const foot = section.nextElementSibling;
      footH = foot instanceof HTMLElement && foot.tagName === 'FOOTER' ? foot.offsetHeight : 0;
      const seen = Math.min(window.innerHeight, window.visualViewport?.height ?? Infinity, document.documentElement.clientHeight);
      cut = Math.max(0, Math.round(H - seen));
      poleH = Math.round(Math.max((H - cut - footH) * 0.26, SPRITE_H * scale + flagPx * 6 + 40));
      if (widthChanged || !section.style.height) section.style.height = `${Math.round(viewport.h + gateLen + runLen + endLen)}px`;
      css(section, 'margin-bottom', `${-footH}px`);
      css(thanksRef.current, 'transform', `translateY(${cut}px)`);
      top = docTop(section);
      height = section.offsetHeight;

      const bTop = blockBottom() - blockSize;
      ITEMS.forEach((item, i) => {
        anchorTop[i] = i === LOOT ? groundY - chestH() - 18 : i === LEGO ? legoTop() - 10 : i === NOODLES ? noodTop() - 10 : i === PC ? pcTop() - 10 : i === PHOTO ? camTop() - 10 : i === MUSIC ? groundY - stH() - 22 : bTop;
        const el = cardRefs.current[i];
        if (!el) return;
        const short = LH < 560;
        const availH = Math.min(anchorTop[i], bTop + (mobile ? 30 : 50)) - 26 - (short ? 6 : mobile ? 96 : 116);
        const baseW = mobile ? Math.min(W - 48, 250) : 320;
        const imgW = Math.max(short ? 90 : 120, Math.min(baseW, (availH - (mobile ? 46 : 54)) * item.ratio));
        cardW[i] = imgW;
        css(el, 'width', `${imgW}px`);
      });
    };


    const drawHard = (x: number, y: number, s: number) => {
      const b = mobile ? 3 : 4;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
      ctx.fillStyle = '#c98a5e';
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      ctx.fillStyle = '#e2aa7c';
      ctx.fillRect(x + 1, y + 1, s - 2, b);
      ctx.fillRect(x + 1, y + 1, b, s - 2);
      ctx.fillStyle = '#9c623e';
      ctx.fillRect(x + 1, y + s - 1 - b, s - 2, b);
      ctx.fillRect(x + s - 1 - b, y + 1, b, s - 2);
      ctx.fillStyle = '#b5764c';
      ctx.fillRect(x + 1 + b, y + Math.round(s * 0.42), s - 2 - b * 2, 2);
      ctx.fillRect(x + 1 + b + Math.round(s * 0.28), y + Math.round(s * 0.7), Math.round(s * 0.34), 2);
    };

    const drawTerrain = (cam: number) => {
      const TP = mobile ? 192 : 288;
      const gh = H - groundY;
      const gkey = `${W}|${gh}|${TP}|${dpr}`;
      if (groundCache?.key !== gkey) {
        const gw = W + TP * 2;
        const c = document.createElement('canvas');
        c.width = Math.ceil(gw * dpr);
        c.height = Math.ceil(gh * dpr);
        const g = c.getContext('2d');
        if (g) {
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
          const sand = mobile ? 10 : 14;
          const strata = ['#b97a4e', '#a86b43', '#c4865a', '#9a5e3a'];
          let y = sand;
          let i = 0;
          while (y < gh) {
            const th = (mobile ? 12 : 16) + ((i * 7) % 3) * (mobile ? 3 : 4);
            g.fillStyle = strata[i % strata.length];
            g.fillRect(0, y, gw, th + 6);
            g.fillStyle = 'rgba(0,0,0,0.12)';
            for (let x = 0; x < gw; x += 4) {
              const wob = Math.round(2 * Math.sin((Math.PI * 2 * (i + 2) * x) / TP + i));
              g.fillRect(x, y + wob, 4, 2);
            }
            y += th;
            i++;
          }
          g.fillStyle = '#d9b37d';
          g.fillRect(0, 0, gw, sand);
          g.fillStyle = '#ecd3a4';
          g.fillRect(0, 0, gw, 3);
          g.fillStyle = '#b98e5c';
          g.fillRect(0, sand - 2, gw, 2);
          for (let x = 0; x < gw; x += 9) {
            const k = (x * 7919) % 97;
            if (k % 3) continue;
            g.fillStyle = k % 2 ? '#c49a66' : '#efdcb6';
            g.fillRect(x + (k % 5), 4 + (k % (sand - 7)), k % 4 ? 2 : 3, 2);
          }
          for (let x = 0; x < gw; x += 23) {
            const k = (x * 104729) % 89;
            if (k % 4) continue;
            g.fillStyle = '#8f5a38';
            g.fillRect(x, sand + 8 + (k % 40), mobile ? 4 : 6, mobile ? 3 : 4);
            g.fillStyle = '#c99366';
            g.fillRect(x, sand + 8 + (k % 40), mobile ? 4 : 6, 1);
          }
        }
        groundCache = { key: gkey, c };
      }
      const gc = groundCache.c;
      ctx.drawImage(gc, -Math.round(((cam % TP) + TP) % TP), groundY, gc.width / dpr, gc.height / dpr);

      const pa = Math.round(pitA - cam);
      const pb = Math.round(pitB - cam);
      if (pb > 0 && pa < W) {
        ctx.fillStyle = '#3a2418';
        ctx.fillRect(pa, groundY, pb - pa, H - groundY);
        ctx.fillStyle = '#4a2e1e';
        for (let y = groundY + 12; y < H; y += 18) ctx.fillRect(pa, y, pb - pa, 3);
        ctx.fillStyle = '#26170f';
        ctx.fillRect(pa, groundY, pb - pa, 8);
        ctx.fillStyle = '#141414';
        ctx.fillRect(pa - 3, groundY, 3, H - groundY);
        ctx.fillRect(pb, groundY, 3, H - groundY);
      }

      columns.forEach(c => {
        const sx = Math.round(c.x - cam);
        if (sx > W + step || sx < -step * 2) return;
        for (let y = groundY - step; y >= groundY - c.h - 0.5; y -= step) drawHard(sx, Math.round(y), step);
      });
    };

    const slimeDims = () => ({ gw: SLIME_IDLE[0].length * slimePx, gh: SLIME_IDLE.length * slimePx });

    const slimeAt = (t: number, cam: number) => {
      const { gh } = slimeDims();
      const sw = SPRITE_W * scale;
      const sh = SPRITE_H * scale;
      const top0 = groundY - gh;
      const standX = hitWX + sw * 1.1;
      const clashX = atkX + sw * 0.95;
      if (t < LAND) {
        const u = clamp01((t - FLY0) / (LAND - FLY0));
        const e = 1 - (1 - u) * (1 - u);
        const startX = cam + W + gh * 2;
        return { x: startX + (standX - startX) * e, top: top0 - H * 0.22 * 4 * u * (1 - u), squash: false, lines: true, flash: false };
      }
      if (t < HOP1) {
        const u = (t - LAND) / (HOP1 - LAND);
        const hop = Math.abs(Math.sin(u * Math.PI * 2)) * sh * 0.16;
        return { x: standX, top: top0 - hop, squash: t - LAND < 90 || hop < 2, lines: false, flash: false };
      }
      if (t < CLASH) {
        const u = (t - HOP1) / (CLASH - HOP1);
        return { x: standX + (clashX - standX) * u * u, top: top0 - sh * 0.35 * 4 * u * (1 - u), squash: false, lines: true, flash: false };
      }
      if (t < RECOIL) {
        const u = (t - CLASH) / (RECOIL - CLASH);
        const e = 1 - (1 - u) * (1 - u);
        return { x: clashX + (hitWX - clashX) * e, top: top0 - sh * 0.45 * 4 * u * (1 - u), squash: u > 0.9, lines: false, flash: t - CLASH < 90 };
      }
      if (t < HIT) return { x: hitWX, top: top0, squash: Math.floor(t / 110) % 2 === 0, lines: false, flash: false };
      const k = smooth((t - HIT) / STUN);
      return { x: hitWX + (lootX - hitWX) * k, top: top0 - k * (mobile ? 8 : 14), squash: false, lines: false, flash: true };
    };

    const batAt = (t: number, cam: number, now: number) => {
      const sw = SPRITE_W * scale;
      const sh = SPRITE_H * scale;
      const hoverY = groundY - sh * 1.45;
      const standX = hitWX + sw * 1.9;
      const diveX = atkX + sw * 1.15;
      const strikeX = hitWX + sw * 0.5;
      const strikeY = groundY - sh * 1.08;
      const bob = reduce ? 0 : Math.sin(now / 130) * (mobile ? 3 : 5);
      if (t < LAND) {
        const u = clamp01((t - FLY0 + 80) / (LAND - FLY0 + 80));
        const e = 1 - (1 - u) * (1 - u);
        const startX = cam + W + 80;
        return { x: startX + (standX - startX) * e, top: hoverY - H * 0.14 * (1 - e) + bob, flash: false, lines: true };
      }
      if (t < HOP1) return { x: standX, top: hoverY + bob, flash: false, lines: false };
      if (t < CLASH) {
        const u = (t - HOP1) / (CLASH - HOP1);
        return { x: standX + (diveX - standX) * u * u, top: hoverY + sh * 0.45 * Math.sin(u * Math.PI * 0.5), flash: false, lines: true };
      }
      if (t < RECOIL) {
        const u = (t - CLASH) / (RECOIL - CLASH);
        const e = 1 - (1 - u) * (1 - u);
        return { x: diveX + (strikeX - diveX) * e, top: hoverY - sh * 0.25 * Math.sin(u * Math.PI) + bob, flash: t - CLASH < 90, lines: false };
      }
      if (t < HIT) {
        const u = clamp01((t - RECOIL) / (ANTIC - RECOIL));
        return { x: strikeX, top: hoverY + (strikeY - hoverY) * smooth(u) + bob * 0.5, flash: false, lines: false };
      }
      const k = smooth((t - HIT) / STUN);
      const endX = lootX + sw * 0.35;
      return { x: strikeX + (endX - strikeX) * k, top: strikeY - k * (mobile ? 10 : 18), flash: true, lines: false };
    };

    const drawBat = (t: number, cam: number, now: number) => {
      const bp = batPx();
      const bw = BAT_UP[0].length * bp;
      const b = batAt(t, cam, now);
      const sx = b.x - cam;
      const fast = t >= HOP1 && t < CLASH;
      const up = Math.floor(now / (fast ? 55 : 95)) % 2 === 0;
      if (b.lines) {
        ctx.fillStyle = '#fbfaf7';
        ctx.globalAlpha = 0.6;
        for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(sx + bw / 2 + 4 + i * 6), Math.round(b.top + bp * (3 + i * 2)), Math.round((mobile ? 16 : 26) * (1 - i * 0.2)), 2);
        ctx.globalAlpha = 1;
      }
      const flash = b.flash && (t < HIT || Math.floor(now / 45) % 2 === 0);
      drawGrid(ctx, up ? BAT_UP : BAT_DOWN, flash ? BAT_FLASH : BAT_PAL, sx - bw / 2, b.top, bp);
    };

    const drawClash = (x: number, y: number, t: number) => {
      if (t < 0 || t > 260 || reduce) return;
      const u = t / 260;
      const px = mobile ? 3 : 4;
      ctx.globalAlpha = 1 - u;
      if (u < 0.25) {
        const r = Math.round((mobile ? 10 : 16) * (1 - u * 2));
        ctx.fillStyle = '#fff6c9';
        ctx.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), r, r);
      }
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const d = (mobile ? 10 : 16) + u * (mobile ? 30 : 48);
        ctx.fillStyle = i % 2 ? '#f2c94c' : '#fbfaf7';
        ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.8), px, px);
      }
      ctx.globalAlpha = 1;
    };

    const drawSlimeFight = (t: number, cam: number, now: number) => {
      const { gw, gh } = slimeDims();
      if (t < FLY0) return;
      if (t < BOOM) {
        const sp = slimeAt(t, cam);
        const sx = sp.x - cam;
        if (t < HIT) {
          ctx.fillStyle = '#fbfaf7';
          for (let i = 0; i < (sp.lines ? 5 : 0); i++) {
            const len = (mobile ? 24 : 40) * (0.6 + (i % 3) * 0.25);
            ctx.globalAlpha = 0.7;
            ctx.fillRect(Math.round(sx + gw / 2 + 6 + (i % 2) * 10), Math.round(sp.top + gh * (0.15 + i * 0.17)), Math.round(len), 2);
          }
          ctx.globalAlpha = 1;
          drawGrid(ctx, sp.squash ? SLIME_SQUASH : SLIME_IDLE, sp.flash ? FLASH_PAL : SLIME_PAL, sx - gw / 2, sp.top, slimePx);
        } else {
          drawGrid(ctx, Math.floor(now / 45) % 2 ? SLIME_SQUASH : SLIME_IDLE, FLASH_PAL, sx - gw / 2, sp.top, slimePx);
        }
        drawBat(t, cam, now);
        return;
      }
      const bx = lootX - cam;
      const by = groundY - gh / 2 - (mobile ? 8 : 14);
      const u = (t - BOOM) / 520;
      if (u < 1) {
        if (u < 0.45) {
          const r = (mobile ? 20 : 30) + u * (mobile ? 90 : 150);
          const px = mobile ? 3 : 4;
          ctx.fillStyle = '#fbfaf7';
          ctx.globalAlpha = 1 - u / 0.45;
          for (let a = 0; a < Math.PI * 2; a += 0.16) ctx.fillRect(Math.round(bx + Math.cos(a) * r), Math.round(by + Math.sin(a) * r * 0.8), px, px);
          ctx.globalAlpha = 1;
        }
        if (u < 0.12) {
          ctx.fillStyle = '#fbfaf7';
          const c = Math.round((mobile ? 26 : 40) * (1 - u / 0.12) + 8);
          ctx.fillRect(Math.round(bx - c / 2), Math.round(by - c / 2), c, c);
        }
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.2;
          const sp = (mobile ? 90 : 150) * (0.55 + ((i * 37) % 10) / 20);
          const x = bx + Math.cos(a) * sp * u;
          const y = by + Math.sin(a) * sp * u * 0.85 + 260 * u * u;
          if (y > groundY) continue;
          const sz = slimePx * (i % 4 === 0 ? 2.5 : i % 2 ? 1.5 : 1);
          ctx.globalAlpha = 1 - u * 0.85;
          ctx.fillStyle = i % 4 === 0 ? '#fbfaf7' : i % 3 === 0 ? '#c4ecb4' : i % 2 ? '#79c466' : '#4d8f40';
          ctx.fillRect(Math.round(x), Math.round(y), Math.round(sz), Math.round(sz));
        }
        ctx.globalAlpha = 1;
        const bb = batAt(BOOM - 1, cam, 0);
        const bx2 = bb.x - cam;
        const by2 = bb.top + (BAT_UP.length * batPx()) / 2;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + 0.4;
          const sp = (mobile ? 60 : 100) * (0.6 + ((i * 29) % 10) / 22);
          const x = bx2 + Math.cos(a) * sp * u;
          const y = by2 + Math.sin(a) * sp * u * 0.85 + 220 * u * u;
          if (y > groundY) continue;
          ctx.globalAlpha = 1 - u * 0.85;
          ctx.fillStyle = i % 4 === 0 ? '#fbfaf7' : i % 2 ? '#5d4a82' : '#8b74b8';
          const sz = batPx() * (i % 4 === 0 ? 2 : 1.5);
          ctx.fillRect(Math.round(x), Math.round(y), Math.round(sz), Math.round(sz));
        }
        ctx.globalAlpha = 1;
      }
    };

    const drawLootChest = (t: number, cam: number) => {
      if (t < DROP0) return;
      const cw = CHEST_SHUT[0].length * slimePx;
      const ch = chestH();
      const { gh } = slimeDims();
      const sx = lootX - cam;
      const startTop = groundY - gh / 2 - (mobile ? 8 : 14) - ch / 2;
      const restTop = groundY - ch;
      let top = restTop;
      if (t < DROP1) {
        const u = (t - DROP0) / (DROP1 - DROP0);
        top = startTop + (restTop - startTop) * u * u;
      } else if (t < DROP1 + BOUNCE) {
        const u = (t - DROP1) / BOUNCE;
        top = restTop - Math.sin(u * Math.PI) * (mobile ? 8 : 14);
      }
      const shadowK = clamp01((top - startTop) / Math.max(1, restTop - startTop));
      ctx.fillStyle = `rgba(0,0,0,${(0.25 * shadowK).toFixed(3)})`;
      ctx.fillRect(Math.round(sx - cw * 0.45), groundY - 2, Math.round(cw * 0.9), 4);
      const opened = t >= OPEN;
      drawGrid(ctx, opened ? CHEST_OPEN : CHEST_SHUT, CHEST_PAL, sx - cw / 2, top, slimePx);
      if (opened && t < OPEN + 420 && !reduce) {
        const v = (t - OPEN) / 420;
        ctx.globalAlpha = 1 - v;
        drawDiamond(ctx, sx, restTop - 14 - v * 50, mobile ? 3 : 5, '#f2c94c');
        ctx.globalAlpha = 1;
      }
    };

    const drawAlert = (kx: number, kTop: number, t: number) => {
      if (t < 0 || t > ALERT + 200 || reduce) return;
      const px = mobile ? 3 : 4;
      const pop = t < 80 ? t / 80 : 1;
      const y = Math.round(kTop - px * 13 - (1 - pop) * 10);
      const x = Math.round(kx - px);
      ctx.globalAlpha = t > ALERT ? 1 - (t - ALERT) / 200 : 1;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - px, y - px, px * 4, px * 7);
      ctx.fillRect(x - px, y + px * 7, px * 4, px * 4);
      ctx.fillStyle = '#e23b3b';
      ctx.fillRect(x, y, px * 2, px * 5);
      ctx.fillRect(x, y + px * 8, px * 2, px * 2);
      ctx.fillStyle = '#ff8a7a';
      ctx.fillRect(x, y, px, px);
      ctx.globalAlpha = 1;
    };

    const shade = (hex: string, f: number) => {
      const n = parseInt(hex.slice(1), 16);
      const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
      return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
    };

    const drawStud = (cx: number, y: number, color: string, p: number) => {
      const sw = 5 * p;
      const sh = 2 * p;
      const x = Math.round(cx - sw / 2);
      const one = Math.max(1, p);
      ctx.fillStyle = shade(color, 0.5);
      ctx.fillRect(x - 1, y - sh - 1, sw + 2, sh + 1);
      ctx.fillStyle = color;
      ctx.fillRect(x, y - sh, sw, sh);
      ctx.fillStyle = shade(color, 1.3);
      ctx.fillRect(x, y - sh, one, sh);
      ctx.fillRect(x, y - sh, sw, 1);
      ctx.fillStyle = shade(color, 0.78);
      ctx.fillRect(x + sw - one, y - sh, one, sh);
    };

    const drawBrick = (x: number, top: number, studs: number, color: string, p: number) => {
      const w = studs * 8 * p;
      const h = Math.round(9.6 * p);
      const X = Math.round(x);
      const Y = Math.round(top);
      const one = Math.max(1, p);
      for (let k = 0; k < studs; k++) drawStud(X + (k + 0.5) * 8 * p, Y, color, p);
      ctx.fillStyle = shade(color, 0.5);
      ctx.fillRect(X - 1, Y - 1, w + 2, h + 2);
      ctx.fillStyle = color;
      ctx.fillRect(X, Y, w, h);
      ctx.fillStyle = shade(color, 1.18);
      ctx.fillRect(X, Y, w, one);
      ctx.fillStyle = shade(color, 1.08);
      ctx.fillRect(X, Y, one, h);
      ctx.fillStyle = shade(color, 0.8);
      ctx.fillRect(X, Y + h - one, w, one);
      ctx.fillRect(X + w - one, Y, one, h);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(X + 2 * p, Y + 2 * p, Math.round(w * 0.3), 1);
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(X + one, Y + Math.round(h * 0.55), w - one * 2, h - Math.round(h * 0.55) - one);
    };

    const drawNoodles = (sx: number, t: number, now: number) => {
      const px = bowlPx();
      const bw = BOWL[0].length * px;
      const bh = BOWL.length * px;
      const bx = Math.round(sx - bw / 2);
      const by = groundY - bh;
      const live = !reduce && t >= 0 && t < N_END;
      const lift = t < 0 ? 0 : reduce ? 1 : smooth(t / N_LIFT) * (1 - smooth((t - N_END + 300) / 300) * 0.55);
      const steamK = t < 0 ? 0.5 : 0.85;
      for (let c = 0; c < 4; c++) {
        const cx = sx + (c - 1.5) * px * 6;
        for (let k = 0; k < 7; k++) {
          const rise = live ? ((now / 22 + c * 13) % (px * 2)) : 0;
          const y = by - px * (1 + k * 2) - rise;
          const x = cx + Math.sin((live ? now / 420 : 0) + k * 0.8 + c * 1.9) * px * 1.4;
          ctx.globalAlpha = steamK * (1 - k / 7) * 0.45;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(x), Math.round(y), px * (k < 3 ? 2 : 1), px);
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(Math.round(sx - bw * 0.36), groundY - 2, Math.round(bw * 0.72), 4);
      drawGrid(ctx, BOWL, BOWL_PAL, bx, by, px);
      const baseX = bx + 17 * px;
      const baseY = by + 10 * px;
      const tipX = baseX + px;
      const tipY = baseY - lift * px * 14;
      const span = baseY - tipY;
      if (lift > 0.02) {
        const strands = [-2.2, -1.1, 0, 1.1, 2.2];
        strands.forEach((spread, n) => {
          const light = n % 2 ? '#ead08a' : '#f6e2a2';
          for (let y = tipY + px; y <= baseY; y += Math.max(1, px / 2)) {
            const f = (y - tipY) / Math.max(1, span);
            const sway = Math.sin(f * 4 + n * 1.7 + (live ? now / 160 : 0)) * px * 0.45 * f;
            const x = tipX + spread * px * Math.pow(f, 0.8) + sway;
            const w = Math.max(2, Math.round(px * 0.75));
            ctx.fillStyle = '#c29a55';
            ctx.fillRect(Math.round(x) + w - 1, Math.round(y), 1, Math.ceil(px / 2));
            ctx.fillStyle = light;
            ctx.fillRect(Math.round(x), Math.round(y), w - 1, Math.ceil(px / 2));
          }
        });
      }
      const sticks: [number, string, string][] = [[-0.6, '#a83a2c', '#e0b85c'], [0.6, '#8e2f24', '#c9a24a']];
      sticks.forEach(([off, light, dark]) => {
        const n = 23;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < n; i++) {
            const x = tipX + px * 0.5 + i * px * 0.72 + off * px * (i / n) * 2;
            const y = tipY + px * 0.6 - i * px * 0.86 + off * px * 0.4;
            if (pass === 0) {
              ctx.fillStyle = '#141414';
              ctx.fillRect(Math.round(x - 1), Math.round(y - 1), px + 2, px + 2);
            } else {
              ctx.fillStyle = i < 6 ? '#e8d8b8' : i > n - 4 ? dark : light;
              ctx.fillRect(Math.round(x), Math.round(y), px, px);
            }
          }
        }
      });
      if (live && t > N_LIFT - 80 && t < N_LIFT + 420) {
        const v = (t - N_LIFT + 80) / 500;
        ctx.globalAlpha = 1 - v;
        drawDiamond(ctx, tipX - px * 6, tipY - v * 18, mobile ? 3 : 4, '#fbfaf7');
        drawDiamond(ctx, tipX + px * 9, tipY - px * 8 - v * 24, mobile ? 3 : 4, '#f2c94c');
        ctx.globalAlpha = 1;
      }
    };

    const drawLego = (sx: number, t: number) => {
      const p = legoPx();
      const pitch = 8 * p;
      const n = 14;
      const plateW = n * pitch;
      const plateH = Math.round(3.2 * p);
      const bh = Math.round(9.6 * p);
      const x0 = Math.round(sx - plateW / 2);
      const plate = '#237841';
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x0 + 4, groundY - 1, plateW, 3);
      for (let k = 0; k < n; k++) drawStud(x0 + (k + 0.5) * pitch, groundY - plateH, plate, p);
      ctx.fillStyle = shade(plate, 0.5);
      ctx.fillRect(x0 - 1, groundY - plateH - 1, plateW + 2, plateH + 1);
      ctx.fillStyle = plate;
      ctx.fillRect(x0, groundY - plateH, plateW, plateH);
      ctx.fillStyle = shade(plate, 1.25);
      ctx.fillRect(x0, groundY - plateH, plateW, 1);
      const base = groundY - plateH;
      const sp = mobile ? 3 : 4;
      BRICKS.forEach(([start, row, studs, color], i) => {
        const restTop = base - (row + 1) * bh;
        let top = restTop;
        if (t < 0) return;
        const t0 = i * L_STEP;
        if (t < t0) return;
        const u = (t - t0) / L_FALL;
        if (u < 1) top = -40 + (restTop + 40) * u * u;
        else if (u < 1.25 && !reduce) top = restTop - Math.sin(((u - 1) / 0.25) * Math.PI) * p * 2;
        const bx = sx + start * pitch;
        drawBrick(bx, top, studs, color, p);
        if (u >= 1 && u < 1.5 && !reduce) {
          ctx.globalAlpha = 1 - (u - 1) / 0.5;
          ctx.fillStyle = '#fbfaf7';
          ctx.fillRect(Math.round(bx - sp * 2), Math.round(restTop + bh - sp * 2), sp, sp);
          ctx.fillRect(Math.round(bx + studs * pitch + sp), Math.round(restTop + bh - sp * 2), sp, sp);
          ctx.globalAlpha = 1;
        }
      });
      if (t >= L_DONE && t < L_DONE + 500 && !reduce) {
        const v = (t - L_DONE) / 500;
        const topY = base - 4 * bh - p * 2;
        ctx.globalAlpha = 1 - v;
        [[-1, 0.2], [1, 0.5], [-0.5, 0.9], [0.7, 0.05]].forEach(([dx, dy], k) => {
          const x = sx + dx * 9 * sp;
          const y = topY + dy * 7 * sp - v * 18;
          const r = Math.round((2 + (k % 2)) * sp * Math.sin(Math.min(1, v * 2) * Math.PI));
          ctx.fillStyle = k % 2 ? '#f2c94c' : '#fbfaf7';
          ctx.fillRect(Math.round(x - sp / 2), Math.round(y - r), sp, r * 2);
          ctx.fillRect(Math.round(x - r), Math.round(y - sp / 2), r * 2, sp);
        });
        ctx.globalAlpha = 1;
      }
    };


    const drawPC = (sx: number, t: number) => {
      const px = camPx();
      const lp = Math.max(1, Math.round(px / 2));
      const on = t >= 0;
      const dw = 30 * px;
      const dh = deskH();
      const dx = Math.round(sx - dw / 2);
      const dy = groundY - dh;
      ctx.fillStyle = '#141414';
      ctx.fillRect(dx - 1, dy - 1, dw + 2, px * 2 + 2);
      ctx.fillStyle = '#9a6a3a';
      ctx.fillRect(dx, dy, dw, px * 2);
      ctx.fillStyle = '#141414';
      ctx.fillRect(dx + px, dy + px * 2, px * 2, dh - px * 2);
      ctx.fillRect(dx + dw - px * 3, dy + px * 2, px * 2, dh - px * 2);

      const hue = (o: number) => `hsl(${Math.round((t / 7 + o) % 360)}, 90%, 62%)`;

      const tw = 8 * px;
      const th = 14 * px;
      const tx = dx + dw + px * 2;
      const ty = groundY - th;
      ctx.fillStyle = '#141414';
      ctx.fillRect(tx - 2, ty - 2, tw + 4, th + 2);
      ctx.fillStyle = '#26262b';
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillStyle = '#0e0e13';
      ctx.fillRect(tx + px, ty + px, tw - px * 2, th - px * 2);
      const fs = 3 * px;
      const fx = tx + tw - px - fs - lp;
      for (let i = 0; i < 3; i++) {
        const fy = ty + px + lp + i * (fs + lp);
        ctx.fillStyle = on ? hue(i * 40) : '#3a3a40';
        ctx.fillRect(fx, fy, fs, fs);
        ctx.fillStyle = '#0e0e13';
        ctx.fillRect(fx + lp, fy + lp, fs - lp * 2, fs - lp * 2);
        ctx.fillStyle = on ? '#2a2a32' : '#1c1c22';
        ctx.fillRect(fx + px, fy + px, px, px);
      }
      const gx = tx + px + lp;
      const gy = ty + Math.round(th * 0.62);
      const gw = fx - gx - lp;
      ctx.fillStyle = '#34343c';
      ctx.fillRect(gx, gy, gw, px * 2);
      ctx.fillStyle = on ? hue(120) : '#3a3a40';
      ctx.fillRect(gx, gy + px * 2, gw, lp);
      ctx.fillStyle = '#34343c';
      ctx.fillRect(gx, ty + px + lp, px * 2, px * 2);
      ctx.fillStyle = on ? '#e8e8ea' : '#3a3a40';
      ctx.fillRect(tx + lp, ty + lp, lp, lp);

      const mw = 22 * px;
      const ph = 11 * px;
      const mx = Math.round(sx - mw / 2);
      const my = dy - px * 15;
      const nw = px * 2;
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(sx - nw / 2) - 1, my + ph, nw + 2, dy - px - my - ph);
      ctx.fillStyle = '#3a3a40';
      ctx.fillRect(Math.round(sx - nw / 2), my + ph, nw, dy - px - my - ph);
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(sx - px * 4) - 1, dy - px - 1, px * 8 + 2, px + 1);
      ctx.fillStyle = '#4a4a52';
      ctx.fillRect(Math.round(sx - px * 4), dy - px, px * 8, px);
      ctx.fillStyle = '#141414';
      ctx.fillRect(mx - 2, my - 2, mw + 4, ph + 4);
      ctx.fillStyle = '#1e1e22';
      ctx.fillRect(mx, my, mw, ph);
      ctx.fillStyle = on ? '#e8e8ea' : '#333338';
      ctx.fillRect(mx + mw - px * 2, my + ph - lp - Math.round(lp / 2), lp, lp);

      const kw = 12 * px;
      const kx = Math.round(sx - kw / 2);
      ctx.fillStyle = '#141414';
      ctx.fillRect(kx - 1, dy - lp - 1, kw + 2, lp + 1);
      ctx.fillStyle = '#2a2a30';
      ctx.fillRect(kx, dy - lp, kw, lp);
      if (on) for (let c = 0; c < kw; c += lp * 2) { ctx.fillStyle = hue(c * 3); ctx.fillRect(kx + c, dy - lp, lp, 1); }

      const scx = mx + lp;
      const scy = my + lp;
      const sw = mw - lp * 2;
      const sh = ph - lp - px;
      if (!on) {
        ctx.fillStyle = '#0b0b0e';
        ctx.fillRect(scx, scy, sw, sh);
        ctx.fillStyle = '#17171c';
        for (let i = 0; i < 4; i++) ctx.fillRect(scx + sw - px * 6 + i * lp, scy + i * lp, px * 2, lp);
        return;
      }
      ctx.fillStyle = '#050507';
      ctx.fillRect(scx, scy, sw, sh);
      const wall = ctx.createLinearGradient(0, scy, 0, scy + sh);
      wall.addColorStop(0, '#1d2b64');
      wall.addColorStop(1, '#5b3a94');
      if (t < PC_ON) {
        const u = t / PC_ON;
        ctx.globalAlpha = u * u;
        ctx.fillStyle = wall;
        ctx.fillRect(scx, scy, sw, sh);
        ctx.globalAlpha = 1 - u;
        ctx.fillStyle = '#f4f4f6';
        ctx.fillRect(Math.round(scx + sw / 2 - lp), Math.round(scy + sh / 2 - lp), lp * 2, lp * 2);
        ctx.globalAlpha = 1;
        return;
      }
      if (t >= PC_FLASH && t < PC_FLASH + 160) {
        ctx.fillStyle = '#f4f6ff';
        ctx.fillRect(scx, scy, sw, sh);
        return;
      }
      ctx.fillStyle = wall;
      ctx.fillRect(scx, scy, sw, sh);
      ctx.fillStyle = 'rgba(10,10,16,0.55)';
      ctx.fillRect(scx, scy + sh - lp, sw, lp);

      const wx = scx + px;
      const wy = scy + px;
      const ww = sw - px * 2;
      const wh = sh - px * 2 - lp;
      ctx.fillStyle = '#18181e';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#2a2a33';
      ctx.fillRect(wx, wy, ww, px);
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(wx + lp + i * lp * 2, wy + Math.round((px - lp) / 2), lp, lp);
      });

      const P = '#c792ea';
      const B = '#82aaff';
      const G = '#c3e88d';
      const O = '#f78c6c';
      const T = '#d6d6dc';
      const code: [number, [number, string][]][] = [
        [0, [[3, P], [6, B], [2, T]]],
        [2, [[4, O], [1, T], [5, G]]],
        [2, [[3, P], [7, B]]],
        [4, [[6, T], [3, O]]],
      ];
      const cw = lp + Math.max(1, Math.round(lp / 2));
      const by = wy + wh - lp * 2;
      let caret: [number, number] | null = null;
      code.forEach(([ind, toks], i) => {
        const start = PC_ON + i * 70;
        if (t < start) return;
        const y = wy + px + lp + i * lp * 2;
        if (y + lp > by - 1) return;
        const total = toks.reduce((a, [n]) => a + n + 1, -1);
        const shown = Math.min(total, Math.floor((t - start) / 22));
        let c = 0;
        let col = ind;
        for (const [n, color] of toks) {
          ctx.fillStyle = color;
          for (let k = 0; k < n && c < shown; k++, c++, col++) ctx.fillRect(wx + lp + col * cw, y, lp, lp);
          c++;
          col++;
        }
        if (shown < total || i === code.length - 1) caret = [wx + lp + (ind + Math.min(shown, total)) * cw, y];
      });
      if (caret && Math.floor(t / 260) % 2 === 0 && t < PC_BAR0) {
        ctx.fillStyle = '#f4f4f6';
        ctx.fillRect(caret[0], caret[1] - Math.round(lp / 2), 1, lp * 2);
      }
      if (t >= PC_BAR0) {
        const f = clamp01((t - PC_BAR0) / (PC_BAR1 - PC_BAR0));
        ctx.fillStyle = '#2b2b35';
        ctx.fillRect(wx + lp, by, ww - lp * 2, lp);
        ctx.fillStyle = t >= PC_FLASH ? '#4ade80' : '#4f9dff';
        ctx.fillRect(wx + lp, by, Math.round((ww - lp * 2) * f), lp);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(scx + sw - px * 5, scy, px * 2, sh);
      if (t >= PC_FLASH && t < PC_FLASH + 380 && !reduce) {
        const v = (t - PC_FLASH) / 380;
        ctx.globalAlpha = 1 - v;
        for (let i = 0; i < 8; i++) {
          const a = -Math.PI / 2 + (i - 3.5) * 0.32;
          const d = 10 + v * (mobile ? 40 : 64);
          ctx.fillStyle = i % 2 ? '#82aaff' : '#fbfaf7';
          ctx.fillRect(Math.round(sx + Math.cos(a) * d), Math.round(my + Math.sin(a) * d), px, px);
        }
        ctx.globalAlpha = 1;
      }
    };


    const drawCamera = (sx: number, t: number) => {
      const px = camPx();
      const cw = CAMERA[0].length * px;
      const top = camTop();
      const legTop = top + CAMERA.length * px;
      ctx.fillStyle = '#141414';
      const legs = [-cw * 0.32, 0, cw * 0.32];
      legs.forEach(off => {
        const steps = Math.ceil(tripodH() / px);
        for (let i = 0; i < steps; i++) {
          const x = sx + (off * i) / steps;
          ctx.fillRect(Math.round(x - px / 2), Math.round(legTop + i * px), px, px);
        }
      });
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(Math.round(sx - cw * 0.4), groundY - 2, Math.round(cw * 0.8), 4);
      drawGrid(ctx, CAMERA, CAMERA_PAL, sx - cw / 2, top, px);
      if (t >= P_FLASH - 20 && t < P_FLASH + 200 && !reduce) {
        const u = (t - P_FLASH + 20) / 220;
        const r = Math.round((mobile ? 18 : 30) * Math.sin(u * Math.PI));
        const lx = sx - cw / 2 + 9.5 * px;
        const ly = top + 5.5 * px;
        ctx.fillStyle = '#fff6c9';
        ctx.fillRect(Math.round(lx - px / 2), Math.round(ly - r), px, r * 2);
        ctx.fillRect(Math.round(lx - r), Math.round(ly - px / 2), r * 2, px);
        ctx.fillRect(Math.round(lx - px * 1.5), Math.round(ly - px * 1.5), px * 3, px * 3);
      }
      if (t >= P_FLASH + 60 && t < P_CARD + 300) {
        const u = clamp01((t - P_FLASH - 60) / 420);
        const pw = 10 * px;
        const ph = 12 * px;
        const py = top - u * (mobile ? 46 : 70) - ph * Math.min(1, u * 3) + ph;
        ctx.globalAlpha = 1 - smooth((t - P_CARD) / 300);
        ctx.fillStyle = '#141414';
        ctx.fillRect(Math.round(sx - pw / 2 - 2), Math.round(py - 2), pw + 4, ph + 4);
        ctx.fillStyle = '#fbfaf7';
        ctx.fillRect(Math.round(sx - pw / 2), Math.round(py), pw, ph);
        ctx.fillStyle = '#3d3b38';
        ctx.fillRect(Math.round(sx - pw / 2 + px), Math.round(py + px), pw - px * 2, ph - px * 4);
        ctx.fillStyle = '#6aa7d8';
        ctx.fillRect(Math.round(sx - pw / 2 + px), Math.round(py + px), pw - px * 2, Math.round((ph - px * 4) * 0.45));
        ctx.globalAlpha = 1;
      }
    };

    const drawBrackets = (kx: number, kTop: number, t: number) => {
      if (t < 0 || t > P_CARD || reduce) return;
      const spriteW = SPRITE_W * scale;
      const spriteH = SPRITE_H * scale;
      const z = 1.15 + 0.9 * (1 - smooth(t / P_FLASH));
      const w = spriteW * z;
      const h = spriteH * z;
      const cx = kx;
      const cy = kTop + spriteH / 2;
      const len = Math.round(Math.min(w, h) * 0.28);
      const th = mobile ? 2 : 3;
      ctx.globalAlpha = t < P_FLASH ? 1 : 1 - (t - P_FLASH) / (P_CARD - P_FLASH);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        const x = Math.round(cx + (sx * w) / 2);
        const y = Math.round(cy + (sy * h) / 2);
        ctx.fillStyle = '#141414';
        ctx.fillRect(x - (sx > 0 ? len : 0) + 1, y - (sy > 0 ? th : 0) + 1, len, th);
        ctx.fillRect(x - (sx > 0 ? th : 0) + 1, y - (sy > 0 ? len : 0) + 1, th, len);
        ctx.fillStyle = '#fbfaf7';
        ctx.fillRect(x - (sx > 0 ? len : 0), y - (sy > 0 ? th : 0), len, th);
        ctx.fillRect(x - (sx > 0 ? th : 0), y - (sy > 0 ? len : 0), th, len);
      });
      if (t < P_FLASH && Math.floor(t / 120) % 2 === 0) {
        ctx.fillStyle = '#b23a3a';
        ctx.fillRect(Math.round(cx - w / 2 + th * 3), Math.round(cy - h / 2 + th * 3), th * 2, th * 2);
      }
      ctx.globalAlpha = 1;
    };

    const stageLight = (t: number) => (t < 0 ? 0 : smooth(t / S_ON) * (1 - smooth((t - S_OFF) / (S_END - S_OFF))));

    const drawChair = (cx: number, q: number, wood: string) => {
      const x = Math.round(cx - q * 4);
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - 1, groundY - q * 18 - 1, q * 2 + 2, q * 18 + 1);
      ctx.fillRect(x - 1, groundY - q * 9 - 1, q * 8 + 2, q * 2 + 2);
      ctx.fillRect(x + q * 6 - 1, groundY - q * 7, q + 2, q * 7);
      ctx.fillStyle = wood;
      ctx.fillRect(x, groundY - q * 18, q * 2, q * 18);
      ctx.fillRect(x, groundY - q * 9, q * 8, q * 2);
      ctx.fillRect(x + q * 6, groundY - q * 7, q, q * 7);
      ctx.fillStyle = shade(wood, 1.3);
      ctx.fillRect(x, groundY - q * 9, q * 8, Math.max(1, Math.round(q / 2)));
    };

    const drawMusicStand = (cx: number, q: number, lit: number) => {
      const x = Math.round(cx);
      ctx.fillStyle = '#1b1b1b';
      ctx.fillRect(x - Math.floor(q / 2), groundY - q * 20, q, q * 20);
      ctx.fillRect(x - q * 4, groundY - q, q * 8, q);
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - q * 6 - 1, groundY - q * 26 - 1, q * 12 + 2, q * 7 + 2);
      ctx.fillStyle = mixHex('#c9bfa8', '#fff8e6', lit);
      ctx.fillRect(x - q * 6, groundY - q * 26, q * 6 - 1, q * 7);
      ctx.fillRect(x + 1, groundY - q * 26, q * 6 - 1, q * 7);
      ctx.fillStyle = '#6b6457';
      for (let r = 1; r < 6; r++) {
        ctx.fillRect(x - q * 5, groundY - q * 26 + r * q, q * 4, 1);
        ctx.fillRect(x + q, groundY - q * 26 + r * q, q * 4, 1);
      }
    };

    const drawTimpani = (cx: number, q: number) => {
      const r = q * 7;
      const top = groundY - q * 13;
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(cx - q * 4), top + q * 6, q, q * 7);
      ctx.fillRect(Math.round(cx + q * 3), top + q * 6, q, q * 7);
      for (let y = 0; y <= q * 7; y += Math.max(1, Math.round(q / 2))) {
        const half = Math.round(r * Math.sqrt(Math.max(0, 1 - (y / (q * 7.5)) ** 2)));
        ctx.fillStyle = '#141414';
        ctx.fillRect(Math.round(cx - half - 1), top + y, half * 2 + 2, Math.max(1, Math.round(q / 2)) + 1);
        ctx.fillStyle = '#b8733a';
        ctx.fillRect(Math.round(cx - half), top + y, half * 2, Math.max(1, Math.round(q / 2)));
        ctx.fillStyle = '#e0a060';
        ctx.fillRect(Math.round(cx - half * 0.55), top + y, Math.max(1, Math.round(half * 0.25)), Math.max(1, Math.round(q / 2)));
        ctx.fillStyle = '#86502a';
        ctx.fillRect(Math.round(cx + half * 0.55), top + y, Math.round(half * 0.45), Math.max(1, Math.round(q / 2)));
      }
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(cx - r - q), top - q - 1, r * 2 + q * 2, q * 2 + 2);
      ctx.fillStyle = '#efe6d2';
      ctx.fillRect(Math.round(cx - r - q + 1), top - q, r * 2 + q * 2 - 2, q);
      ctx.fillStyle = '#9a9288';
      ctx.fillRect(Math.round(cx - r - q + 1), top, r * 2 + q * 2 - 2, q);
    };

    const drawViolaOnStand = (cx: number, q: number) => {
      const vw = VIOLA[0].length * q;
      const vh = VIOLA.length * q;
      const top = groundY - vh - q * 3;
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(cx - q * 4), groundY - q * 4, q, q * 4);
      ctx.fillRect(Math.round(cx + q * 3), groundY - q * 4, q, q * 4);
      ctx.fillRect(Math.round(cx - q * 4), groundY - q * 4, q * 8, q);
      drawGrid(ctx, VIOLA, VIOLA_PAL, cx - vw / 2, top, q);
      ctx.fillStyle = 'rgba(255,240,210,0.55)';
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(cx - q * 0.5 + (i - 1.5) * 1.2), top + q * 6, 1, q * 15);
    };

    const drawCello = (cx: number, q: number) => {
      const p = Math.round(q * 1.7);
      const vw = VIOLA[0].length * p;
      const vh = VIOLA.length * p;
      const top = groundY - vh - p * 2;
      ctx.fillStyle = '#6b6660';
      ctx.fillRect(Math.round(cx - 1), groundY - p * 2, 2, p * 2);
      drawGrid(ctx, VIOLA, VIOLA_PAL, cx - vw / 2, top, p);
    };

    const drawStage = (sx: number, t: number) => {
      const L = stageLight(t);
      const x0 = Math.round(sx - stW / 2);
      const top = groundY - stH();
      const fr = mobile ? 8 : 12;
      const q = mobile ? 2 : 3;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x0 - 2, top - 2, stW + 4, groundY - top + 2);
      const wall = ctx.createLinearGradient(0, top, 0, groundY);
      wall.addColorStop(0, mixHex('#24160f', '#3a2418', L));
      wall.addColorStop(1, mixHex('#3c251b', '#6a4230', L));
      ctx.fillStyle = wall;
      ctx.fillRect(x0, top, stW, groundY - top);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let x = x0 + fr + 14; x < x0 + stW - fr; x += mobile ? 16 : 22) ctx.fillRect(x, top + fr, 2, groundY - top - fr);

      const row = (f: number) => x0 + stW * f;
      [0.4, 0.5, 0.6].forEach(f => {
        drawChair(row(f) - q * 6, Math.max(1, q - 1), '#4a2e1e');
        drawMusicStand(row(f) + q * 2, Math.max(1, q - 1), L * 0.6);
      });
      drawChair(row(0.21), q, '#6a4026');
      drawCello(row(0.21) + q * 9, q);
      drawMusicStand(row(0.33), q, L);
      drawViolaOnStand(row(0.68), q);
      drawTimpani(row(0.8), q);

      const cw = Math.round(stW * 0.17);
      const cp = mobile ? 3 : 4;
      const folds = ['#6d1219', '#9a1f29', '#c22f39', '#9a1f29'];
      const ch = groundY - top - fr;
      [-1, 1].forEach(side => {
        for (let y = 0; y < ch; y += cp) {
          const k = y / ch;
          const wk = k < 0.62 ? 1 - 0.55 * Math.pow(k / 0.62, 1.3) : 0.45 + 0.4 * Math.pow((k - 0.62) / 0.38, 0.8);
          const w = Math.max(cp * 2, Math.round((cw * wk) / cp) * cp);
          const xs = side < 0 ? x0 + fr : x0 + stW - fr - w;
          for (let x = 0; x < w; x += cp) {
            const f = Math.floor((x / w) * 7);
            ctx.fillStyle = L > 0 ? mixHex(folds[f % 4], '#e04a52', L * 0.18) : folds[f % 4];
            ctx.fillRect(xs + x, top + fr + y, cp, cp);
          }
          ctx.fillStyle = '#141414';
          ctx.fillRect(side < 0 ? xs + w : xs - 2, top + fr + y, 2, cp);
        }
        const tieY = top + fr + Math.round(ch * 0.62);
        const tieW = Math.round(cw * 0.45);
        const tx = side < 0 ? x0 + fr : x0 + stW - fr - tieW;
        ctx.fillStyle = '#141414';
        ctx.fillRect(tx, tieY - 1, tieW + 2, cp + 2);
        ctx.fillStyle = '#e0bd5c';
        ctx.fillRect(tx, tieY, tieW, cp);
        ctx.fillRect(side < 0 ? tx + tieW : tx - cp, tieY, cp, cp * 3);
      });

      const vh = mobile ? 14 : 22;
      for (let x = x0 + fr; x < x0 + stW - fr; x += cp) {
        const k = (x - x0 - fr) / (stW - fr * 2);
        const sc = Math.round((Math.abs(Math.sin(k * Math.PI * 5)) * vh * 0.35) / cp) * cp;
        const f = Math.floor(k * 30);
        ctx.fillStyle = folds[f % 4];
        ctx.fillRect(x, top + fr, cp, vh - sc);
        ctx.fillStyle = '#e0bd5c';
        ctx.fillRect(x, top + fr + vh - sc, cp, Math.max(2, Math.round(cp / 2)));
      }

      ctx.fillStyle = '#c9a248';
      ctx.fillRect(x0, top, stW, fr);
      ctx.fillRect(x0, top, fr, groundY - top);
      ctx.fillRect(x0 + stW - fr, top, fr, groundY - top);
      ctx.fillStyle = '#f0d27e';
      ctx.fillRect(x0, top, stW, 2);
      ctx.fillRect(x0, top, 2, groundY - top);
      ctx.fillRect(x0 + stW - fr, top, 2, groundY - top);
      ctx.fillStyle = '#8a6a24';
      ctx.fillRect(x0 + fr - 2, top + fr, 2, groundY - top - fr);
      ctx.fillRect(x0 + stW - 2, top, 2, groundY - top);
      ctx.fillRect(x0 + fr, top + fr - 2, stW - fr * 2, 2);
      const crest = mobile ? 10 : 16;
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(sx - crest * 1.5) - 2, top - crest - 2, crest * 3 + 4, crest + 2);
      ctx.fillStyle = '#c9a248';
      ctx.fillRect(Math.round(sx - crest * 1.5), top - crest, crest * 3, crest);
      ctx.fillStyle = '#f0d27e';
      ctx.fillRect(Math.round(sx - crest * 1.5), top - crest, crest * 3, 2);
      drawGrid(ctx, NOTE, { X: '#5a4418' }, Math.round(sx - 3.5 * (mobile ? 1 : 2)), top - crest + (mobile ? 1 : 0), mobile ? 1 : 2);

      const ph = mobile ? 6 : 9;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x0 - 2, groundY - 2, stW + 4, ph + 4);
      ctx.fillStyle = '#7a4f2a';
      ctx.fillRect(x0, groundY, stW, ph);
      ctx.fillStyle = '#b88250';
      ctx.fillRect(x0, groundY, stW, 2);
      ctx.fillStyle = '#5a3a1e';
      for (let x = x0 + 22; x < x0 + stW; x += 28) ctx.fillRect(x, groundY + 2, 2, ph - 2);
      for (let x = x0 + fr + 10; x < x0 + stW - fr - 6; x += mobile ? 22 : 30) {
        ctx.fillStyle = L > 0 ? mixHex('#5a4a30', '#ffe7a8', L) : '#5a4a30';
        ctx.fillRect(x, groundY - 2, mobile ? 4 : 6, 2);
      }
    };

    const drawSpotlight = (sx: number, t: number, away: number) => {
      const L = stageLight(t) * (1 - smooth(away / 140));
      if (L <= 0) return;
      const topW = mobile ? 14 : 22;
      const botW = stW * 0.3;
      const beamTop = groundY - stH();
      ctx.beginPath();
      ctx.rect(-20, -20, W + 40, H + 40);
      ctx.moveTo(sx - topW, beamTop);
      ctx.lineTo(sx - botW, groundY + 4);
      ctx.lineTo(sx + botW, groundY + 4);
      ctx.lineTo(sx + topW, beamTop);
      ctx.closePath();
      ctx.fillStyle = `rgba(8,10,24,${(0.58 * L).toFixed(3)})`;
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.moveTo(sx - topW, beamTop);
      ctx.lineTo(sx - botW, groundY + 4);
      ctx.lineTo(sx + botW, groundY + 4);
      ctx.lineTo(sx + topW, beamTop);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,236,190,${(0.16 * L).toFixed(3)})`;
      ctx.fill();
      ctx.fillStyle = `rgba(255,236,190,${(0.3 * L).toFixed(3)})`;
      ctx.fillRect(Math.round(sx - botW), groundY, Math.round(botW * 2), 3);

      const gp = mobile ? 2 : 3;
      const srcs = [sx + stW * 0.18, sx - stW * 0.29 + (mobile ? 18 : 27), sx + stW * 0.3];
      for (let i = 0; i < 9; i++) {
        const u = ((t - i * 150) % 1300) / 1300;
        if (t - i * 150 < 0 || u <= 0) continue;
        const ox = srcs[i % 3];
        const side = i % 2 ? 1 : -1;
        const x = ox + side * u * (mobile ? 18 : 30) + Math.sin(u * 7 + i) * 6;
        const y = groundY - stH() * 0.45 - u * stH() * 0.55;
        ctx.globalAlpha = (1 - u) * L;
        drawGrid(ctx, NOTE, { X: i % 3 === 0 ? '#f2c94c' : '#fbfaf7' }, x, y, gp);
      }
      ctx.globalAlpha = 1;
    };

    const drawDust = (x: number, t: number) => {
      if (t < 0 || t > LAND_MS || reduce) return;
      const u = t / LAND_MS;
      const px = mobile ? 3 : 4;
      ctx.fillStyle = '#d8d3c9';
      ctx.globalAlpha = 1 - u;
      for (let i = 0; i < 5; i++) {
        const d = (8 + i * 7) * (0.3 + u) * (mobile ? 0.8 : 1.2);
        const y = groundY - px - Math.round(Math.sin(u * Math.PI) * (4 + (i % 3) * 3));
        ctx.fillRect(Math.round(x - d - px), y, px, px);
        ctx.fillRect(Math.round(x + d), y, px, px);
      }
      ctx.globalAlpha = 1;
    };


    const drawSlash = (kx: number, kTop: number, t: number) => {
      const spriteW = SPRITE_W * scale;
      const spriteH = SPRITE_H * scale;
      const px = Math.max(3, Math.round(scale * 0.8));
      const snap = (v: number) => Math.round(v / px) * px;
      const cx = kx + spriteW * 0.35;
      const cy = kTop + spriteH * 0.55;
      const rx = spriteW * 2.1;
      const ry = spriteH * 0.34;
      const sw = clamp01(t / SWEEP_MS);
      const fade = clamp01((t - SWEEP_MS - LINGER) / FADE_MS);
      const a0 = -Math.PI * 0.8;
      const a1 = Math.PI * 0.3;
      const head = a0 + (a1 - a0) * sw;
      const tail = fade > 0 ? head - 2.6 * (1 - fade) : Math.max(a0, head - 2.6);
      const n = 48;
      const layers: [string, number, number][] = [['#141414', px * 0.7, 0.45], ['#9fd8ff', 0, 0.9], ['#fbfaf7', 0, 1]];
      layers.forEach(([color, off, alpha], li) => {
        ctx.fillStyle = color;
        for (let i = 0; i <= n; i++) {
          const w = i / n;
          const a = tail + (head - tail) * w;
          const x = snap(cx + Math.cos(a) * rx);
          const y = snap(cy + Math.sin(a) * ry);
          const full = w > 0.8 ? 6 : w > 0.6 ? 5 : w > 0.4 ? 4 : w > 0.2 ? 2 : 1;
          const thick = li === 2 ? Math.max(1, full - 2) : full;
          ctx.globalAlpha = (0.15 + 0.85 * w) * (1 - fade) * alpha;
          for (let r = 0; r < thick; r++) ctx.fillRect(x + off, y - r * px + off + (li === 2 ? -px : 0), px, px);
        }
      });
      ctx.globalAlpha = 1;
      if (fade < 1) {
        const len = Math.round(spriteW * 0.75);
        const bx = Math.round(kx + spriteW * 0.32);
        const by = Math.round(kTop + 10 * scale);
        ctx.fillStyle = '#141414';
        ctx.fillRect(bx - 1, by - 1, len + 2, scale + 2);
        ctx.fillStyle = '#fbfaf7';
        ctx.fillRect(bx, by, len, scale);
        ctx.fillStyle = '#8b867d';
        ctx.fillRect(bx - scale, by - scale, scale, scale * 3);
      }
    };

    const drawGlint = (x: number, y: number, u: number) => {
      const px = mobile ? 2 : 3;
      const r = Math.round((mobile ? 6 : 10) * Math.sin(u * Math.PI));
      ctx.fillStyle = '#fbfaf7';
      ctx.fillRect(Math.round(x - px / 2), Math.round(y - r), px, r * 2);
      ctx.fillRect(Math.round(x - r), Math.round(y - px / 2), r * 2, px);
      ctx.fillRect(Math.round(x - px), Math.round(y - px), px * 2, px * 2);
    };

    const drawSpeedLines = (kx: number, kTop: number, u: number) => {
      const spriteH = SPRITE_H * scale;
      ctx.fillStyle = '#fbfaf7';
      for (let i = 0; i < 9; i++) {
        const y = Math.round(kTop + spriteH * (0.1 + (i * 0.37) % 0.85));
        const len = (mobile ? 50 : 90) * (0.5 + ((i * 0.61) % 0.5));
        const x = kx - len - 10 - (i % 3) * 14 - u * 40;
        ctx.globalAlpha = (1 - u) * 0.85;
        ctx.fillRect(Math.round(x), y, Math.round(len), i % 2 ? 2 : 3);
      }
      ctx.globalAlpha = 1;
    };

    let camNow = 0;
    const drawImpact = (sx: number, slimeTop: number, t: number) => {
      const gw = SLIME_IDLE[0].length * slimePx;
      const gh = SLIME_IDLE.length * slimePx;
      const cy = slimeTop + gh / 2;
      if (t < 60) {
        ctx.fillStyle = 'rgba(20,20,20,0.9)';
        ctx.fillRect(-20, -20, W + 40, H + 40);
        drawGrid(ctx, SLIME_SQUASH, { O: '#fbfaf7', G: '#fbfaf7', H: '#fbfaf7', D: '#fbfaf7', K: '#141414' }, sx - gw / 2, slimeTop, slimePx);
        const bb = batAt(HIT + t, camNow, 0);
        drawGrid(ctx, BAT_DOWN, { O: '#fbfaf7', W: '#fbfaf7', B: '#fbfaf7', E: '#141414', F: '#141414' }, bb.x - camNow - (BAT_UP[0].length * batPx()) / 2, bb.top, batPx());
        ctx.fillStyle = '#fbfaf7';
        const span = Math.min(W * 0.45, 520);
        for (let i = -span; i < span; i += 4) ctx.fillRect(Math.round(sx + i), Math.round(cy - i * 0.12), 4, i > -span * 0.6 && i < span * 0.6 ? 4 : 2);
      } else if (t < 140) {
        ctx.fillStyle = '#fbfaf7';
        ctx.globalAlpha = 0.75 * (1 - (t - 60) / 80);
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.globalAlpha = 1;
      }
      if (t < 300) {
        const u = t / 300;
        ctx.fillStyle = '#fbfaf7';
        ctx.globalAlpha = 1 - u;
        const px = mobile ? 3 : 4;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + 0.2;
          const r0 = (mobile ? 30 : 46) + u * (mobile ? 40 : 70);
          const r1 = r0 + (mobile ? 30 : 56) * (1 - u) + 8;
          for (let r = r0; r < r1; r += px) ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.75), px, px);
        }
        ctx.globalAlpha = 1;
      }
    };

    const drawFireworks = (t: number) => {
      const px = mobile ? 3 : 4;
      FW_SPOTS.forEach(([fx, fy], i) => {
        const t0 = i * FW_GAP;
        const u = t - t0;
        if (u < 0 || u > FW_RISE + FW_BURST) return;
        const cx = fx * W;
        const cy = fy * (H - cut - footH) + cut * 0.5;
        const col = FW_COLORS[i];
        if (u < FW_RISE) {
          const r = u / FW_RISE;
          const e = 1 - (1 - r) * (1 - r);
          const y0 = H - footH - 20;
          const y = y0 + (cy - y0) * e;
          for (let k = 0; k < 5; k++) {
            ctx.globalAlpha = (1 - k / 5) * 0.9;
            ctx.fillStyle = k === 0 ? '#fff6d0' : col;
            ctx.fillRect(Math.round(cx - px / 2 + Math.sin(u / 40 + k) * (k ? 1 : 0)), Math.round(y + k * px * 2), px, px);
          }
          ctx.globalAlpha = 1;
          return;
        }
        const b = (u - FW_RISE) / FW_BURST;
        const e = 1 - Math.pow(1 - b, 3);
        if (b < 0.08) {
          const f = Math.round((mobile ? 10 : 16) * (1 - b / 0.08) + px);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(cx - f / 2), Math.round(cy - f / 2), f, f);
        }
        const reach = (mobile ? 64 : 104) * (0.85 + (i % 3) * 0.12);
        for (let k = 0; k < 28; k++) {
          const a = (k / 28) * Math.PI * 2 + i * 0.4;
          const sp = reach * (k % 2 ? 1 : 0.72);
          const x = cx + Math.cos(a) * sp * e;
          const y = cy + Math.sin(a) * sp * e + 46 * b * b;
          if (b > 0.6 && (k + Math.floor(u / 70)) % 3 === 0) continue;
          ctx.globalAlpha = Math.max(0, 1 - b * b);
          ctx.fillStyle = k % 4 === 0 ? '#fff6d0' : col;
          ctx.fillRect(Math.round(x), Math.round(y), px, px);
          if (b < 0.5) {
            ctx.globalAlpha *= 0.45;
            ctx.fillRect(Math.round(cx + Math.cos(a) * sp * e * 0.78), Math.round(cy + Math.sin(a) * sp * e * 0.78 + 30 * b * b), px, px);
          }
        }
        ctx.globalAlpha = 1;
      });
    };

    const drawEndTower = (px: number, dusk: number) => {
      const tn = (h: string) => (dusk > 0 ? mixHex(h, '#3a2350', 0.3 * dusk) : h);
      const tx = Math.round(px - towerW / 2);
      const capX = tx - capOver;
      const capW = towerW + capOver * 2;
      const capH = mobile ? 12 : 16;
      const bodyY = platY + capH;
      const u = mobile ? 3 : 4;
      const strata = ['#c47e52', '#b8724a', '#cf8a5c', '#ad6842'].map(tn);
      const shadow = tn('#94573a');
      const lit = tn('#e0a173');
      for (let y = bodyY; y < groundY; y += u) {
        const k = (y - bodyY) / Math.max(1, groundY - bodyY);
        const flare = Math.round((k * k * k * towerW * 0.4) / u) * u;
        const x0 = tx - flare;
        const x1 = tx + towerW + flare;
        ctx.fillStyle = '#141414';
        ctx.fillRect(x0 - 2, y, x1 - x0 + 4, u);
        ctx.fillStyle = strata[Math.floor((y - bodyY) / (u * 4)) % strata.length];
        ctx.fillRect(x0, y, x1 - x0, u);
        const sw = Math.round((x1 - x0) * 0.27);
        ctx.fillStyle = shadow;
        ctx.fillRect(x1 - sw, y, sw, u);
        ctx.fillStyle = lit;
        ctx.fillRect(x0, y, u, u);
      }
      ctx.fillStyle = tn('#7a4429');
      [[0.22, 0.12, 0.3], [0.5, 0.45, 0.22], [0.36, 0.7, 0.18], [0.62, 0.2, 0.15]].forEach(([fx, fy, fl]) => {
        const cx = Math.round(tx + towerW * fx);
        const cy = Math.round(bodyY + (groundY - bodyY) * fy);
        const len = Math.round((groundY - bodyY) * fl);
        for (let i = 0; i < len; i += u) ctx.fillRect(cx + (Math.floor(i / (u * 3)) % 2) * u, cy + i, u, u);
      });
      ctx.fillStyle = '#141414';
      ctx.fillRect(capX - 2, platY - 2, capW + 4, capH + 4);
      ctx.fillStyle = tn('#a5653f');
      ctx.fillRect(capX, platY, capW, capH);
      ctx.fillStyle = tn('#e3a87b');
      ctx.fillRect(capX, platY, capW, 3);
      ctx.fillStyle = tn('#86492c');
      ctx.fillRect(capX, platY + capH - 4, capW, 4);
      [capX, capX + capW - merlon].forEach((mx, i) => {
        const mh = Math.round(merlon * 0.7);
        ctx.fillStyle = '#141414';
        ctx.fillRect(mx - 2, platY - mh + u - 2, merlon + 4, mh - u + 2);
        ctx.fillRect(mx + u - 2, platY - mh - 2, merlon - u * 2 + 4, u + 2);
        ctx.fillStyle = tn('#a88a6e');
        ctx.fillRect(mx, platY - mh + u, merlon, mh - u);
        ctx.fillRect(mx + u, platY - mh, merlon - u * 2, u);
        ctx.fillStyle = tn('#c9ad90');
        ctx.fillRect(mx + u, platY - mh, Math.round(merlon * 0.4), u);
        ctx.fillStyle = tn('#857057');
        ctx.fillRect(mx + (i ? 0 : merlon - Math.round(merlon * 0.35)), platY - mh + u, Math.round(merlon * 0.35), mh - u);
      });
    };

    const drawFlag = (px: number, flagTop: number, now: number) => {
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(px - 2), platY - poleH, 4, poleH);
      ctx.fillRect(Math.round(px - 5), platY - poleH - 6, 10, 6);
      ctx.fillStyle = '#b23a3a';
      for (let c = 0; c < 9; c++) {
        const rows = Math.max(1, 6 - Math.round(c * 0.55));
        const sway = reduce ? 0 : Math.round(Math.sin(now / 210 - c * 0.75) * Math.min(1, c / 3) * 1.4);
        const fy = flagTop + ((6 - rows) / 2) * flagPx + sway * (flagPx / 2);
        ctx.fillRect(Math.round(px + 2 + c * flagPx), Math.round(fy), flagPx, rows * flagPx);
      }
    };

    const draw = (y: number, run: number, g: number) => {
      partying = false;
      const rectTop = top - y;
      const onScreen = !(rectTop > viewport.h || rectTop + height < 0);
      css(canvas, 'display', onScreen ? 'block' : 'none');
      if (!onScreen) return;
      const e = clamp01((run - runLen) / endLen);
      const holds = [{ c: blocks[MUSIC] - charX, len: stageHold }, { c: camAtk, len: holdLen }];
      let cam = 0;
      let rem = run;
      let mapped = false;
      for (const hd of holds) {
        const seg = (hd.c - cam) * 1.1;
        if (rem < seg) { cam += rem / 1.1; mapped = true; break; }
        rem -= seg;
        cam = hd.c;
        if (rem < hd.len) { mapped = true; break; }
        rem -= hd.len;
      }
      if (!mapped) cam = Math.min(camEnd, cam + rem / 1.1);
      const charWX = cam + charX;
      const now = performance.now();
      const moving = now - lastScroll < 150;
      if (e > 0) { if (Number.isNaN(t0)) t0 = now; } else t0 = NaN;
      const playing = !Number.isNaN(t0);
      const el = !playing ? -1 : reduce ? T_LOOP + HOP + REST / 2 : now - t0;
      if (charWX >= atkX - 0.5) {
        if (Number.isNaN(slashT0)) {
          slashT0 = now;
          if (!touch && !reduce && !locked) {
            locked = true;
            pauseScroll(true);
            lockTimer = window.setTimeout(() => { locked = false; pauseScroll(false); }, LOCK_MS);
          }
        }
      } else if (charWX < atkX - 30) slashT0 = NaN;
      const sinceAtk = Number.isNaN(slashT0) ? -1 : now - slashT0;
      const fightT = sinceAtk < 0 ? -1 : reduce ? FIGHT_END : sinceAtk;
      const anime = !reduce && sinceAtk >= 0;
      const sinceHit = anime ? sinceAtk - HIT : -1;
      let shakeX = 0;
      let shakeY = 0;
      const sinceClash = anime ? sinceAtk - CLASH : -1;
      if (sinceClash >= 0 && sinceClash < 180) {
        const amp = (1 - sinceClash / 180) * (mobile ? 3 : 5);
        shakeX = Math.round((Math.random() * 2 - 1) * amp);
        shakeY = Math.round((Math.random() * 2 - 1) * amp * 0.6);
      }
      if (sinceHit >= 0 && sinceHit < SHAKE) {
        const amp = (1 - sinceHit / SHAKE) * (mobile ? 5 : 9);
        shakeX = Math.round((Math.random() * 2 - 1) * amp);
        shakeY = Math.round((Math.random() * 2 - 1) * amp * 0.6);
      }
      if (sinceHit >= STUN && sinceHit < STUN + 160) {
        const amp = (1 - (sinceHit - STUN) / 160) * (mobile ? 3 : 5);
        shakeX += Math.round((Math.random() * 2 - 1) * amp);
        shakeY += Math.round((Math.random() * 2 - 1) * amp * 0.6);
      }
      const fightAnim = fightT >= 0 && fightT < FIGHT_END;
      if (charWX >= blocks[PC] - camD) { if (Number.isNaN(pcT0)) pcT0 = now; } else pcT0 = NaN;
      if (charWX >= blocks[NOODLES] - camD * 2.2) { if (Number.isNaN(noodT0)) noodT0 = now; } else noodT0 = NaN;
      const noodT = Number.isNaN(noodT0) ? -1 : reduce ? N_END : now - noodT0;
      if (charWX >= blocks[LEGO] - camD * 3) { if (Number.isNaN(legoT0)) legoT0 = now; } else legoT0 = NaN;
      const legoT = Number.isNaN(legoT0) ? -1 : reduce ? L_END : now - legoT0;
      const pcT = Number.isNaN(pcT0) ? -1 : reduce ? PC_END : now - pcT0;
      if (charWX >= blocks[PHOTO] - camD) { if (Number.isNaN(photoT0)) photoT0 = now; } else photoT0 = NaN;
      const photoT = Number.isNaN(photoT0) ? -1 : reduce ? P_END : now - photoT0;
      if (charWX >= blocks[MUSIC] - 0.5) { if (Number.isNaN(stageT0)) stageT0 = now; } else stageT0 = NaN;
      const stageT = Number.isNaN(stageT0) ? -1 : reduce ? S_CARD + 300 : now - stageT0;
      const fallK = clamp01((g - 0.55) / 0.33);
      if (fallK >= 1) { if (Number.isNaN(landT0)) landT0 = now; } else landT0 = NaN;
      const landT = Number.isNaN(landT0) ? -1 : now - landT0;
      const sideAnim = (noodT >= 0 && noodT < N_END) || (legoT >= 0 && legoT < L_END) || (pcT >= 0 && pcT < PC_END) || (photoT >= 0 && photoT < P_END) || (stageT >= 0 && stageT < S_END) || (landT >= 0 && landT < LAND_MS);
      const animating = !reduce && (playing || fightAnim || sideAnim);
      const key = `${run}|${g}|${moving}|${playing}`;
      if (key === lastKey) {
        if (!animating) return;
        if (touch && now - lastPaint < 30) { partying = true; return; }
      }
      lastPaint = now;
      lastKey = key;
      partying = animating;

      ctx.setTransform(dpr, 0, 0, dpr, dpr * shakeX, dpr * shakeY);
      const dusk = playing ? smooth((el - T_LEAP) / 1400) : 0;
      if (dusk > 0) {
        const grad = ctx.createLinearGradient(0, 0, 0, groundY);
        grad.addColorStop(0, mixHex(SKY, '#262a5e', dusk));
        grad.addColorStop(0.55, mixHex(SKY, '#7d5a9a', dusk));
        grad.addColorStop(1, mixHex(SKY, '#f29a62', dusk));
        ctx.fillStyle = grad;
      } else {
        const grad = ctx.createLinearGradient(0, 0, 0, groundY);
        grad.addColorStop(0, SKY);
        grad.addColorStop(0.55, '#9fcbf2');
        grad.addColorStop(1, '#d9eefa');
        ctx.fillStyle = grad;
      }
      ctx.fillRect(-20, -20, W + 40, H + 40);
      if (dusk > 0.35) {
        const sa = smooth((dusk - 0.35) / 0.5);
        const sp = mobile ? 2 : 3;
        ctx.fillStyle = '#fbfaf7';
        for (let i = 0; i < 34; i++) {
          const x = (((i * 173) % 997) / 997) * W;
          const y = (((i * 59) % 389) / 389) * H * 0.42;
          const tw = reduce ? 1 : 0.55 + 0.45 * Math.sin(now / (380 + (i % 5) * 90) + i * 1.7);
          ctx.globalAlpha = sa * tw * (i % 4 === 0 ? 1 : 0.7);
          ctx.fillRect(Math.round(x), Math.round(y), i % 6 === 0 ? sp * 2 : sp, i % 6 === 0 ? sp * 2 : sp);
        }
        ctx.globalAlpha = 1;
      }

      const poleX = endX - cam;
      const zc = smooth((el - T_ZOOM) / (T_LOOP - T_ZOOM));
      if (zc > 0) {
        const z = 1 + (zoomMax - 1) * zc;
        const aimX = Math.max(W * 0.5, W - (W - poleX) * zoomMax);
        const fx = poleX + (aimX - poleX) * zc;
        const fy = platY + (cut + (H - cut - footH) * 0.9 - platY) * zc;
        ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (fx - poleX * z), dpr * (fy - platY * z));
      }

      const cloudPx = mobile ? 4 : 6;
      const span = W + 500;
      for (let k = 0; k < 7; k++) {
        const wx = k * 330 + ((k * 137) % 120);
        const sx = ((((wx - cam * 0.3) % span) + span) % span) - 250;
        const sy = H * (0.12 + ((k * 53) % 26) / 100);
        drawCloud(ctx, sx, sy, cloudPx, dusk > 0 ? mixHex('#ffffff', '#f3b3a6', dusk) : '#ffffff');
      }

      drawDesert(ctx, W, groundY, LH, cam, mobile, dusk, dpr, skyX);
      drawTerrain(cam);
      camNow = cam;
      if (dusk > 0) {
        ctx.fillStyle = `rgba(34,20,62,${(0.34 * dusk).toFixed(3)})`;
        ctx.fillRect(-20, groundY, W + 40, H - groundY + 20);
      }

      const path = pathAt(charWX);
      let hits = 0;
      let active = -1;
      const bTop = blockBottom() - blockSize;
      const legoSX = blocks[LEGO] - cam;
      if (legoSX > -160 && legoSX < W + 160) drawLego(legoSX, legoT);
      if (legoT >= L_DONE) { hits++; active = LEGO; }
      const noodSX = blocks[NOODLES] - cam;
      if (noodSX > -160 && noodSX < W + 160) drawNoodles(noodSX, noodT, now);
      if (noodT >= N_CARD - 150) { hits++; active = NOODLES; }

      const coinPx = mobile ? 3 : 4;
      coins.forEach(c => {
        const sx = c.x - cam;
        if (sx < -30 || sx > W + 30) return;
        const d = charWX - c.x;
        const cy = groundY - c.h;
        if (d < 0) {
          const bob = reduce ? 0 : Math.round(Math.sin(now / 260 + c.x) * 2);
          drawDiamond(ctx, sx, cy + bob, coinPx, '#f2c94c');
          ctx.fillStyle = '#141414';
        } else if (d < 60) {
          ctx.globalAlpha = 1 - d / 60;
          drawDiamond(ctx, sx, cy - d * 0.6, coinPx, '#fbfaf7');
          ctx.globalAlpha = 1;
        }
      });

      const camSX = blocks[PHOTO] - cam;
      const pcSX = blocks[PC] - cam;
      if (pcSX > -120 && pcSX < W + 120) drawPC(pcSX, pcT);
      if (pcT >= PC_FLASH) { hits++; active = PC; }
      if (camSX > -100 && camSX < W + 100) drawCamera(camSX, photoT);
      if (photoT >= P_FLASH) { hits++; active = PHOTO; }
      const stageSX = blocks[MUSIC] - cam;
      const stageOn = stageSX > -stW && stageSX < W + stW;
      if (stageOn) drawStage(stageSX, stageT);
      if (stageT >= S_ON) { hits++; active = MUSIC; }
      if (fightT >= 0) drawLootChest(fightT, cam);
      if (fightT >= OPEN) { hits++; active = LOOT; }

      if (poleX < W + towerW * 2) drawEndTower(poleX, dusk);

      const spriteW = SPRITE_W * scale;
      const spriteH = SPRITE_H * scale;
      const flagH = flagPx * 6;
      const poleTop = platY - poleH;
      const hopH = 11 * scale;
      let kx = charX;
      let kTop = groundY - spriteH - path.h;
      const falling = fallK < 1 && run <= 0;
      if (falling) kTop = -spriteH - 20 + (groundY + 20) * fallK * fallK;
      let flagTop = poleTop;
      const floor = floorAt(charWX);
      let shadowY = floor < 0 ? -1 : groundY - floor;
      let shadowK = floor < 0 ? 0 : 1 - Math.min(1, (path.h - floor) / (jumpH * 1.4)) * 0.6;
      let dir = 1;
      let inFront = false;
      let sparkle = -1;
      let slash = -1;
      let glint = -1;
      let alert = -1;
      let clash = -1;
      let lunge = -1;
      let frame: FrameName = 'idle';
      if (playing) {
        shadowY = groundY;
        shadowK = 1;
        const gx = poleX - spriteW * 0.12;
        const reachX = towerW / 2 + capOver - merlon - spriteW / 2 - 4;
        const grabTop = poleTop + flagH + 2;
        const restTop = platY - spriteH;
        const lowFlag = restTop - flagH - 2;
        if (el < T_LEAP) {
          const a = el / T_LEAP;
          const y0 = groundY - spriteH;
          kx = charX + (gx - charX) * a;
          kTop = y0 + (grabTop - y0) * a - H * 0.08 * 4 * a * (1 - a);
          shadowK = (1 - a) * 0.5;
          frame = 'jump';
        } else if (el < T_LAND) {
          const b = (el - T_LEAP) / (T_LAND - T_LEAP);
          kx = gx;
          kTop = grabTop + (restTop - grabTop) * b;
          flagTop = kTop - flagH - 2;
          shadowK = 0;
          frame = 'jump';
        } else {
          shadowY = platY;
          let lift = 0;
          if (el < T_ZOOM) {
            kx = gx;
            flagTop = lowFlag;
          } else if (el < T_LOOP) {
            const u = Math.min(1, (el - T_ZOOM) / (T_STEP - T_ZOOM));
            kx = gx + (poleX - reachX - gx) * u;
            lift = u < 1 ? hopH * 0.6 * 4 * u * (1 - u) : 0;
            dir = u < 1 ? -1 : 1;
            inFront = true;
            flagTop = lowFlag + (poleTop - lowFlag) * smooth((el - T_ZOOM) / (T_LOOP - T_ZOOM));
          } else {
            const t = (el - T_LOOP) % CYCLE;
            let u = 1;
            if (t < HOP) u = t / HOP;
            else if (t < HOP + REST) sparkle = (t - HOP) / REST;
            else if (t < HOP * 2 + REST) { dir = -1; u = (t - HOP - REST) / HOP; }
            else { dir = -1; sparkle = (t - HOP * 2 - REST) / REST; }
            kx = poleX + dir * reachX * (u * 2 - 1);
            lift = sparkle < 0 ? hopH * 4 * u * (1 - u) : 0;
            inFront = dir === -1;
          }
          kTop = restTop - lift;
          shadowK = 1 - (lift / hopH) * 0.5;
          if (lift > 0) frame = 'jump';
        }
      } else {
        if (path.air || falling) frame = 'jump';
        else if (moving) frame = Math.floor(charWX / 22) % 2 === 0 ? 'run1' : 'run2';
        if (falling) { shadowK = fallK * 0.8; }
        if (stageT >= S_ON && stageT < S_OFF && !moving && !reduce) kTop -= (Math.floor(stageT / 300) % 2) * scale;
        if (anime && sinceAtk < RET1) {
          const back = -spriteW * 0.22;
          const fwd = spriteW * 0.75;
          if (sinceAtk < CLASH) {
            frame = sinceAtk > HOP1 - 80 ? 'jump' : 'idle';
            alert = sinceAtk;
          } else if (sinceAtk < ANTIC0) {
            const u = (sinceAtk - CLASH) / (ANTIC0 - CLASH);
            kx += back * smooth(u * 1.6);
            frame = u < 0.35 ? 'jump' : 'idle';
            clash = sinceAtk - CLASH;
          } else if (sinceAtk < ANTIC) {
            kx += back;
            frame = 'jump';
            alert = sinceAtk;
            if (sinceAtk > ANTIC - 170) glint = (sinceAtk - (ANTIC - 170)) / 170;
          } else if (sinceAtk < HIT) {
            const u = (sinceAtk - ANTIC) / LUNGE;
            kx += back + (fwd - back) * u * u;
            frame = 'idle';
            lunge = u;
          } else if (sinceAtk < RET0) {
            kx += fwd;
            frame = 'idle';
          } else {
            const u = smooth((sinceAtk - RET0) / (RET1 - RET0));
            kx += fwd * (1 - u);
            frame = Math.floor(sinceAtk / 90) % 2 ? 'run1' : 'run2';
            dir = u < 1 ? -1 : 1;
          }
          if (sinceAtk >= ANTIC) slash = sinceAtk - ANTIC;
          shadowK = 1;
        }
      }

      const towerOn = poleX < W + towerW * 2;
      const knight = () => {
        if (shadowK > 0 && shadowY > 0) {
          const shadowW = (SPRITE_W - 4) * scale * shadowK;
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(Math.round(kx - shadowW / 2), shadowY - 2, Math.round(shadowW), 4);
        }
        if (lunge >= 0) {
          drawSpeedLines(kx, kTop, lunge);
          for (let g = 3; g >= 1; g--) {
            ctx.globalAlpha = 0.12 * (4 - g);
            drawSprite(ctx, 'idle', kx - spriteW / 2 - g * spriteW * 0.32, kTop, scale);
          }
          ctx.globalAlpha = 1;
        }
        ctx.save();
        ctx.translate(Math.round(kx), 0);
        ctx.scale(dir, 1);
        drawSprite(ctx, frame, -spriteW / 2, kTop, scale);
        ctx.restore();
        if (slash >= 0 && !reduce) drawSlash(kx, kTop, slash);
        if (glint >= 0) drawGlint(kx + 4.5 * scale, kTop + scale, glint);
        if (alert >= 0) drawAlert(kx, kTop, alert);
        if (clash >= 0) drawClash(kx + spriteW * 0.6, kTop + spriteH * 0.45, clash);
        if (!playing) drawBrackets(kx, kTop, photoT);
        if (sparkle >= 0 && !reduce) {
          ctx.globalAlpha = 1 - sparkle;
          drawDiamond(ctx, kx, kTop - 14 - sparkle * 34, mobile ? 3 : 4, '#141414');
          ctx.globalAlpha = 1;
        }
      };
      if (inFront) {
        if (towerOn) drawFlag(poleX, flagTop, now);
        knight();
      } else {
        knight();
        if (towerOn) drawFlag(poleX, flagTop, now);
      }
      if (stageOn && !reduce) drawSpotlight(stageSX, stageT, charWX - blocks[MUSIC] - 10);
      if (!playing) drawDust(charX, landT);
      if (photoT >= P_FLASH && photoT < P_FLASH + 260 && !reduce) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.7 * (1 - (photoT - P_FLASH) / 260);
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.globalAlpha = 1;
      }
      if (anime) drawSlimeFight(fightT, cam, now);
      if (sinceHit >= 0 && sinceHit < 300) {
        const sp = slimeAt(fightT, cam);
        drawImpact(sp.x - cam, sp.top, sinceHit);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (playing && el >= FW0 && !reduce) drawFireworks((el - FW0) % FW_CYCLE);

      const cardFade = 1 - smooth(el / 300);
      css(hudRef.current, 'opacity', String(1 - smooth((el - T_ZOOM) / 400)));
      const thanksK = smooth((el - T_STEP) / 450);
      css(thanksRef.current, 'opacity', String(thanksK));
      css(thanksRef.current, 'visibility', thanksK > 0.01 ? 'visible' : 'hidden');

      if (countRef.current) {
        const count = `${hits}/${ITEMS.length}`;
        if (countRef.current.textContent !== count) countRef.current.textContent = count;
      }
      css(hintRef.current, 'opacity', hits === 0 ? String(1 - smooth((charWX - (blocks[0] - reach * 2.2)) / 60)) : '0');

      cardRefs.current.forEach((card, i) => {
        if (!card) return;
        if (i !== active) {
          css(card, 'opacity', '0');
          css(card, 'pointer-events', 'none');
          css(card, 'visibility', 'hidden');
          return;
        }
        const ax = i === LOOT ? lootX : blocks[i];
        let k: number;
        if (i === LOOT) k = smooth((fightT - LOOT_CARD) / 250) * (1 - smooth((charWX - lootX - spacing * 0.5) / 100));
        else if (i === NOODLES) k = smooth((noodT - N_CARD) / 260) * (1 - smooth((charWX - ax - spacing * 0.55) / 90));
        else if (i === LEGO) k = smooth((legoT - L_CARD) / 260) * (1 - smooth((charWX - ax - spacing * 0.55) / 90));
        else if (i === PC) k = smooth((pcT - PC_CARD) / 260) * (1 - smooth((charWX - ax - spacing * 0.55) / 90));
        else if (i === PHOTO) k = smooth((photoT - P_CARD) / 260) * (1 - smooth((charWX - ax - spacing * 0.55) / 90));
        else if (i === MUSIC) k = smooth((stageT - S_CARD) / 260) * (1 - smooth((charWX - (atkX - 60)) / 60));
        else {
          const d = charWX - ax;
          k = smooth(d / 55) * (1 - smooth((d - spacing * 0.55) / 90));
        }
        const imgW = cardW[i] ?? 0;
        const half = imgW / 2 + 6;
        const cx = Math.max(half + 12, Math.min(W - half - 12, ax - cam));
        const aTop = anchorTop[i] ?? bTop;
        css(card, 'visibility', k > 0.01 ? 'visible' : 'hidden');
        css(card, 'opacity', String(k * cardFade));
        css(card, 'transform', `translate3d(${cx.toFixed(1)}px, ${(aTop - 26 + (1 - k) * 24).toFixed(1)}px, 0) translate(-50%, -100%) scale(${(0.7 + 0.3 * k).toFixed(3)})`);
        css(card, 'pointer-events', k > 0.6 && cardFade > 0.9 ? 'auto' : 'none');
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
        const p = sectionProgress(top, height, y);
        const travelled = p * (gateLen + runLen + endLen);
        const g = clamp01(travelled / gateLen);
        gateRef.current?.update(g, charX, groundY - SPRITE_H * scale * 0.5);
        draw(y, Math.max(0, travelled - gateLen), g);
        if (partying) requestFrame();
      },
    });
    return () => {
      unsub();
      svhProbe?.remove();
      clearTimeout(idleTimer);
      clearTimeout(lockTimer);
      if (locked) pauseScroll(false);
    };
  }, []);

  return (
    <section id="interests" ref={sectionRef} className="relative" style={{ zIndex: 2, background: SKY }}>
      <div ref={stageRef} className="sticky top-0 h-[calc(var(--vu)*100)] overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 block" style={{ imageRendering: 'pixelated' }} aria-hidden="true" />

        <div ref={hudRef} className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-5 pt-20 sm:px-8 sm:pt-24">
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

        <div ref={thanksRef} className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-5 pt-20 text-center sm:pt-[72px]" style={{ opacity: 0, visibility: 'hidden' }}>
          <h2 className="text-[22px] text-white sm:text-[34px]" style={{ ...pixelFont, textShadow: '3px 3px 0 #141414' }}>THANK YOU!</h2>
          <p className="mt-4 text-[12px] text-white/85 sm:text-[14px]" style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}>Thanks for making it all the way to the end.</p>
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
            {item.more && (
              <span className="absolute right-2 top-2 border-2 border-[#141414] bg-white px-1.5 py-1 text-[9px] text-black sm:text-[10px]" style={pixelFont}>+{item.more.length}</span>
            )}
            <div className="flex items-center justify-between gap-2 border-t-[3px] border-[#141414] px-2.5 py-2 sm:px-3 sm:py-2.5">
              <span className="truncate text-[9px] text-black sm:text-[10px]" style={pixelFont}>{item.num} {item.label.toUpperCase()}</span>
              <span className="shrink-0 text-[10px] text-black/45 sm:text-[11px]">{item.sublabel}</span>
            </div>
          </button>
        ))}

        <LoadingGate ref={gateRef} />
      </div>

      <Lightbox item={open} onClose={close} />
    </section>
  );
}
