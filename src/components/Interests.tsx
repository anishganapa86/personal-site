import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { drawCloud, drawDiamond, drawSprite, HEAD_TOP_ROW, SPRITE_H, SPRITE_W, type FrameName } from './pixelSprite';
import { subscribe, viewport, docTop, css, lockScroll, glideTo } from '../lib/scroll';
import LoadingGate, { type GateHandle } from './LoadingGate';
import { drawJourney, prewarmJourney } from './journeyBackdrop';
import { GithubIcon, LinkedinIcon, MailIcon } from './icons';
import { EMAIL, GITHUB, LINKEDIN } from '../links';

/*
 * Interests: a short side-scrolling quest the reader plays.
 *
 * The knight leaves the castle, builds a Lego bridge over the gap, checks the
 * computer for directions, gets lost and plays music, is ambushed in the desert
 * (slime + bat, then a dragon), eats noodles to heal, and climbs the home tower
 * to photograph the sunset before the "Let's talk" ending.
 *
 * Each interest is a beat at a fixed spot on the path. Walking into a beat plays
 * a short scripted moment (input is held for it), then the photo card appears.
 */

const CONTACT = [
  { label: 'EMAIL', href: `mailto:${EMAIL}`, external: false, Icon: MailIcon },
  { label: 'GITHUB', href: GITHUB, external: true, Icon: GithubIcon },
  { label: 'LINKEDIN', href: LINKEDIN, external: true, Icon: LinkedinIcon },
];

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

// in story order: the card numbers follow the path
const ITEMS: Item[] = [
  { id: 'lego', num: '01', img: '/interest-lego.webp', alt: 'Lego collection', label: 'Lego', sublabel: 'Building & collecting', ratio: 4 / 5 },
  { id: 'pc', num: '02', img: '/interest-pc.webp', alt: 'PC setup', label: 'Tech / PC', sublabel: 'Where everything gets built', ratio: 1, more: [
    { src: '/interest-pc-2.webp', alt: 'MacBook on the desk in front of a backlit keyboard' },
  ] },
  { id: 'music', num: '03', img: '/interest-viola.webp', alt: 'Playing viola', label: 'Music', sublabel: 'Viola', ratio: 3 / 2 },
  { id: 'games', num: '04', img: '/interest-gaming.webp', alt: 'Elden Ring screenshot', label: 'Video games', sublabel: 'Elden Ring & more', ratio: 4 / 5, more: [
    { src: '/interest-games-2.webp', alt: 'Expedition 33 scene on a monitor' },
    { src: '/interest-games-3.webp', alt: 'Sekiro boss fight against Genichiro' },
    { src: '/interest-games-4.webp', alt: 'Super Nintendo World mountain with question blocks' },
  ] },
  { id: 'noodles', num: '05', img: '/interest-noodles.webp', alt: 'Hotpot noodle dish', label: 'Noodles', sublabel: 'Trying every dish', ratio: 1, more: [
    { src: '/interest-noodles-2.webp', alt: 'Beef noodle soup with zucchini and fish cake' },
    { src: '/interest-noodles-3.webp', alt: 'Spicy braised beef noodle soup with bok choy' },
  ] },
  { id: 'photo', num: '06', img: '/interest-unlv.webp', alt: 'UNLV campus', label: 'Photography', sublabel: 'Documenting places', ratio: 3 / 4, more: [
    { src: '/interest-photo-2.webp', alt: 'Orange and purple sunset clouds over a building and palm trees' },
    { src: '/interest-photo-3.webp', alt: 'Narrow city street at night with string lights in the trees' },
  ] },
];

const LEGO = 0;
const PC = 1;
const MUSIC = 2;
const LOOT = 3;
const NOODLES = 4;
const PHOTO = 5;

const SKY = '#7cb8ee';
const touch = window.matchMedia('(pointer: coarse)').matches;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pixelFont = { fontFamily: 'var(--font-pixel)' };

// ending: leap onto the tower, photograph the sunset, then zoom out to "Let's talk"
const T_LEAP = 650;
const T_LAND = 1550;
const T_ZOOM = 1750;
const T_STEP = 2200;
const T_LOOP = 2650;
const FW0 = T_LOOP + 150;
// photo: raise the camera, frame the sun, flash, then the photo card
const PH_RAISE = 300;
const PH_FLASH = 850;
const PH_CARD = 1050;
const PH_AUTO = 2400;

// movement
const RUN = 340;
const RUN_M = 230;
const HORSE_K = 1.3;
const GRAV = 2400;
const JUMP_V = 980;
const JUMP_V_M = 860;
const COYOTE = 130;
const HP_MAX = 6; // in half hearts

// leaving the castle: hop off the horse, get an idea, build the bridge
const DISMOUNT = 450;
const BULB0 = 1250;
const BUILD0 = 1750;
const HORSE_GO = 1700;

// what the knight says at each beat: [beat, text, start ms, end ms] (times are from the beat's start)
type Beat = 'lego' | 'pc' | 'music' | 'dragon' | 'noodles' | 'photo';
const LINES: [Beat, string, number, number][] = [
  ['lego', 'Hmm... I need a bridge.', 150, 1300],
  ['lego', 'Idea! Legos!', 1300, 2700],
  ['pc', 'Let me check the map.', 0, 1900],
  ['music', 'Wait... where am I?', 0, 1500],
  ['dragon', 'A dragon?!', 450, 1650],
  ['noodles', 'Noodles. Much better.', 300, 2100],
  ['photo', 'Perfect sunset.', 150, 1500],
];

// falling into the gap
const FALL_DARK = 450;
const FALL_WAKE = 1100;
const FALL_END = 1500;

// getting lost: "?" first, then frustration, then the viola comes out
const ANGRY0 = 650;
const LOST_MS = 1400;

// the dragon duel
const D_LAND = 900;
const D_FIRE1 = 1250;
const D_BURN1 = 1420;
const D_FIRE1E = 1950;
const D_CHARGE = 2100;
const D_SLASH1 = 2350;
const D_JUMP0 = 2560;
const D_SLASH2 = 2820;
const D_FIRE2 = 3050;
const D_BURN2 = 3220;
const D_FIRE2E = 3700;
// the finisher charges up before the last blow
const D_ANTIC = 3800;
const D_LUNGE = 4750;
const D_KILL = 4830;
const D_DIE = 5120;
const D_GONE = 5720;
const CH_DROP0 = D_KILL + 380;
const CH_DROP1 = CH_DROP0 + 260;
const CH_OPEN = CH_DROP1 + 420;
const CH_CARD = CH_OPEN + 60;
const D_END = CH_OPEN + 500;

// noodles: pick up, three bites, bowl gone
const NOOD_LIFT = 250;
const NOOD_BITE = 420;
const NOOD_EMPTY = NOOD_LIFT + NOOD_BITE * 3;
const NOOD_CARD = NOOD_EMPTY + 80;
const NOOD_END = NOOD_EMPTY + 350;

const HORSE_A = [
  '.................OO.....',
  '................OMMO....',
  '...............OMBBBO...',
  '..............OMBBBBBO..',
  '.............OMBBBEBBBO.',
  '............OMBBBBBBBBBO',
  'OOO........OMBBBBBOOOOO.',
  'OMMO......OBBBBBBO......',
  '.OMMOOOOOOBBBBBBO.......',
  '..OBBSSSSBBBBBBBO.......',
  '..OBBSSSSBBBBBBBO.......',
  '..OBBBBBBBBBBBBO........',
  '...OOBBOOOOOBBOO........',
  '....OBO.....OBO.........',
  '....OBO.....OBO.........',
  '....OKO.....OKO.........',
];
const HORSE_B = [
  ...HORSE_A.slice(0, 12),
  '...OBBBOOOOOBBBO........',
  '..OBO.........OBO.......',
  '.OBO...........OBO......',
  '.OKO...........OKO......',
];
const HORSE_PAL: Record<string, string> = { O: '#141414', B: '#9a6a3f', M: '#3b2a1e', E: '#141414', K: '#2a2018', S: '#b23a3a' };

const BULB = [
  '..OOOO..',
  '.OYYYYO.',
  'OYYWYYYO',
  'OYWYYYYO',
  'OYYYYYYO',
  '.OYYYYO.',
  '..OYYO..',
  '..OGGO..',
  '..OGGO..',
  '...OO...',
];
const BULB_PAL: Record<string, string> = { O: '#141414', Y: '#ffe066', W: '#fffbe0', G: '#9a968e' };

const ANGER = [
  '.X..X.',
  'XX..XX',
  '......',
  '......',
  'XX..XX',
  '.X..X.',
];

const VIOLA = [
  '..OOOO..........',
  '.OBBBBO.........',
  'OBBbbBBOOOOOOOO.',
  'OBBBBBBKKKKKKKKO',
  'OBBbbBBOOOOOOOOO',
  '.OBBBBO.......OO',
  '..OOOO..........',
];
// after a little playing, the knight points the way on
const S_KEEP = 2400;
// scorch marks on the armour after the dragon's fire
const SOOT: [number, number, number][] = [[3, 4, 0], [8, 3, 0], [2, 10, 0], [9, 11, 0], [5, 12, 1], [7, 15, 0], [4, 6, 1], [10, 9, 0], [6, 9, 0], [3, 13, 1]];
const VIOLA_PAL: Record<string, string> = { O: '#141414', B: '#a3542a', b: '#141414', K: '#3a2a20' };

const DRAGON = [
  '...OOOO...................',
  '..ORRRRO..................',
  '.ORREKRRO.................',
  'ORRRRRRRRO................',
  'OTTRRRRRRROOOOOOO.........',
  '.OOOTRRRRRRRRRRRRROO......',
  '....OOTRRRRRRRRRRRRRO...OO',
  '......OYYYRRRRRRRRRRRO.ORO',
  '......OYYYYYRRRRRRRRRROORO',
  '.......OYYYYYRRRRRRRRRRRRO',
  '........OOYYYRRRDDDRROOOO.',
  '..........ODDOOOODDO......',
  '..........ODO....ODO......',
  '..........OOO....OOO......',
];
const WING_UP = [
  '.......OO',
  '......OMMO',
  '.....OMMMO',
  '....OMMMMMO',
  '...OMMMMMMO',
  '..OMMMMMMO.',
  '.OMMMMMMO..',
];
const WING_DOWN = [
  'OOOOOOOOOO',
  'OMMMMMMMMO',
  '.OMMMMMMO.',
  '..OMMMMO..',
  '...OMMO...',
  '....OO....',
];
const DRAGON_PAL: Record<string, string> = { O: '#141414', R: '#c43c2c', D: '#7e2018', Y: '#f2b84c', M: '#e0703a', E: '#fbfaf7', K: '#141414', T: '#fbfaf7' };
const DRAGON_HIT: Record<string, string> = { O: '#141414', R: '#fbfaf7', D: '#d8d3c9', Y: '#fbfaf7', M: '#fbfaf7', E: '#141414', K: '#141414', T: '#141414' };

const QUESTION = [
  '.XXX.',
  'X...X',
  '....X',
  '...X.',
  '..X..',
  '.....',
  '..X..',
];

const LEGO_GREEN = '#58ab41';

// Lego stair/launch columns drop in one by one after the pile is built
const COL_STEP = 85;
const COL_FALL = 260;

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
const N_LIFT = 520;
const N_END = 1500;
const BOWL = [
  '.....OOOOOOLLLLLLLLOOOOOO.....',
  '...OOLLLLLLLBBBBBBLLLLLLLOO...',
  '.OOLLLBBBBBSBBBBMmBMMmBBLLLOO.',
  'OLLBBBBBBNNNNBBBBSBmMMBBBBBLLO',
  'OLLbBGGgNnNNnNNBBBBBBBEEEBbLLO',
  'OllbGGgWBNNnNNnBBBSBBEYYEbbllO',
  '.OhlllWSbbbbbnNPPWbbbbEEllldO.',
  '.OhhDlllllllbbbbbblllllllDddO.',
  '..OhhDDDDDDllllllllDDDDDDddO..',
  '...OhhDDDDDDDDDDDDDDDDDDddO...',
  '....OhhssssssssssssssssddO....',
  '.....OhhDDDDDDDDDDDDDDddO.....',
  '......OODDDDDDDDDDDDddOO......',
  '........OODDDDDDDDddOO........',
  '.........OKKKKKKKKKKO.........',
  '.........OKKKKKKKKKKO.........',
  '..........OOOOOOOOOO..........',
];
const BOWL_PAL: Record<string, string> = { O: '#141414', L: '#6b655d', l: '#57524b', D: '#2e2b28', d: '#1f1d1b', h: '#4a4540', s: '#3a3632', K: '#3b3936', B: '#a8461f', b: '#6e2a12', r: '#cf6a34', N: '#f3dba0', n: '#d4b06a', M: '#5a2e1c', m: '#8a4a2a', G: '#8fd06a', g: '#4f9a3a', W: '#e8f3d0', E: '#fbfaf7', Y: '#f2a93a', P: '#e88a9a', S: '#b8e07a' };
const L_STEP = 110;
const L_FALL = 230;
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

const S_ON = 260;
const S_CARD = 620;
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

type Phase = 'idle' | 'play' | 'end';
type Api = { start: () => void; skip: () => void };

export default function Interests() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gateRef = useRef<GateHandle>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hintRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const thanksRef = useRef<HTMLDivElement>(null);
  const heartRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const sayRef = useRef<HTMLParagraphElement>(null);
  const input = useRef({ left: false, right: false, jump: false });
  const api = useRef<Api | null>(null);
  const [open, setOpen] = useState<Item | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const openRef = useRef(false);
  openRef.current = open !== null;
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
    let lastH = -1;
    let mobile = false;
    let scale = 4;
    let groundY = 0;
    let charX = 0;
    let spacing = 0;
    let blockSize = 48;
    let jumpH = 84;
    let step = 40;
    let camEnd = 1;
    let top = 0;
    let dpr = 1;
    let endX = 0;
    let platY = 0;
    let poleH = 0;
    let towerW = 0;
    let capOver = 0;
    let merlon = 0;
    let flagPx = 4;
    let zoomMax = 1.7;
    let footH = 0;
    let LH = 0;
    let cut = 0;
    let svhProbe: HTMLDivElement | null = null;
    let columns: Column[] = [];
    let pitA = 0;
    let pitB = 0;
    let su = 0;
    let coins: { x: number; h: number; got: number }[] = [];
    let lootX = 0;
    let stW = 200;
    let slimePx = 4;
    let castleX = 0;
    let desertX = 0;
    let returnX = 0;
    let homeX = 0;
    let legoX = 0;
    let pcX = 0;
    let musicX = 0;
    let dragX = 0;
    let noodX = 0;
    let towerGo = 0;
    let warmed = false;
    const groundCache: Record<string, { key: string; c: HTMLCanvasElement } | undefined> = {};
    const cardW: number[] = [];
    const anchorTop: number[] = [];

    // game state
    let started = false;
    let gateT0 = NaN;
    let heroX = NaN;
    let vx = 0;
    let ky = 0;
    let vy = 0;
    let dir = 1;
    let lockUntil = 0;
    let moved = false;
    let hp = HP_MAX;
    let dragDone = false;
    let hurt = false;
    let endSeen = false;
    let standStart = NaN;
    let noodBites = 0;
    let fallT0 = NaN;
    let fallMoved = false;
    let horseAt = 0;
    let lastGround = 0;
    let jumpAt = -1e9;
    let endT0 = NaN;
    let contT0 = NaN;
    let endKX = 0;
    let camS = NaN;
    const beat = { lego: NaN, pc: NaN, music: NaN, dragon: NaN, noodles: NaN };

    const foot = section.nextElementSibling instanceof HTMLElement && section.nextElementSibling.tagName === 'FOOTER' ? section.nextElementSibling : null;
    let endShown = false;
    // one screen to play in; at the very end the footer slides in under the tower
    const showFooter = (on: boolean) => {
      endShown = on;
      // lets the nav mark "Contact" while "Let's talk" is on screen
      section.dataset.ended = on ? '1' : '';
      window.dispatchEvent(new Event('interests:state'));
      if (foot) css(foot, 'display', on ? '' : 'none');
      const want = `${Math.round(viewport.h + (on ? footH : 0))}px`;
      if (section.style.height !== want) section.style.height = want;
      css(section, 'margin-bottom', on ? `${-footH}px` : '0px');
      top = docTop(section);
    };
    const spriteW = () => SPRITE_W * scale;
    const dragonPx = () => (mobile ? 6 : 12);
    const spriteH = () => SPRITE_H * scale;
    const blockBottom = () => groundY - jumpH - (SPRITE_H - HEAD_TOP_ROW) * scale;
    const chestH = () => CHEST_SHUT.length * slimePx;
    const camPx = () => (mobile ? 3 : 4);
    const deskH = () => 9 * camPx();
    const legoPx = () => (mobile ? 1 : 2);
    const bowlPx = () => (mobile ? 3 : 4);
    const noodTop = () => groundY - bowlPx() * (BOWL.length + 20);
    const legoTop = () => groundY - Math.round(3.2 * legoPx()) - 4 * Math.round(9.6 * legoPx()) - 2 * legoPx();
    const pcTop = () => groundY - deskH() - 15 * camPx();
    const standPx = () => (mobile ? 3 : 4);
    const standH = () => standPx() * 36;
    const legoStop = () => legoX - spriteW() * 2.5;
    const pcStop = () => pcX - 15 * camPx() - spriteW() * 0.7;

    const layout = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const widthChanged = w !== lastW;
      const sizeChanged = widthChanged || h !== lastH;
      const prevEnd = endX;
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
      }
      scale = mobile ? 3 : 5;
      slimePx = mobile ? 4 : 6;
      groundY = LH - (mobile ? 64 : 84);
      // on touch the knight walks mid-screen so the corner controls never cover him
      charX = W * (touch ? 0.45 : mobile ? 0.22 : 0.26);
      spacing = mobile ? Math.max(W * 0.62, 230) : Math.max(W * 0.3, 380);
      blockSize = mobile ? 36 : 56;
      jumpH = mobile ? 62 : 92;
      step = mobile ? 32 : 48;
      const canyon = mobile ? 130 : 210;
      const sw = spriteW();

      const x0 = charX + W * (mobile ? 0.55 : 0.4);
      castleX = x0 - spacing * 0.2;
      legoX = x0 + spacing * 0.2;
      su = legoX + (mobile ? 110 : 170);
      pitA = su + (STEPS + 1) * step;
      pitB = pitA + canyon;
      const down0 = pitB + 2 * step;
      const descEnd = down0 + (STEPS - 1) * step;
      pcX = descEnd + spacing * 0.75;
      musicX = pcX + spacing * 1.05;
      desertX = musicX + spacing * 0.6;
      dragX = desertX + spacing * 0.75;
      lootX = dragX + sw * (mobile ? 2.2 : 3) + (DRAGON[0].length * dragonPx()) / 2;
      returnX = lootX + spacing * 0.9;
      noodX = returnX + spacing * 0.6;
      camEnd = noodX - charX + spacing * 0.95;
      endX = camEnd + W * 0.7;
      homeX = Math.max(noodX + spacing * 0.4, endX - W * 0.5);

      columns = [];
      for (let k = 0; k < STEPS; k++) columns.push({ x: su + k * step, h: (k + 1) * step });
      columns.push({ x: su + STEPS * step, h: STEPS * step });
      columns.push({ x: pitB, h: STEPS * step });
      columns.push({ x: pitB + step, h: STEPS * step });
      for (let j = 0; j < STEPS - 1; j++) columns.push({ x: down0 + j * step, h: (STEPS - 1 - j) * step });

      const top3 = STEPS * step;
      const peak = jumpH * 1.15;
      const leapA = pitA - step * 0.5;
      const leapB = pitB + step * 0.5;
      stW = mobile ? 120 : 180;

      coins = [];
      const nCoins = mobile ? 4 : 5;
      for (let i = 0; i < nCoins; i++) {
        const u = 0.18 + (0.64 * i) / (nCoins - 1);
        coins.push({ x: leapA + (leapB - leapA) * u, h: top3 + peak * 4 * u * (1 - u) + spriteH() * 0.55, got: NaN });
      }

      towerW = mobile ? 140 : 190;
      capOver = mobile ? 14 : 20;
      merlon = mobile ? 18 : 26;
      flagPx = mobile ? 3 : 5;
      zoomMax = mobile ? 1.3 : 1.4;
      platY = groundY - Math.round(LH * 0.34);
      towerGo = endX - towerW / 2 - capOver - sw * 0.9;
      // the footer stays hidden (display: none) until the ending, so measure it briefly
      if (foot) {
        const prev = foot.style.display;
        foot.style.display = '';
        footH = foot.offsetHeight || footH;
        foot.style.display = prev;
      }
      const seen = Math.min(window.innerHeight, window.visualViewport?.height ?? Infinity, document.documentElement.clientHeight);
      cut = Math.max(0, Math.round(H - seen));
      poleH = Math.round(Math.max((H - cut - footH) * 0.26, spriteH() + flagPx * 6 + 40));
      showFooter(endShown);
      css(thanksRef.current, 'transform', `translateY(${cut}px)`);
      top = docTop(section);
      warmed = false;
      camS = NaN;

      // keep the knight at the same point of the story when the world is resized
      if (Number.isNaN(heroX)) heroX = charX;
      else if (prevEnd > 0 && widthChanged) heroX = charX + ((heroX - charX) / Math.max(1, prevEnd - charX)) * (endX - charX);

      const bTop = blockBottom() - blockSize;
      ITEMS.forEach((item, i) => {
        anchorTop[i] = i === LOOT ? groundY - chestH() - 18
          : i === LEGO ? legoTop() - 10
          : i === NOODLES ? noodTop() - 10
          : i === PC ? pcTop() - 10
          : i === MUSIC ? groundY - standH() - 22
          : Math.min(platY + 40, groundY - 30);
        const el = cardRefs.current[i];
        if (!el) return;
        const short = LH < 560;
        const availH = Math.min(anchorTop[i], bTop + (mobile ? 30 : 50)) - 26 - (short ? 6 : mobile ? 96 : 116);
        const baseW = mobile ? Math.min(W - 48, 250) : 320;
        const labelH = mobile ? 46 : 54;
        let imgW = Math.max(short ? 90 : 120, Math.min(baseW, (availH - labelH) * item.ratio));
        if (i === PHOTO) {
          const sameAsOthers = Math.max(short ? 90 : 120, Math.min(baseW, (Math.min(groundY - 30, bTop + (mobile ? 30 : 50)) - 26 - (short ? 6 : mobile ? 96 : 116) - labelH) * item.ratio));
          const fits = (anchorTop[i] - 26 - (mobile ? 80 : 76) - labelH) * item.ratio;
          imgW = Math.max(110, Math.min(sameAsOthers, fits));
        }
        cardW[i] = imgW;
        css(el, 'width', `${imgW}px`);
      });
    };


    const groundTile = (kind: 'stone' | 'grass' | 'sand') => {
      const TP = kind === 'stone' ? (mobile ? 28 : 36) : mobile ? 192 : 288;
      const gh = H - groundY;
      const key = `${W}|${gh}|${TP}|${dpr}|${mobile}`;
      const hit = groundCache[kind];
      if (hit?.key === key) return { c: hit.c, TP };
      const gw = W + TP * 2;
      const c = document.createElement('canvas');
      c.width = Math.ceil(gw * dpr);
      c.height = Math.ceil(gh * dpr);
      const g = c.getContext('2d');
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (kind === 'stone') {
          const brickW = TP;
          const brickH = mobile ? 14 : 18;
          g.fillStyle = '#5f5b55';
          g.fillRect(0, 0, gw, gh);
          g.fillStyle = '#827e77';
          g.fillRect(0, 0, gw, 4);
          g.fillStyle = '#4b4843';
          for (let r = 0; 6 + r * brickH < gh; r++) {
            const y = 6 + r * brickH;
            g.fillRect(0, y + brickH - 2, gw, 2);
            const off = r % 2 ? brickW / 2 : 0;
            for (let x = -off; x < gw; x += brickW) if (x >= 0) g.fillRect(x, y, 2, brickH - 2);
          }
        } else {
          const grass = kind === 'grass';
          const top = mobile ? 10 : 14;
          const strata = grass ? ['#8a5f3c', '#7d5535', '#94683f', '#74502f'] : ['#b97a4e', '#a86b43', '#c4865a', '#9a5e3a'];
          let y = top;
          let i = 0;
          while (y < gh) {
            const th = (mobile ? 12 : 16) + ((i * 7) % 3) * (mobile ? 3 : 4);
            g.fillStyle = strata[i % strata.length];
            g.fillRect(0, y, gw, th + 6);
            g.fillStyle = 'rgba(0,0,0,0.12)';
            for (let x = 0; x < gw; x += 4) g.fillRect(x, y + Math.round(2 * Math.sin((Math.PI * 2 * (i + 2) * x) / TP + i)), 4, 2);
            y += th;
            i++;
          }
          g.fillStyle = grass ? '#6fb04a' : '#d9b37d';
          g.fillRect(0, 0, gw, top);
          g.fillStyle = grass ? '#92cf66' : '#ecd3a4';
          g.fillRect(0, 0, gw, 3);
          g.fillStyle = grass ? '#4f8f35' : '#b98e5c';
          g.fillRect(0, top - 2, gw, 2);
          for (let x = 0; x < gw; x += grass ? 6 : 9) {
            const k = (x * 7919) % 97;
            if (grass) {
              g.fillStyle = k % 2 ? '#4f8f35' : '#5c9e3e';
              g.fillRect(x, top - 2, 2, 2 + (k % 4));
            } else if (k % 3 === 0) {
              g.fillStyle = k % 2 ? '#c49a66' : '#efdcb6';
              g.fillRect(x + (k % 5), 4 + (k % (top - 7)), k % 4 ? 2 : 3, 2);
            }
          }
          for (let x = 0; x < gw; x += 23) {
            const k = (x * 104729) % 89;
            if (k % 4) continue;
            g.fillStyle = grass ? '#6a6a64' : '#8f5a38';
            g.fillRect(x, top + 8 + (k % 40), mobile ? 4 : 6, mobile ? 3 : 4);
            g.fillStyle = grass ? '#9a9a92' : '#c99366';
            g.fillRect(x, top + 8 + (k % 40), mobile ? 4 : 6, 1);
          }
        }
      }
      groundCache[kind] = { key, c };
      return { c, TP };
    };

    const drawTerrain = (cam: number) => {
      const cell = mobile ? 4 : 6;
      const jag = (row: number) => {
        const k = (row * 37 + 11) % 13;
        return (k - 6) * cell * (row === 0 ? 1.4 : 1);
      };
      const zones: ['stone' | 'sand' | 'grass', number, number, boolean, boolean][] = [
        ['stone', -1e9, castleX, false, false],
        ['sand', desertX - 120, returnX + 120, false, false],
        ['stone', homeX, 1e9, false, false],
        ['grass', castleX, desertX, false, true],
        ['grass', returnX, homeX, true, false],
      ];
      zones.forEach(([kind, za, zb, jagL, jagR]) => {
        const sa = Math.max(-140, Math.round(za - cam));
        const sb = Math.min(W + 140, Math.round(zb - cam));
        if (sb <= sa) return;
        const { c, TP } = groundTile(kind);
        ctx.save();
        ctx.beginPath();
        if (jagL || jagR) {
          const rows: number[] = [];
          for (let y = groundY; y < H; y += cell) rows.push(y);
          ctx.moveTo(jagL ? Math.round(sa - jag(0)) : sa, groundY);
          rows.forEach((y, row) => {
            const x = jagR ? Math.round(sb + jag(row)) : sb;
            ctx.lineTo(x, y);
            ctx.lineTo(x, y + cell);
          });
          for (let row = rows.length - 1; row >= 0; row--) {
            const x = jagL ? Math.round(sa - jag(row + 5)) : sa;
            ctx.lineTo(x, rows[row] + cell);
            ctx.lineTo(x, rows[row]);
          }
          ctx.closePath();
        } else ctx.rect(sa, groundY, sb - sa, H - groundY);
        ctx.clip();
        ctx.drawImage(c, -Math.round(((cam % TP) + TP) % TP), groundY, c.width / dpr, c.height / dpr);
        ctx.restore();
      });

      const pa = Math.round(pitA - cam);
      const pb = Math.round(pitB - cam);
      if (pb > 0 && pa < W) {
        ctx.fillStyle = '#2e1f14';
        ctx.fillRect(pa, groundY, pb - pa, H - groundY);
        ctx.fillStyle = '#3d2a1b';
        for (let y = groundY + 12; y < H; y += 18) ctx.fillRect(pa, y, pb - pa, 3);
        ctx.fillStyle = '#1e140c';
        ctx.fillRect(pa, groundY, pb - pa, 8);
        ctx.fillStyle = '#141414';
        ctx.fillRect(pa - 3, groundY, 3, H - groundY);
        ctx.fillRect(pb, groundY, 3, H - groundY);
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

    const drawNoodles = (sx: number, t: number, now: number, px = bowlPx(), baseY = groundY) => {
      const bw = BOWL[0].length * px;
      const bh = BOWL.length * px;
      const bx = Math.round(sx - bw / 2);
      const by = baseY - bh;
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
      if (baseY >= groundY - 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(Math.round(sx - bw * 0.36), groundY - 2, Math.round(bw * 0.72), 4);
      }
      drawGrid(ctx, BOWL, BOWL_PAL, bx, by, px);
      const baseX = bx + 11 * px;
      const stickY = by + 4 * px;
      const tipX = baseX + px;
      const tipY = stickY - lift * px * 14;
      const span = stickY - tipY;
      if (lift > 0.02) {
        const strands = [-2.2, -1.1, 0, 1.1, 2.2];
        strands.forEach((spread, n) => {
          const light = n % 2 ? '#e9cf8e' : '#f6e4b0';
          for (let y = tipY + px; y <= stickY; y += Math.max(1, px / 2)) {
            const f = (y - tipY) / Math.max(1, span);
            const sway = Math.sin(f * 4 + n * 1.7 + (live ? now / 160 : 0)) * px * 0.45 * f;
            const x = tipX + spread * px * Math.pow(f, 0.8) + sway;
            const w = Math.max(2, Math.round(px * 0.75));
            ctx.fillStyle = '#b98f4e';
            ctx.fillRect(Math.round(x) + w - 1, Math.round(y), 1, Math.ceil(px / 2));
            ctx.fillStyle = light;
            ctx.fillRect(Math.round(x), Math.round(y), w - 1, Math.ceil(px / 2));
          }
        });
      }
      const sticks: [number, string, string][] = [[-0.6, '#c9955a', '#8a5a2e'], [0.6, '#b07a42', '#6e4522']];
      sticks.forEach(([off, light, dark]) => {
        const n = 17;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < n; i++) {
            const x = tipX + px * 0.5 + i * px * 0.72 + off * px * (i / n) * 2;
            const y = tipY + px * 0.6 - i * px * 0.86 + off * px * 0.4;
            if (pass === 0) {
              ctx.fillStyle = '#141414';
              ctx.fillRect(Math.round(x - 1), Math.round(y - 1), px + 2, px + 2);
            } else {
              ctx.fillStyle = i > n - 4 ? dark : light;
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
      if (t >= PC_FLASH + 160) {
        drawMap(scx, scy, sw, sh, t, lp);
      } else {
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



    const stageLight = (t: number) => (t < 0 ? 0 : smooth(t / S_ON));

    const drawStage = (sx: number, t: number) => {
      const L = stageLight(t);
      const q = standPx();
      const x = Math.round(sx);
      const deskTop = groundY - standH();
      const deskH = q * 12;
      const deskW = q * 20;
      const poleTop = deskTop + deskH;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - q * 8, groundY - 2, q * 16, 4);
      ctx.fillStyle = '#141414';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x - q * (2 + i * 2), groundY - q * (4 - i), q * 2, q);
        ctx.fillRect(x + q * i * 2, groundY - q * (4 - i), q * 2, q);
      }
      ctx.fillRect(x - Math.ceil(q / 2) - 1, poleTop, q + 2, groundY - poleTop - q * 3);
      ctx.fillStyle = '#4a4a4f';
      ctx.fillRect(x - Math.ceil(q / 2), poleTop, q, groundY - poleTop - q * 3);
      ctx.fillStyle = '#7a7a80';
      ctx.fillRect(x - Math.ceil(q / 2), poleTop, Math.max(1, Math.round(q / 3)), groundY - poleTop - q * 3);
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - q, poleTop + q * 6, q * 2, q * 2);
      const dx = x - deskW / 2;
      ctx.fillRect(dx - 2, deskTop - 2, deskW + 4, deskH + 4);
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(dx, deskTop, deskW, deskH);
      ctx.fillStyle = '#141414';
      ctx.fillRect(dx - q, deskTop + deskH - q, deskW + q * 2, q + 2);
      const paper = L > 0 ? mixHex('#e9e1cc', '#fffaea', L) : '#e9e1cc';
      const pw = deskW / 2 - q * 1.5;
      [dx + q, x + q * 0.5].forEach((px0, page) => {
        ctx.fillStyle = paper;
        ctx.fillRect(Math.round(px0), deskTop + q, Math.round(pw), deskH - q * 2.5);
        ctx.fillStyle = '#8b8577';
        for (let st = 0; st < 2; st++) {
          const sy = deskTop + q * 2 + st * q * 4;
          for (let l = 0; l < 4; l++) ctx.fillRect(Math.round(px0 + q * 0.5), Math.round(sy + l * Math.max(2, q * 0.7)), Math.round(pw - q), 1);
          ctx.fillStyle = '#141414';
          for (let n = 0; n < 4; n++) {
            const nx = Math.round(px0 + q * (1 + n * 1.6 + page * 0.4));
            const ny = Math.round(sy + ((n * 3 + st + page) % 4) * Math.max(2, q * 0.7) - 1);
            ctx.fillRect(nx, ny, Math.max(2, q), Math.max(2, Math.round(q * 0.8)));
          }
          ctx.fillStyle = '#8b8577';
        }
      });
    };

    const drawSpotlight = (sx: number, t: number, away: number) => {
      const L = stageLight(t) * (1 - smooth(away / 140));
      if (L <= 0) return;
      const topW = mobile ? 14 : 22;
      const botW = stW * 0.5;
      ctx.beginPath();
      ctx.rect(-20, -20, W + 40, H + 40);
      ctx.moveTo(sx - topW, -20);
      ctx.lineTo(sx - botW, groundY + 4);
      ctx.lineTo(sx + botW, groundY + 4);
      ctx.lineTo(sx + topW, -20);
      ctx.closePath();
      ctx.fillStyle = `rgba(8,10,24,${(0.58 * L).toFixed(3)})`;
      ctx.fill('evenodd');
      ctx.beginPath();
      ctx.moveTo(sx - topW, -20);
      ctx.lineTo(sx - botW, groundY + 4);
      ctx.lineTo(sx + botW, groundY + 4);
      ctx.lineTo(sx + topW, -20);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,236,190,${(0.16 * L).toFixed(3)})`;
      ctx.fill();
      ctx.fillStyle = `rgba(255,236,190,${(0.3 * L).toFixed(3)})`;
      ctx.fillRect(Math.round(sx - botW), groundY, Math.round(botW * 2), 3);

      const gp = mobile ? 2 : 3;
      const deskTop = groundY - standH();
      for (let i = 0; i < 8; i++) {
        const u = ((t - i * 160) % 1200) / 1200;
        if (t - i * 160 < 0 || u <= 0) continue;
        const side = i % 2 ? 1 : -1;
        const x = sx + side * (standPx() * 4 + u * (mobile ? 30 : 50)) + Math.sin(u * 7 + i) * 6;
        const y = deskTop - u * (mobile ? 80 : 130);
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


    // effects are drawn at low resolution and scaled up with hard edges: chunky pixels, complete shapes
    let pixC: HTMLCanvasElement | null = null;
    let pixG: CanvasRenderingContext2D | null = null;
    const pixelLayer = (paint: (g: CanvasRenderingContext2D, px: number) => void) => {
      const px = mobile ? 3 : 4;
      const w = Math.ceil(W / px) + 2;
      const h = Math.ceil(H / px) + 2;
      if (!pixC) {
        pixC = document.createElement('canvas');
        pixG = pixC.getContext('2d');
      }
      if (!pixG) return;
      if (pixC.width !== w || pixC.height !== h) {
        pixC.width = w;
        pixC.height = h;
      }
      pixG.setTransform(1, 0, 0, 1, 0, 0);
      pixG.clearRect(0, 0, w, h);
      pixG.setTransform(1 / px, 0, 0, 1 / px, 0, 0);
      paint(pixG, px);
      const smoothing = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pixC, 0, 0, w, h, 0, 0, w * px, h * px);
      ctx.imageSmoothingEnabled = smoothing;
    };

    // a big crescent swing: afterimages, glowing edge, bright core, a speed burst and flying sparks
    const drawArcSlash = (cx: number, cy: number, rx: number, ry: number, t: number, a0: number, a1: number, width: number, gold: boolean) => {
      if (t < 0 || reduce) return;
      const SWEEP = 110;
      const HOLD = 230;
      const FADE = 320;
      const sweep = clamp01(t / SWEEP);
      const fade = clamp01((t - SWEEP - HOLD) / FADE);
      if (fade >= 1) return;
      const dirA = Math.sign(a1 - a0) || 1;
      const head = a0 + (a1 - a0) * (1 - (1 - sweep) * (1 - sweep));
      const span = (a1 - a0) * 0.92;
      const tail = fade > 0 ? head - span * (1 - fade) : head - span * sweep;
      if (Math.abs(head - tail) < 0.02) return;
      const k = ry / rx;
      const pt = (a: number, d: number) => [cx + Math.cos(a) * (rx + d), cy + Math.sin(a) * (ry + d * k)] as const;
      const edge = gold ? '#f2c94c' : '#8fd3ff';
      const deep = gold ? '#e0703a' : '#3f7fd9';
      pixelLayer((g, px) => {
        const shape = (hd: number, tl: number, w: number) => {
          const N = 40;
          g.beginPath();
          for (let i = 0; i <= N; i++) {
            const u = i / N;
            const a = tl + (hd - tl) * u;
            const th = w * Math.pow(u, 0.55) * Math.sin(Math.PI * (0.04 + 0.92 * u));
            const [x, y] = pt(a, th / 2);
            if (i === 0) g.moveTo(x, y);
            else g.lineTo(x, y);
          }
          for (let i = N; i >= 0; i--) {
            const u = i / N;
            const a = tl + (hd - tl) * u;
            const th = w * Math.pow(u, 0.55) * Math.sin(Math.PI * (0.04 + 0.92 * u));
            const [x, y] = pt(a, -th / 2);
            g.lineTo(x, y);
          }
          g.closePath();
        };
        const base = 1 - fade;
        // afterimages trailing the blade
        [[0.5, 0.18], [0.25, 0.32]].forEach(([lag, a]) => {
          g.globalAlpha = base * a;
          g.fillStyle = deep;
          shape(head - dirA * lag, tail - dirA * lag * 0.6, width * 1.1);
          g.fill();
        });
        g.globalAlpha = base;
        g.shadowColor = edge;
        g.shadowBlur = touch ? 0 : (width * 1.4) / px;
        g.fillStyle = edge;
        shape(head, tail, width * 1.7);
        g.globalAlpha = base * 0.55;
        g.fill();
        g.shadowBlur = 0;
        g.globalAlpha = base;
        g.fillStyle = edge;
        shape(head, tail, width);
        g.fill();
        g.fillStyle = '#ffffff';
        shape(head, tail, width * 0.45);
        g.fill();
        // speed burst as the swing starts
        if (t < 170) {
          const u = t / 170;
          g.globalAlpha = 1 - u;
          g.fillStyle = '#ffffff';
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + 0.2;
            const r0 = rx * (0.35 + u * 0.5);
            const len = rx * (0.35 + (i % 3) * 0.12);
            for (let d = 0; d < len; d += px) g.fillRect(cx + Math.cos(a) * (r0 + d), cy + Math.sin(a) * (r0 + d) * k, px, px);
          }
        }
        // sparks thrown off the leading edge
        for (let i = 0; i < 16; i++) {
          const life = clamp01((t - i * 10) / (HOLD + FADE));
          if (life <= 0 || life >= 1) continue;
          const a = tail + (head - tail) * (0.5 + (i % 6) * 0.08);
          const [x, y] = pt(a, width * (0.4 + life * (1.6 + (i % 3) * 0.6)));
          g.globalAlpha = (1 - life) * base;
          g.fillStyle = i % 3 ? '#ffffff' : edge;
          const sz = px * (i % 4 === 0 ? 2 : 1);
          g.fillRect(x, y + life * life * 40, sz, sz);
        }
        g.globalAlpha = 1;
      });
    };

    // ground slash: a wide, low sweep in front of the knight
    const drawSlash = (kx: number, kTop: number, t: number) => {
      const sw = spriteW();
      const sh = spriteH();
      drawArcSlash(kx + sw * 0.6, kTop + sh * 0.5, sw * 2.9, sh * 0.85, t, -Math.PI * 0.85, Math.PI * 0.45, sw * 0.72, false);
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
      const tn = (h: string) => (dusk > 0 ? mixHex(h, '#3a2350', 0.32 * dusk) : h);
      const tx = Math.round(px - towerW / 2);
      const capX = tx - capOver;
      const capW = towerW + capOver * 2;
      const capH = mobile ? 12 : 16;
      const bodyY = platY + capH;
      const bw = mobile ? 24 : 32;
      const bh = mobile ? 12 : 16;
      ctx.fillStyle = '#141414';
      ctx.fillRect(tx - 2, bodyY, towerW + 4, groundY - bodyY);
      ctx.fillStyle = tn('#9b978f');
      ctx.fillRect(tx, bodyY, towerW, groundY - bodyY);
      ctx.fillStyle = tn('#86827b');
      for (let r = 0; bodyY + r * bh < groundY; r++) {
        const y = bodyY + r * bh;
        ctx.fillRect(tx, y, towerW, 2);
        for (let x = tx + (r % 2 ? bw / 2 : 0); x < tx + towerW; x += bw) ctx.fillRect(Math.round(x), y, 2, Math.min(bh, groundY - y));
      }
      ctx.fillStyle = tn('#6c6861');
      ctx.fillRect(tx, bodyY, towerW, 4);
      const ww = mobile ? 12 : 18;
      const wh = mobile ? 20 : 28;
      const wy = bodyY + (mobile ? 22 : 32);
      ctx.fillStyle = tn('#3b3936');
      ctx.fillRect(Math.round(px - ww / 2), wy + 4, ww, wh - 4);
      ctx.fillRect(Math.round(px - ww / 2 + 3), wy, ww - 6, 4);
      const dw = Math.round(towerW * 0.34);
      const dh = Math.round((groundY - bodyY) * 0.26);
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(px - dw / 2), groundY - dh + 6, dw, dh - 6);
      ctx.fillRect(Math.round(px - dw / 2 + 4), groundY - dh, dw - 8, 6);
      ctx.fillStyle = '#141414';
      ctx.fillRect(capX - 2, platY - 2, capW + 4, capH + 4);
      ctx.fillStyle = tn('#9b978f');
      ctx.fillRect(capX, platY, capW, capH);
      ctx.fillStyle = tn('#b4b0a8');
      ctx.fillRect(capX, platY, capW, 3);
      [capX, capX + capW - merlon].forEach(mx => {
        ctx.fillStyle = '#141414';
        ctx.fillRect(mx - 2, platY - merlon - 2, merlon + 4, merlon + 2);
        ctx.fillStyle = tn('#9b978f');
        ctx.fillRect(mx, platY - merlon, merlon, merlon);
        ctx.fillStyle = tn('#b4b0a8');
        ctx.fillRect(mx, platY - merlon, merlon, 3);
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

    const drawCell = (x: number, y: number, s: number, color: string) => {
      const p = Math.max(1, Math.round(s / 24));
      const studs = Math.max(2, Math.round(s / (8 * p)));
      const pitch = s / studs;
      const X = Math.round(x);
      const Y = Math.round(y);
      for (let k = 0; k < studs; k++) drawStud(X + (k + 0.5) * pitch, Y, color, p);
      ctx.fillStyle = shade(color, 0.5);
      ctx.fillRect(X - 1, Y - 1, s + 2, s + 2);
      ctx.fillStyle = color;
      ctx.fillRect(X, Y, s, s);
      ctx.fillStyle = shade(color, 1.2);
      ctx.fillRect(X, Y, s, p);
      ctx.fillRect(X, Y, p, s);
      ctx.fillStyle = shade(color, 0.78);
      ctx.fillRect(X, Y + s - p, s, p);
      ctx.fillRect(X + s - p, Y, p, s);
      ctx.fillStyle = shade(color, 0.62);
      ctx.fillRect(X + p, Y + Math.round(s / 2), s - p * 2, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(X + p * 2, Y + p * 2, Math.round(s * 0.3), 1);
    };

    // the stair and launch columns, built from Lego once the pile is done
    const drawLegoColumns = (cam: number, buildT: number) => {
      if (buildT < L_DONE) return;
      const drop = mobile ? 220 : 340;
      columns.forEach((c, k) => {
        const t0 = L_DONE + k * COL_STEP;
        if (buildT < t0) return;
        const sx = c.x - cam;
        if (sx > W + step || sx < -step * 2) return;
        const u = reduce ? 1 : clamp01((buildT - t0) / COL_FALL);
        const off = -(1 - u) * (1 - u) * drop;
        for (let y = groundY - step; y >= groundY - c.h - 0.5; y -= step) drawCell(sx, y + off, step, LEGO_GREEN);
        if (u >= 1 && buildT - t0 < COL_FALL + 220 && !reduce) drawDust(sx + step / 2, buildT - t0 - COL_FALL);
      });
    };

    // map with the route, then a results panel: "found where to go"
    const drawMap = (x: number, y: number, w: number, h: number, t: number, lp: number) => {
      ctx.fillStyle = '#d7e8b4';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#9cc77a';
      for (let i = 0; i < 6; i++) ctx.fillRect(x + ((i * 37) % Math.max(1, w - lp * 3)), y + ((i * 23) % Math.max(1, h - lp * 2)), lp * 3, lp * 2);
      ctx.fillStyle = '#7cb8ee';
      ctx.fillRect(x, y + Math.round(h * 0.55), Math.round(w * 0.3), lp);
      const mapW = w * 0.56;
      const n = 12;
      const shown = Math.min(n, Math.floor((t - PC_FLASH - 160) / 40));
      ctx.fillStyle = '#d64545';
      for (let i = 0; i < shown; i++) {
        const u = i / (n - 1);
        const px = x + lp * 2 + u * (mapW - lp * 5);
        const py = y + h - lp * 3 - u * (h - lp * 6) + Math.sin(u * 9) * lp * 1.5;
        if (i % 2 === 0) ctx.fillRect(Math.round(px), Math.round(py), lp, lp);
      }
      const ex = Math.round(x + mapW - lp * 3);
      const ey = Math.round(y + lp * 2);
      if (shown >= n) {
        // destination pin
        ctx.fillStyle = '#141414';
        ctx.fillRect(ex - 1, ey - 1, lp * 2 + 2, lp * 2 + 2);
        ctx.fillStyle = '#e23b3b';
        ctx.fillRect(ex, ey, lp * 2, lp * 2);
        ctx.fillStyle = '#141414';
        ctx.fillRect(ex + Math.round(lp / 2), ey + lp * 2, lp, lp);
      }
      if (Math.floor(t / 240) % 2 === 0) {
        ctx.fillStyle = '#141414';
        ctx.fillRect(x + lp * 2, y + h - lp * 3, lp, lp);
      }
      // results list slides in once the route is drawn
      const rt = t - PC_FLASH - 160 - n * 40;
      if (rt < 0) return;
      const pw = Math.round(w * 0.42);
      const slide = reduce ? 1 : smooth(rt / 220);
      const px0 = Math.round(x + w - pw * slide);
      ctx.fillStyle = '#fbfaf7';
      ctx.fillRect(px0, y, pw, h);
      ctx.fillStyle = '#141414';
      ctx.fillRect(px0, y, 1, h);
      const rowH = Math.max(lp * 3, Math.floor((h - lp * 2) / 3));
      for (let r = 0; r < 3; r++) {
        const ry = y + lp + r * rowH;
        const best = r === 0;
        if (best) {
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(px0 + lp, ry, pw - lp * 2, rowH - lp);
          ctx.fillStyle = '#e9fbe9';
          ctx.fillRect(px0 + lp + 1, ry + 1, pw - lp * 2 - 2, rowH - lp - 2);
        }
        ctx.fillStyle = best ? '#e23b3b' : '#b5b0a8';
        ctx.fillRect(px0 + lp * 2, ry + lp, lp, lp);
        ctx.fillStyle = best ? '#141414' : '#8b8577';
        ctx.fillRect(px0 + lp * 4, ry + lp, Math.round(pw * 0.5), Math.max(1, Math.round(lp / 2)));
        ctx.fillStyle = '#b5b0a8';
        ctx.fillRect(px0 + lp * 4, ry + lp * 2, Math.round(pw * 0.32), Math.max(1, Math.round(lp / 2)));
        if (best && Math.floor(rt / 300) % 2 === 0) {
          ctx.fillStyle = '#2f9e55';
          ctx.fillRect(px0 + pw - lp * 3, ry + lp * 2, lp, lp);
          ctx.fillRect(px0 + pw - lp * 2, ry + lp, lp, lp);
          ctx.fillRect(px0 + pw - lp * 4, ry + lp + Math.round(lp / 2), lp, lp);
        }
      }
    };

    const bubble = (cx: number, top: number, grid: string[], color: string, px: number) => {
      const gw = grid[0].length * px;
      const gh = grid.length * px;
      const x = Math.round(cx - gw / 2);
      const y = Math.round(top - gh);
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - px * 2, y - px * 2, gw + px * 4, gh + px * 4);
      ctx.fillStyle = '#fbfaf7';
      ctx.fillRect(x - px, y - px, gw + px * 2, gh + px * 2);
      ctx.fillRect(Math.round(cx - px / 2), y + gh + px, px, px * 2);
      drawGrid(ctx, grid, { X: color }, x, y, px);
    };

    const drawHorse = (cx: number, base: number, frameB: boolean, face: number) => {
      const p = mobile ? 3 : 5;
      const gw = HORSE_A[0].length * p;
      const gh = HORSE_A.length * p;
      ctx.save();
      ctx.translate(Math.round(cx), 0);
      ctx.scale(face, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(Math.round(-gw * 0.35), groundY - 2, Math.round(gw * 0.6), 4);
      drawGrid(ctx, frameB ? HORSE_B : HORSE_A, HORSE_PAL, -gw / 2, base - gh, p);
      ctx.restore();
    };

    const drawBulb = (cx: number, top: number, t: number, now: number) => {
      if (t < 0 || t > BUILD0 - BULB0 + 500) return;
      const p = mobile ? 3 : 4;
      const pop = reduce ? 1 : Math.min(1, t / 140);
      const fade = 1 - clamp01((t - (BUILD0 - BULB0 + 200)) / 300);
      const gw = BULB[0].length * p;
      const gh = BULB.length * p;
      const y = top - gh - p * 3 - (1 - pop) * 12;
      ctx.globalAlpha = fade;
      const glow = reduce ? 1 : 0.6 + 0.4 * Math.sin(now / 90);
      ctx.fillStyle = '#ffe066';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = gw * 0.75;
        const r1 = r0 + p * 3 * glow;
        for (let r = r0; r < r1; r += p) ctx.fillRect(Math.round(cx + Math.cos(a) * r - p / 2), Math.round(y + gh * 0.4 + Math.sin(a) * r - p / 2), p, p);
      }
      drawGrid(ctx, BULB, BULB_PAL, cx - gw / 2, y, p);
      ctx.globalAlpha = 1;
    };

    const dragonDims = () => {
      const p = dragonPx();
      return { p, bw: DRAGON[0].length * p, bh: DRAGON.length * p };
    };

    const dragonAt = (t: number, cam: number, now: number) => {
      const { p, bw, bh } = dragonDims();
      const landTop = groundY - bh;
      if (t < D_LAND) {
        const u = t / D_LAND;
        const e = 1 - (1 - u) * (1 - u);
        const sx = cam + W + bw;
        return { x: sx + (lootX - sx) * e, top: -bh + (landTop + bh) * e, fly: true };
      }
      let top = landTop;
      let x = lootX;
      const rear = (a: number, b: number) => (t >= a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) * p * 2 : 0);
      top -= rear(D_FIRE1 - 250, D_FIRE1E) + rear(D_FIRE2 - 250, D_FIRE2E);
      const recoil = (h: number) => (t >= h && t < h + 300 ? Math.sin(((t - h) / 300) * Math.PI) * p * 5 : 0);
      x += recoil(D_SLASH1 + 80) + recoil(D_SLASH2 + 80) + recoil(D_KILL) * 1.8;
      if (t >= D_KILL && t < D_DIE && !reduce) x += (Math.random() * 2 - 1) * p * 0.6;
      if (t < D_FIRE1 - 250 && !reduce) top -= Math.abs(Math.sin(now / 260)) * p * 0.5;
      return { x, top, fly: false };
    };

    const drawDragon = (t: number, cam: number, now: number) => {
      if (t < 0 || t > D_GONE) return null;
      const { p, bw, bh } = dragonDims();
      const d = dragonAt(t, cam, now);
      const sx = d.x - cam - bw / 2;
      const dying = t >= D_DIE;
      const alpha = dying ? 1 - clamp01((t - D_DIE) / (D_GONE - D_DIE - 200)) : 1;
      if (alpha <= 0) return null;
      const lift = clamp01((groundY - (d.top + bh)) / (H * 0.6));
      ctx.fillStyle = `rgba(0,0,0,${(0.3 * (1 - lift) * alpha).toFixed(3)})`;
      const shw = bw * (0.75 - lift * 0.3);
      ctx.fillRect(Math.round(d.x - cam - shw / 2), groundY - 3, Math.round(shw), 6);
      const hit = (h: number) => t >= h && t < h + 140;
      const white = hit(D_SLASH1 + 60) || hit(D_SLASH2 + 60) || (t >= D_KILL && Math.floor(t / 50) % 2 === 0);
      const pal = white ? DRAGON_HIT : DRAGON_PAL;
      const up = Math.floor(now / (d.fly ? 85 : 220)) % 2 === 0;
      ctx.globalAlpha = alpha;
      drawGrid(ctx, DRAGON, pal, sx, d.top, p);
      if (up) drawGrid(ctx, WING_UP, pal, sx + 11 * p, d.top - 3 * p, p);
      else drawGrid(ctx, WING_DOWN, pal, sx + 11 * p, d.top + 4 * p, p);
      ctx.globalAlpha = 1;
      return { mx: sx + p, my: d.top + 4.5 * p, cx: d.x - cam, cy: d.top + bh * 0.5, left: sx };
    };

    const drawFire = (mx: number, my: number, tx: number, ty: number, t: number, f0: number, f1: number) => {
      if (t < f0 || t > f1 + 420 || reduce) return;
      const px = mobile ? 5 : 8;
      const n = 34;
      const emitEnd = f1 - 80;
      for (let i = 0; i < n; i++) {
        const born = f0 + (i / n) * (emitEnd - f0);
        const life = (t - born) / 400;
        if (life < 0 || life > 1) continue;
        const x = mx + (tx - mx) * life + Math.sin(i * 2.3 + life * 6) * px;
        const y = my + (ty - my) * life + Math.cos(i * 1.7 + life * 5) * px * 1.6 * life;
        const s = Math.round(px * (0.8 + life * 2.2));
        ctx.globalAlpha = life < 0.7 ? 1 : 1 - (life - 0.7) / 0.3;
        ctx.fillStyle = life < 0.2 ? '#fff3b0' : life < 0.45 ? '#f9c74f' : life < 0.75 ? '#f3722c' : '#8a8580';
        ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      }
      ctx.globalAlpha = 1;
    };

    // flames licking up the knight after a fire hit
    const drawBurn = (kx: number, kTop: number, t: number, now: number) => {
      if (t < 0 || t > 900 || reduce) return;
      const sw = spriteW();
      const sh = spriteH();
      const px = mobile ? 3 : 4;
      const k = 1 - clamp01((t - 550) / 350);
      for (let i = 0; i < 14; i++) {
        const u = ((now / 380 + i * 0.137) % 1);
        const x = kx + (((i * 37) % 11) / 11 - 0.5) * sw * 0.9 + Math.sin(now / 90 + i) * px;
        const y = kTop + sh * (0.95 - u * 0.9);
        ctx.globalAlpha = (1 - u) * k;
        ctx.fillStyle = u < 0.3 ? '#fff3b0' : u < 0.6 ? '#f9c74f' : '#f3722c';
        const s = Math.round(px * (1.6 - u));
        ctx.fillRect(Math.round(x), Math.round(y), s, s);
      }
      if (t > 300) {
        for (let i = 0; i < 5; i++) {
          const u = ((t - 300 + i * 160) % 800) / 800;
          ctx.globalAlpha = (1 - u) * 0.5;
          ctx.fillStyle = '#8a8580';
          ctx.fillRect(Math.round(kx + (i - 2) * px * 2), Math.round(kTop - u * sh * 0.6), px * 2, px * 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawBurst = (cx: number, cy: number, t: number) => {
      if (t < 0 || t > 700 || reduce) return;
      const u = t / 700;
      const { p } = dragonDims();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + (i % 3) * 0.2;
        const sp = (mobile ? 120 : 220) * (0.5 + ((i * 37) % 10) / 18);
        const x = cx + Math.cos(a) * sp * u;
        const y = cy + Math.sin(a) * sp * u * 0.85 + 320 * u * u;
        if (y > groundY) continue;
        ctx.globalAlpha = 1 - u * 0.9;
        ctx.fillStyle = i % 5 === 0 ? '#fbfaf7' : i % 3 === 0 ? '#f2b84c' : i % 2 ? '#c43c2c' : '#e0703a';
        const s = Math.round(p * (i % 4 === 0 ? 1.4 : 0.9));
        ctx.fillRect(Math.round(x), Math.round(y), s, s);
      }
      ctx.globalAlpha = 1;
    };

    const drawLootChest = (t: number, cam: number) => {
      if (t < CH_DROP0) return;
      const cw = CHEST_SHUT[0].length * slimePx;
      const ch = chestH();
      const sx = lootX - cam;
      const startTop = groundY - dragonDims().bh * 0.6;
      const restTop = groundY - ch;
      let top = restTop;
      if (t < CH_DROP1) {
        const u = (t - CH_DROP0) / (CH_DROP1 - CH_DROP0);
        top = startTop + (restTop - startTop) * u * u;
      } else if (t < CH_DROP1 + 140) {
        top = restTop - Math.sin(((t - CH_DROP1) / 140) * Math.PI) * (mobile ? 8 : 14);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(Math.round(sx - cw * 0.45), groundY - 2, Math.round(cw * 0.9), 4);
      const opened = t >= CH_OPEN;
      drawGrid(ctx, opened ? CHEST_OPEN : CHEST_SHUT, CHEST_PAL, sx - cw / 2, top, slimePx);
      if (opened && t < CH_OPEN + 420 && !reduce) {
        const v = (t - CH_OPEN) / 420;
        ctx.globalAlpha = 1 - v;
        drawDiamond(ctx, sx, restTop - 14 - v * 50, mobile ? 3 : 5, '#f2c94c');
        ctx.globalAlpha = 1;
      }
    };

    const nPx = () => (mobile ? 1 : 2);

    const drawSun = (dusk: number, now: number) => {
      if (dusk <= 0) return;
      const r = mobile ? 26 : 42;
      const cx = W * (mobile ? 0.22 : 0.24);
      const cy = groundY - LH * 0.4 + (1 - dusk) * LH * 0.1 + (reduce ? 0 : Math.sin(now / 2000) * 2);
      const px = mobile ? 3 : 4;
      ctx.globalAlpha = smooth(dusk * 1.4);
      for (let y = -r; y <= r; y += px) {
        const half = Math.sqrt(Math.max(0, r * r - y * y));
        ctx.fillStyle = y < -r * 0.35 ? '#ffd27a' : y < r * 0.2 ? '#ffae5c' : '#f2784b';
        ctx.fillRect(Math.round((cx - half) / px) * px, Math.round((cy + y) / px) * px, Math.round((half * 2) / px) * px, px);
      }
      ctx.globalAlpha = 1;
      return { cx, cy, r };
    };

    const drawViewfinder = (cx: number, cy: number, r: number, t: number) => {
      if (t < PH_RAISE || t > PH_FLASH + 260 || reduce) return;
      const z = 2.4 - 1.2 * smooth((t - PH_RAISE) / (PH_FLASH - PH_RAISE - 120));
      const w = r * 2 * z;
      const h = r * 1.6 * z;
      const len = Math.round(Math.min(w, h) * 0.22);
      const th = mobile ? 2 : 3;
      ctx.globalAlpha = t < PH_FLASH ? smooth((t - PH_RAISE) / 160) : 1 - (t - PH_FLASH) / 260;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        const x = Math.round(cx + (sx * w) / 2);
        const y = Math.round(cy + (sy * h) / 2);
        ctx.fillStyle = '#fbfaf7';
        ctx.fillRect(x - (sx > 0 ? len : 0), y - (sy > 0 ? th : 0), len, th);
        ctx.fillRect(x - (sx > 0 ? th : 0), y - (sy > 0 ? len : 0), th, len);
      });
      if (t < PH_FLASH && Math.floor(t / 120) % 2 === 0) {
        ctx.fillStyle = '#e23b3b';
        ctx.fillRect(Math.round(cx - w / 2 + th * 3), Math.round(cy - h / 2 + th * 3), th * 2, th * 2);
      }
      ctx.globalAlpha = 1;
    };

    const drawSoot = (x0: number, top: number) => {
      SOOT.forEach(([c, r, k]) => {
        ctx.fillStyle = k ? '#5a2e1c' : '#3a3632';
        ctx.fillRect(Math.round(x0 + c * scale), Math.round(top + r * scale), scale, scale);
      });
    };

    const drawWisps = (kx: number, kTop: number, now: number) => {
      if (reduce) return;
      const px = mobile ? 2 : 3;
      for (let i = 0; i < 3; i++) {
        const u = ((now / 900 + i / 3) % 1);
        ctx.globalAlpha = (1 - u) * 0.55;
        ctx.fillStyle = '#8a8580';
        ctx.fillRect(Math.round(kx - spriteW() * 0.2 + i * px * 3 + Math.sin(u * 6 + i) * px), Math.round(kTop - u * spriteH() * 0.5), px * 2, px * 2);
      }
      ctx.globalAlpha = 1;
    };

    // viola tucked under the chin, bow sawing across the strings
    const drawViola = (sw: number, kTop: number) => {
      const vp = Math.max(2, Math.round(scale * 0.55));
      drawGrid(ctx, VIOLA, VIOLA_PAL, -sw / 2 - vp, kTop + 7.2 * scale, vp);
    };

    // the finisher: energy gathers along a glowing blade
    const drawChargedSword = (sw: number, kTop: number, c: number, now: number) => {
      const hx = sw * 0.25;
      const hy = kTop + spriteH() * 0.55;
      const len = sw * (0.8 + c * 0.5);
      const pulse = reduce ? 1 : 0.6 + 0.4 * Math.sin(now / 50);
      ctx.fillStyle = `rgba(255,236,150,${(0.35 * c * pulse).toFixed(3)})`;
      ctx.fillRect(Math.round(hx - scale), Math.round(hy - scale * 2), Math.round(len + scale * 3), scale * 5);
      ctx.fillStyle = '#141414';
      ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, Math.round(len) + 2, scale + 2);
      ctx.fillStyle = c > 0.6 && Math.floor(now / 60) % 2 ? '#fff6c9' : '#fbfaf7';
      ctx.fillRect(Math.round(hx), Math.round(hy), Math.round(len), scale);
      ctx.fillStyle = '#8b867d';
      ctx.fillRect(Math.round(hx - scale), Math.round(hy - scale), scale, scale * 3);
      if (reduce) return;
      const tipX = hx + len;
      const tipY = hy + scale / 2;
      for (let i = 0; i < 16; i++) {
        const u = (now / 520 + i / 16) % 1;
        const a = i * 2.39;
        const r = (1 - u) * sw * 2.4;
        ctx.globalAlpha = c * u;
        ctx.fillStyle = i % 3 ? '#f2c94c' : '#fbfaf7';
        ctx.fillRect(Math.round(tipX + Math.cos(a) * r), Math.round(tipY + Math.sin(a) * r * 0.8), scale, scale);
      }
      ctx.globalAlpha = c * pulse;
      const g = Math.round(scale * (1 + c * 3));
      ctx.fillStyle = '#fff6c9';
      ctx.fillRect(Math.round(tipX - g / 2), Math.round(tipY - g / 2), g, g);
      ctx.globalAlpha = 1;
    };

    // a big crescent sword arc (jump slash and the final blow)
    const drawCrescent = (cx: number, cy: number, rx: number, ry: number, t: number, a0: number, a1: number, thickMax: number, gold: boolean) => {
      drawArcSlash(cx, cy, rx, ry, t, a0, a1, spriteW() * 0.05 * thickMax, gold);
    };

    // a hit burst: flash, expanding ring, rays (drawn chunky like the swings)
    const drawImpactStar = (x: number, y: number, t: number, size: number) => {
      if (t < 0 || t > 380 || reduce) return;
      const u = t / 380;
      const e = 1 - (1 - u) * (1 - u);
      pixelLayer((g, px) => {
        g.shadowColor = '#fff3b0';
        g.shadowBlur = touch ? 0 : (size * 0.4) / px;
        if (u < 0.3) {
          g.globalAlpha = 1 - u / 0.3;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(x, y, size * (0.26 + u * 0.7), 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1 - u;
        g.strokeStyle = '#ffffff';
        g.lineWidth = Math.max(px, size * 0.08 * (1 - u));
        g.beginPath();
        g.ellipse(x, y, size * (0.3 + e * 1.0), size * (0.24 + e * 0.8), 0, 0, Math.PI * 2);
        g.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + 0.15;
          const r0 = size * (0.25 + e * 0.6);
          const r1 = size * (0.6 + e * 1.3) * (i % 2 ? 0.65 : 1);
          g.strokeStyle = i % 2 ? '#f2c94c' : '#ffffff';
          g.lineWidth = Math.max(px, size * (i % 2 ? 0.05 : 0.08) * (1 - u));
          g.beginPath();
          g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.8);
          g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.8);
          g.stroke();
        }
        g.globalAlpha = 1;
      });
    };

    const drawSay = (text: string, kx: number, kTop: number, t: number, dur: number, face: number) => {
      const fs = mobile ? 8 : 10;
      const pad = mobile ? 6 : 8;
      ctx.save();
      ctx.font = `${fs}px "Press Start 2P", ui-monospace, monospace`;
      ctx.textBaseline = 'top';
      const tw = Math.ceil(ctx.measureText(text).width);
      const bw = tw + pad * 2;
      const bh = fs + pad * 2;
      const a = reduce ? 1 : Math.min(clamp01(t / 140), clamp01((dur - t) / 200));
      const pop = reduce ? 0 : (1 - clamp01(t / 140)) * 6;
      // sits beside the head, on the side he's facing, and stays on screen
      const sw = spriteW();
      let x = face < 0 ? kx - sw * 0.35 - bw : kx + sw * 0.35;
      x = Math.round(Math.max(8, Math.min(W - bw - 8, x)));
      const y = Math.round(kTop - bh - (mobile ? 6 : 10) + pop);
      const tipX = Math.max(x + 8, Math.min(x + bw - 8, kx + face * sw * 0.2));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#141414';
      ctx.fillRect(x - 3, y - 3, bw + 6, bh + 6);
      ctx.fillRect(tipX - 4, y + bh, 8, 6);
      ctx.fillStyle = '#fbfaf7';
      ctx.fillRect(x, y, bw, bh);
      ctx.fillRect(tipX - 2, y + bh, 4, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, y + bh - 2, bw, 2);
      ctx.fillStyle = '#141414';
      ctx.fillText(text, x + pad, y + pad + 1);
      ctx.restore();
    };

    const tOf = (t0: number, now: number, done: number) => (Number.isNaN(t0) ? -1 : reduce ? done : now - t0);
    const legoDone = () => BUILD0 + L_DONE + columns.length * COL_STEP + COL_FALL;
    const top3 = () => STEPS * step;
    const atkWorld = () => lootX - dragonDims().bw / 2 - spriteW() * 0.55;

    const floorH = (x: number, built: boolean) => {
      if (built) for (const c of columns) if (x >= c.x && x < c.x + step) return c.h;
      if (x > pitA && x < pitB) return -Infinity;
      return 0;
    };

    const draw = (now: number) => {
      const g = Number.isNaN(gateT0) ? 0 : reduce ? 1 : clamp01((now - gateT0) / 1500);
      const dragNow = Number.isNaN(beat.dragon) ? -1 : now - beat.dragon;
      const duel = dragNow >= 0 && !dragDone && !reduce;
      const camGoal = Math.max(0, Math.min(camEnd, duel ? (dragX + lootX) / 2 - W * 0.5 : heroX - charX));
      camS = Number.isNaN(camS) || reduce ? camGoal : camS + (camGoal - camS) * 0.16;
      if (Math.abs(camGoal - camS) < 0.3) camS = camGoal;
      const cam = camS;
      const sw = spriteW();
      const sh = spriteH();
      gateRef.current?.update(g, heroX - cam, groundY - sh * 0.9);

      const ending = !Number.isNaN(endT0);
      const el = ending ? now - endT0 : -1;
      let oldEl = -1;
      let photoT = -1;
      if (ending) {
        if (el < T_ZOOM && !reduce) oldEl = el;
        else if (Number.isNaN(contT0)) { oldEl = T_ZOOM; photoT = reduce ? PH_CARD + 300 : el - T_ZOOM; }
        else { oldEl = reduce ? T_LOOP + HOP + REST / 2 : T_ZOOM + (now - contT0); photoT = 1e6; }
      }
      const photoPhase = ending && Number.isNaN(contT0) && oldEl >= T_ZOOM;
      if (photoPhase && photoT > PH_AUTO) contT0 = now;
      // "Let's talk": bring in the footer and settle on the same framing as the live site
      if (ending && !Number.isNaN(contT0) && !endShown) {
        showFooter(true);
        glideTo(top + footH);
      }

      const legoT = tOf(beat.lego, now, legoDone() + 1);
      const buildT = legoT - BUILD0;
      const pcT = tOf(beat.pc, now, PC_END + 400);
      const lostT = tOf(beat.music, now, LOST_MS + S_CARD + 300);
      const stageT = lostT < 0 ? -1 : lostT - LOST_MS;
      const dragT = tOf(beat.dragon, now, D_END + 1);
      const noodT = tOf(beat.noodles, now, NOOD_END + 1);
      const fallT = Number.isNaN(fallT0) ? -1 : now - fallT0;

      let shakeX = 0;
      let shakeY = 0;
      const jolt = (since: number, len: number, amp: number) => {
        if (since < 0 || since >= len || reduce) return;
        const a = (1 - since / len) * amp;
        shakeX += Math.round((Math.random() * 2 - 1) * a);
        shakeY += Math.round((Math.random() * 2 - 1) * a * 0.6);
      };
      if (dragT >= 0 && dragT < D_END) {
        const m = mobile ? 0.6 : 1;
        jolt(dragT - D_LAND, 220, 7 * m);
        jolt(dragT - D_BURN1, 260, 6 * m);
        jolt(dragT - D_SLASH1 - 60, 140, 4 * m);
        jolt(dragT - D_SLASH2 - 60, 140, 4 * m);
        jolt(dragT - D_BURN2, 260, 7 * m);
        jolt(dragT - D_KILL, 380, 11 * m);
      }

      ctx.setTransform(dpr, 0, 0, dpr, dpr * shakeX, dpr * shakeY);
      const dusk = ending ? smooth((oldEl - T_LEAP) / 1400) : 0;
      const grad = ctx.createLinearGradient(0, 0, 0, groundY);
      if (dusk > 0) {
        grad.addColorStop(0, mixHex(SKY, '#262a5e', dusk));
        grad.addColorStop(0.55, mixHex(SKY, '#7d5a9a', dusk));
        grad.addColorStop(1, mixHex(SKY, '#f29a62', dusk));
      } else {
        grad.addColorStop(0, SKY);
        grad.addColorStop(0.55, '#9fcbf2');
        grad.addColorStop(1, '#d9eefa');
      }
      ctx.fillStyle = grad;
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
      const sun = drawSun(dusk, now);

      const poleX = endX - cam;
      const zc = smooth((oldEl - T_ZOOM) / (T_LOOP - T_ZOOM));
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

      drawJourney(ctx, W, groundY, LH, cam, mobile, dusk, dpr, { castleX, desertX, returnX, homeX, camEnd });
      drawTerrain(cam);
      drawLegoColumns(cam, buildT);
      if (dusk > 0) {
        ctx.fillStyle = `rgba(34,20,62,${(0.34 * dusk).toFixed(3)})`;
        ctx.fillRect(-20, groundY, W + 40, H - groundY + 20);
      }

      const legoSX = legoX - cam;
      if (legoSX > -160 && legoSX < W + 160) drawLego(legoSX, buildT);

      const coinPx = mobile ? 3 : 4;
      coins.forEach(c => {
        const sx = c.x - cam;
        if (sx < -30 || sx > W + 30 || buildT < L_DONE) return;
        const cy = groundY - c.h;
        if (Number.isNaN(c.got)) {
          const bob = reduce ? 0 : Math.round(Math.sin(now / 260 + c.x) * 2);
          drawDiamond(ctx, sx, cy + bob, coinPx, '#f2c94c');
        } else if (now - c.got < 400) {
          const v = (now - c.got) / 400;
          ctx.globalAlpha = 1 - v;
          drawDiamond(ctx, sx, cy - v * 30, coinPx, '#fbfaf7');
          ctx.globalAlpha = 1;
        }
      });

      const pcSX = pcX - cam;
      if (pcSX > -160 && pcSX < W + 160) drawPC(pcSX, pcT);
      const stageSX = musicX - cam;
      const stageOn = stageSX > -stW && stageSX < W + stW;
      if (stageOn) drawStage(stageSX, stageT);
      if (dragT >= 0) drawLootChest(dragT, cam);
      // the noodle bowl waits on the ground as a small pickup
      const noodSX = noodX - cam;
      if (noodT < 0 && noodSX > -80 && noodSX < W + 80) {
        const bob = reduce ? 0 : Math.round(Math.abs(Math.sin(now / 300)) * 3);
        drawNoodles(noodSX, -1, now, nPx(), groundY - bob);
        if (!reduce) {
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now / 200);
          drawDiamond(ctx, noodSX + BOWL[0].length * nPx() * 0.4, groundY - BOWL.length * nPx() - 10 - bob, mobile ? 2 : 3, '#f2c94c');
          ctx.globalAlpha = 1;
        }
      }
      if (poleX < W + towerW * 2) drawEndTower(poleX, dusk);

      // ---- the knight ----
      const flagH = flagPx * 6;
      const poleTop = platY - poleH;
      const hopH = 11 * scale;
      let kx = heroX - cam;
      let kTop = groundY - sh - ky;
      let flagTop = poleTop;
      let shadowY = groundY - Math.max(0, floorH(heroX, buildT >= L_DONE + columns.length * COL_STEP));
      let shadowK = ky > 0 || !Number.isFinite(shadowY) ? Math.max(0, 1 - (groundY - shadowY > ky ? 0 : (ky - (groundY - shadowY)) / (jumpH * 1.6))) * 0.9 : 1;
      if (!Number.isFinite(shadowY) || ky < -2) { shadowY = -1; shadowK = 0; }
      let face = dir;
      let inFront = false;
      let sparkle = -1;
      let slash = -1;
      let glint = -1;
      let alert = -1;
      let lunge = -1;
      let lying = false;
      let flicker = false;
      let burn = -1;
      let viola = false;
      let keepGo = -1;
      let charge = -1;
      let jumpSlash = -1;
      let bigSlash = -1;
      let lean = 0;
      let rideBob = 0;
      let frame: FrameName = 'idle';
      const riding = Number.isNaN(beat.lego);
      const hpx = mobile ? 3 : 5;
      let horseX = Number.isNaN(beat.lego) ? heroX : horseAt;
      let horseFace = 1;
      let horseRun = riding && Math.abs(vx) > 12;
      if (!riding && legoT >= HORSE_GO) {
        horseX = horseAt - (legoT - HORSE_GO) * (mobile ? 0.35 : 0.5);
        horseFace = -1;
        horseRun = true;
      }

      if (ending) {
        shadowY = groundY;
        shadowK = 1;
        const gx = poleX - sw * 0.12;
        const reachX = towerW / 2 + capOver - merlon - sw / 2 - 4;
        const grabTop = poleTop + flagH + 2;
        const restTop = platY - sh;
        const lowFlag = restTop - flagH - 2;
        if (oldEl < T_LEAP) {
          const a = oldEl / T_LEAP;
          const y0 = groundY - sh;
          kx = endKX + (gx - endKX) * a;
          kTop = y0 + (grabTop - y0) * a - H * 0.08 * 4 * a * (1 - a);
          shadowK = (1 - a) * 0.5;
          frame = 'jump';
        } else if (oldEl < T_LAND) {
          const b = (oldEl - T_LEAP) / (T_LAND - T_LEAP);
          kx = gx;
          kTop = grabTop + (restTop - grabTop) * b;
          flagTop = kTop - flagH - 2;
          shadowK = 0;
          frame = 'jump';
        } else {
          shadowY = platY;
          let lift = 0;
          if (oldEl < T_ZOOM || photoPhase) {
            kx = gx;
            flagTop = lowFlag;
            face = photoPhase ? -1 : 1;
          } else if (oldEl < T_LOOP) {
            const u = Math.min(1, (oldEl - T_ZOOM) / (T_STEP - T_ZOOM));
            kx = gx + (poleX - reachX - gx) * u;
            lift = u < 1 ? hopH * 0.6 * 4 * u * (1 - u) : 0;
            face = u < 1 ? -1 : 1;
            inFront = true;
            flagTop = lowFlag + (poleTop - lowFlag) * smooth((oldEl - T_ZOOM) / (T_LOOP - T_ZOOM));
          } else {
            const t = (oldEl - T_LOOP) % CYCLE;
            let u = 1;
            face = 1;
            if (t < HOP) u = t / HOP;
            else if (t < HOP + REST) sparkle = (t - HOP) / REST;
            else if (t < HOP * 2 + REST) { face = -1; u = (t - HOP - REST) / HOP; }
            else { face = -1; sparkle = (t - HOP * 2 - REST) / REST; }
            kx = poleX + face * reachX * (u * 2 - 1);
            lift = sparkle < 0 ? hopH * 4 * u * (1 - u) : 0;
            inFront = face === -1;
          }
          kTop = restTop - lift;
          shadowK = 1 - (lift / hopH) * 0.5;
          if (lift > 0) frame = 'jump';
        }
      } else {
        const moving = Math.abs(vx) > 12;
        if (ky > 0.5 || vy !== 0) frame = 'jump';
        else if (moving) frame = Math.floor(heroX / (hurt ? 34 : 22)) % 2 === 0 ? 'run1' : 'run2';
        // limping after the dragon: a dip on every other step, leaning forward
        if (hurt && moving && ky <= 0.5 && !reduce) {
          if (frame === 'run1') kTop += scale * 1.5;
          lean = 0.08;
        }
        if (riding) {
          rideBob = horseRun && Math.floor(horseX / 26) % 2 === 0 ? hpx : 0;
          kTop = groundY - ky - rideBob - 7 * hpx - 14 * scale;
          kx = heroX - cam - 5.5 * hpx;
          frame = 'idle';
        } else if (legoT >= 0 && legoT < DISMOUNT) {
          const u = legoT / DISMOUNT;
          const from = groundY - 7 * hpx - 14 * scale;
          const to = groundY - sh;
          const x0 = horseAt - cam - 5.5 * hpx;
          kx = x0 + (heroX - cam - x0) * u;
          kTop = from + (to - from) * u - sh * 0.5 * 4 * u * (1 - u);
          frame = 'jump';
        }
        // falling into the gap: dark, then wake up on the far side
        if (fallT >= FALL_DARK && fallT < FALL_WAKE + 200) lying = true;
        else if (fallT >= FALL_WAKE + 200 && fallT < FALL_END) frame = 'jump';
        if (lostT >= 0 && lostT < LOST_MS && lostT > ANGRY0 && !reduce && !moving) kTop -= (Math.floor(lostT / 110) % 2) * scale * 1.5;
        const atStand = Math.abs(heroX - musicX) < sw * 2.4 && fallT < 0 && !moving;
        if (stageT >= 0 && atStand) {
          // the playing clock starts whenever he settles at the stand
          if (Number.isNaN(standStart)) standStart = now;
          const playT = now - standStart;
          face = 1;
          if (playT < S_KEEP) {
            viola = true;
            if (!reduce) kTop -= (Math.floor(stageT / 300) % 2) * scale;
          } else {
            // done playing: hop and point the way on
            face = 1;
            keepGo = playT - S_KEEP;
            if (!reduce) kTop -= Math.abs(Math.sin(keepGo / 170)) * scale * 3;
          }
        } else standStart = NaN;
        // the duel
        if (dragT >= 0 && dragT < D_END && !dragDone) {
          const base = dragX - cam;
          const atk = atkWorld() - cam;
          const back = sw * 0.6;
          face = 1;
          frame = 'idle';
          lean = 0;
          if (dragT >= 600 && dragT < 1150) alert = dragT - 600;
          if (dragT < D_BURN1) kx = base;
          else if (dragT < D_CHARGE) {
            const u = clamp01((dragT - D_BURN1) / 320);
            kx = base - back * (1 - (1 - u) * (1 - u));
            kTop -= sh * 0.35 * 4 * u * (1 - u);
            frame = u < 1 ? 'jump' : 'idle';
            burn = dragT - D_BURN1;
            flicker = Math.floor(dragT / 70) % 2 === 0 && dragT < D_FIRE1E;
          } else if (dragT < D_SLASH1) {
            const u = smooth((dragT - D_CHARGE) / (D_SLASH1 - D_CHARGE));
            kx = base - back + (atk - base + back) * u;
            frame = Math.floor(dragT / 70) % 2 ? 'run1' : 'run2';
            lean = 0.14;
            if (u > 0.35) lunge = (u - 0.35) / 0.65;
          } else if (dragT < D_JUMP0) {
            kx = atk;
            slash = dragT - D_SLASH1;
            frame = dragT < D_SLASH1 + 140 ? 'jump' : 'idle';
          } else if (dragT < D_BURN2) {
            // leaping overhead strike
            kx = atk;
            const u = clamp01((dragT - D_JUMP0) / (D_BURN2 - D_JUMP0 - 60));
            kTop -= sh * 1.3 * 4 * u * (1 - u);
            frame = u < 1 ? 'jump' : 'idle';
            if (dragT >= D_SLASH2) jumpSlash = dragT - D_SLASH2;
          } else if (dragT < D_ANTIC) {
            const u = clamp01((dragT - D_BURN2) / 420);
            kx = atk + (base - atk) * (1 - (1 - u) * (1 - u));
            kTop -= sh * 0.6 * 4 * u * (1 - u);
            frame = u < 1 ? 'jump' : 'idle';
            burn = dragT - D_BURN2;
            flicker = Math.floor(dragT / 70) % 2 === 0 && dragT < D_FIRE2E;
          } else if (dragT < D_LUNGE) {
            kx = base;
            charge = (dragT - D_ANTIC) / (D_LUNGE - D_ANTIC);
            kTop += scale * 2 * Math.min(1, charge * 4);
            if (!reduce) kx += (Math.random() * 2 - 1) * charge * scale * 0.8;
            if (dragT > D_LUNGE - 170) glint = (dragT - (D_LUNGE - 170)) / 170;
          } else if (dragT < D_KILL) {
            const u = (dragT - D_LUNGE) / (D_KILL - D_LUNGE);
            kx = base + (atk - base) * u * u;
            lunge = u;
            frame = 'jump';
          } else {
            kx = atk;
            bigSlash = dragT - D_KILL;
            frame = dragT < D_KILL + 220 ? 'jump' : 'idle';
          }
        }
      }

      const towerOn = poleX < W + towerW * 2;
      const horseVisible = !ending && (riding || (legoT >= 0 && horseX - cam > -200));
      const photoCamPx = Math.max(2, Math.round(scale * 0.45));
      const sootOn = hurt || (dragT >= D_BURN1 && !dragDone);
      const knight = () => {
        if (horseVisible) drawHorse(horseX - cam, groundY - (riding ? ky + rideBob : 0), horseRun && Math.floor(horseX / 26) % 2 === 0, horseFace);
        if (shadowK > 0 && shadowY > 0 && !lying && !riding) {
          const shadowW = (SPRITE_W - 4) * scale * shadowK;
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.fillRect(Math.round(kx - shadowW / 2), shadowY - 2, Math.round(shadowW), 4);
        }
        if (lunge >= 0) {
          drawSpeedLines(kx, kTop, lunge);
          for (let gh = 3; gh >= 1; gh--) {
            ctx.globalAlpha = 0.12 * (4 - gh);
            drawSprite(ctx, 'idle', kx - sw / 2 - gh * sw * 0.32, kTop, scale);
          }
          ctx.globalAlpha = 1;
        }
        if (flicker) ctx.globalAlpha = 0.35;
        ctx.save();
        if (lying) {
          const lyY = fallT >= 0 ? groundY - top3() : groundY;
          ctx.translate(Math.round(kx), Math.round(lyY - sw / 2));
          ctx.rotate(-Math.PI / 2);
          drawSprite(ctx, 'idle', -sw / 2, -sh / 2, scale);
        } else if (riding) {
          // torso in the saddle, one armoured leg down the horse's flank
          ctx.beginPath();
          ctx.rect(kx - sw, kTop - sh, sw * 2, sh + 14 * scale);
          ctx.clip();
          drawSprite(ctx, 'idle', kx - sw / 2, kTop, scale);
          ctx.restore();
          ctx.save();
          const sy = kTop + 14 * scale;
          const s = scale;
          const lx = Math.round(kx);
          ctx.fillStyle = '#141414';
          ctx.fillRect(lx - s * 2 - 1, Math.round(sy - s) - 1, s * 4 + 2, s * 2 + 2);
          ctx.fillRect(lx + s - 1, Math.round(sy - s) - 1, s * 2 + 2, s * 5 + 2);
          ctx.fillStyle = '#8b867d';
          ctx.fillRect(lx - s * 2, Math.round(sy - s), s * 4, s * 2);
          ctx.fillRect(lx + s, Math.round(sy - s), s * 2, s * 5);
          ctx.fillStyle = '#d8d3c9';
          ctx.fillRect(lx - s * 2, Math.round(sy - s), s * 4, Math.max(1, Math.round(s / 2)));
          ctx.fillStyle = '#141414';
          ctx.fillRect(lx + s, Math.round(sy + s * 3), s * 3, s);
        } else {
          ctx.translate(Math.round(kx), 0);
          ctx.scale(face, 1);
          if (lean) {
            ctx.translate(0, kTop + sh);
            ctx.rotate(lean);
            ctx.translate(0, -(kTop + sh));
          }
          drawSprite(ctx, frame, -sw / 2, kTop, scale);
          if (sootOn) drawSoot(-sw / 2, kTop);
          if (photoPhase && photoT < PH_CARD + 300) {
            const raise = 1 - smooth(photoT / PH_RAISE);
            drawGrid(ctx, CAMERA, CAMERA_PAL, sw * 0.1, kTop + sh * 0.12 + raise * sh * 0.35, photoCamPx);
          }
          if (viola) drawViola(sw, kTop);
          if (charge >= 0) drawChargedSword(sw, kTop, charge, now);
        }
        ctx.restore();
        ctx.globalAlpha = 1;
        if (sootOn && !lying) drawWisps(kx, kTop, now);
        if (burn >= 0) drawBurn(kx, kTop, burn, now);
        if (glint >= 0) drawGlint(kx + 4.5 * scale, kTop + scale, glint);
        if (alert >= 0) drawAlert(kx, kTop, alert);
        const bp = mobile ? 3 : 4;
        if (lostT >= 0 && lostT < ANGRY0 + 100) bubble(kx, kTop - bp * 3, QUESTION, '#141414', bp);
        else if (lostT >= ANGRY0 && lostT < LOST_MS + 200 && !reduce) {
          const pulse = 1 + (Math.floor(lostT / 140) % 2);
          drawGrid(ctx, ANGER, { X: '#e23b3b' }, kx + sw * 0.25, kTop - bp * 2 - pulse * bp, bp + (pulse - 1));
        }
        if (legoT >= BULB0) drawBulb(kx, kTop, legoT - BULB0, now);
        if (sparkle >= 0 && !reduce) {
          ctx.globalAlpha = 1 - sparkle;
          drawDiamond(ctx, kx, kTop - 14 - sparkle * 34, mobile ? 3 : 4, '#141414');
          ctx.globalAlpha = 1;
        }
        if (fallT >= FALL_DARK && fallT < FALL_WAKE + 200 && !reduce) {
          const zz = (fallT - FALL_DARK) / 600;
          ctx.globalAlpha = 0.8;
          drawGrid(ctx, ['XXX', '..X', '.X.', 'XXX'], { X: '#141414' }, kx + sw * 0.3, groundY - top3() - sw - (zz % 1) * 24, mobile ? 2 : 3);
          ctx.globalAlpha = 1;
        }
        // noodles: bowl up to the hands, three bites, hearts come back
        if (noodT >= 0 && noodT < NOOD_EMPTY + 250) {
          const handX = kx + sw * 0.42;
          const handY = kTop + sh * 0.74;
          if (noodT < NOOD_EMPTY) {
            const u = smooth(noodT / NOOD_LIFT);
            const baseY = groundY + (handY - groundY) * u;
            const bite = noodT < NOOD_LIFT ? -1 : ((noodT - NOOD_LIFT) % NOOD_BITE) / NOOD_BITE * N_LIFT * 1.15;
            drawNoodles(noodX - cam + (handX - (noodX - cam)) * u, bite, now, nPx(), baseY);
            if (noodT > NOOD_LIFT && !reduce && ((noodT - NOOD_LIFT) % NOOD_BITE) > NOOD_BITE * 0.7) {
              ctx.fillStyle = '#f3dba0';
              ctx.fillRect(Math.round(kx + sw * 0.2), Math.round(kTop + sh * 0.42), 3, 3);
            }
          } else if (!reduce) {
            const v = (noodT - NOOD_EMPTY) / 250;
            ctx.globalAlpha = 1 - v;
            drawDiamond(ctx, handX, handY - 10 - v * 24, mobile ? 3 : 4, '#fbfaf7');
            drawDiamond(ctx, kx - sw * 0.3, kTop - 8 - v * 30, mobile ? 3 : 4, '#e88a9a');
            ctx.globalAlpha = 1;
          }
        }
      };
      if (inFront) {
        if (towerOn) drawFlag(poleX, flagTop, now);
        knight();
      } else {
        knight();
        if (towerOn) drawFlag(poleX, flagTop, now);
      }
      if (stageOn && !reduce && stageT >= 0) {
        // the beam covers both the stand and the knight playing beside it
        const spotX = Math.abs(heroX - musicX) < sw * 2.4 ? (stageSX + heroX - cam) / 2 : stageSX;
        drawSpotlight(spotX, stageT, Math.abs(heroX - musicX) - sw * 2.4);
      }
      if (dragT >= 0) {
        const d = drawDragon(dragT, cam, now);
        const tx = kx;
        const ty = kTop + sh * 0.5;
        const dp = dragonDims().p;
        if (d) {
          drawFire(d.mx, d.my, tx, ty, dragT, D_FIRE1, D_FIRE1E);
          drawFire(d.mx, d.my, tx, ty, dragT, D_FIRE2, D_FIRE2E);
          drawImpactStar(d.left + dp * 3, ty - sh * 0.1, dragT - D_SLASH1 - 60, sw * 1.8);
          drawImpactStar(d.left + dp * 4, d.my, dragT - D_SLASH2 - 60, sw * 2.3);
        }
        if (slash >= 0 && !reduce) drawSlash(kx, kTop, slash);
        drawCrescent(kx + sw * 0.7, kTop + sh * 0.5, sw * 2.7, sh * 1.65, jumpSlash, -Math.PI * 0.7, Math.PI * 0.55, 15, false);
        if (charge >= 0) {
          // the world dims while the finisher charges
          ctx.fillStyle = `rgba(12,10,30,${(0.5 * smooth(charge * 1.4)).toFixed(3)})`;
          ctx.fillRect(-20, -20, W + 40, H + 40);
          if (!reduce) {
            const rr = (now / 400) % 1;
            ctx.globalAlpha = (1 - rr) * charge;
            ctx.fillStyle = '#f2c94c';
            const R = sw * (0.6 + rr * 1.6);
            for (let a = 0; a < Math.PI * 2; a += 0.22) ctx.fillRect(Math.round(kx + Math.cos(a) * R), Math.round(kTop + sh * 0.5 + Math.sin(a) * R * 0.8), scale, scale);
            ctx.globalAlpha = 1;
          }
          knight();
        }
        drawCrescent(kx + sw * 1.8, kTop + sh * 0.5, sw * 6.2, sh * 1.75, bigSlash, -Math.PI * 0.95, Math.PI * 0.45, 24, true);
        drawImpactStar(lootX - cam, groundY - dragonDims().bh * 0.5, dragT - D_KILL - 40, sw * 4);
        drawBurst(lootX - cam, groundY - dragonDims().bh * 0.5, dragT - D_DIE);
        const flash = (h: number, len: number, a: number) => {
          if (dragT < h || dragT >= h + len || reduce) return;
          ctx.fillStyle = '#fbfaf7';
          ctx.globalAlpha = a * (1 - (dragT - h) / len);
          ctx.fillRect(-20, -20, W + 40, H + 40);
          ctx.globalAlpha = 1;
        };
        flash(D_SLASH1 + 60, 70, 0.35);
        flash(D_SLASH2 + 60, 80, 0.45);
        flash(D_KILL, 180, 0.9);
      }
      // speech bubble: a short line beside the knight's head at each beat
      if (!lying) {
        const since: Record<Beat, number> = { lego: legoT, pc: pcT, music: lostT, dragon: dragT, noodles: noodT, photo: photoPhase ? photoT : -1 };
        const line = LINES.find(([b, , a, z]) => since[b] >= a && since[b] < z);
        const said = line ? line[1] : '';
        if (sayRef.current && sayRef.current.textContent !== said) sayRef.current.textContent = said;
        if (line) drawSay(line[1], kx, kTop, since[line[0]] - line[2], line[3] - line[2], face);
      }
      if (fallT >= 0 && fallT < FALL_WAKE) {
        const a = fallT < FALL_DARK ? smooth(fallT / FALL_DARK) : 1 - smooth((fallT - FALL_DARK) / (FALL_WAKE - FALL_DARK));
        ctx.fillStyle = '#0d0d0d';
        ctx.globalAlpha = a;
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.globalAlpha = 1;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the photo card sits beside the tower top, the same size as every other card
      const photoW = cardW[PHOTO] ?? 120;
      const photoX = Math.max(photoW / 2 + 12, Math.min(W - photoW / 2 - 12, poleX - towerW / 2 - capOver - 20 - photoW / 2));
      if (photoPhase && sun) {
        drawViewfinder(sun.cx, sun.cy, sun.r, photoT);
        if (photoT >= PH_FLASH && photoT < PH_FLASH + 260 && !reduce) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.75 * (1 - (photoT - PH_FLASH) / 260);
          ctx.fillRect(-20, -20, W + 40, H + 40);
          ctx.globalAlpha = 1;
        }
      }
      if (ending && oldEl >= FW0 && !reduce) drawFireworks((oldEl - FW0) % FW_CYCLE);

      // ---- HUD and cards ----
      const cardFade = ending ? 1 - smooth((oldEl - T_ZOOM) / 300) : 1;
      css(hudRef.current, 'opacity', String(ending ? 1 - smooth((oldEl - T_ZOOM) / 400) : 1));
      const thanksK = ending ? smooth((oldEl - T_STEP) / 450) : 0;
      css(thanksRef.current, 'opacity', String(thanksK));
      css(thanksRef.current, 'visibility', thanksK > 0.01 ? 'visible' : 'hidden');
      css(hintRef.current, 'opacity', started && !moved && g >= 1 && !ending ? '1' : '0');
      heartRefs.current.forEach((el, i) => {
        if (!el) return;
        const fill = Math.max(0, Math.min(2, hp - i * 2));
        css(el, 'clip-path', fill === 2 ? 'none' : fill === 1 ? 'inset(0 50% 0 0)' : 'inset(0 100% 0 0)');
      });

      // cards linger a little, since walking is never paused for them
      const near = (ax: number) => 1 - smooth((Math.abs(heroX - ax) - spacing * 0.8) / 120);
      const ks = [
        smooth((legoT - (legoDone() - 150)) / 260) * near(legoX),
        smooth((pcT - PC_CARD) / 260) * near(pcX),
        smooth((stageT - S_CARD) / 260) * near(musicX),
        smooth((dragT - CH_CARD) / 250) * near(lootX),
        smooth((noodT - NOOD_CARD) / 260) * near(noodX),
        photoT >= 0 ? smooth((photoT - PH_CARD) / 260) : 0,
      ];
      const axs = [legoX, pcX, musicX, lootX, noodX, 0];
      cardRefs.current.forEach((card, i) => {
        if (!card) return;
        const k = ks[i] * (i === PHOTO ? 1 : ending ? 0 : 1) * cardFade;
        if (k <= 0.01) {
          css(card, 'opacity', '0');
          css(card, 'pointer-events', 'none');
          css(card, 'visibility', 'hidden');
          return;
        }
        const imgW = cardW[i] ?? 0;
        const half = imgW / 2 + 6;
        const raw = i === PHOTO ? photoX : axs[i] - cam;
        const cx = Math.max(half + 12, Math.min(W - half - 12, raw));
        const aTop = anchorTop[i];
        css(card, 'visibility', 'visible');
        css(card, 'opacity', String(k));
        const pop = k;
        css(card, 'transform', `translate3d(${cx.toFixed(1)}px, ${(aTop - 26 + (1 - pop) * 24).toFixed(1)}px, 0) translate(-50%, -100%) scale(${(0.7 + 0.3 * pop).toFixed(3)})`);
        css(card, 'pointer-events', k > 0.6 ? 'auto' : 'none');
      });

      return ending || g < 1 || cam !== camGoal || vx !== 0 || ky !== 0 || vy !== 0 || riding && Math.abs(vx) > 0
        || (legoT >= 0 && legoT < legoDone() + 2500)
        || (pcT >= 0 && pcT < PC_END + 2500)
        || (lostT >= 0 && Math.abs(heroX - musicX) < spacing)
        || (dragT >= 0 && dragT < D_END + 600)
        || (noodT >= 0 && noodT < NOOD_END + 600)
        || fallT >= 0
        || (noodT < 0 && Math.abs(noodX - heroX) < W)
        || coins.some(c => !Number.isNaN(c.got) && now - c.got < 450)
        || (buildT >= L_DONE && Math.abs(heroX - pitA) < W);
    };

    // ---- game logic ----
    let inView = false;
    const canPlay = () => started && Number.isNaN(endT0) && inView && !openRef.current;

    const beginEnd = (now: number) => {
      endT0 = now;
      endKX = heroX - (Number.isNaN(camS) ? Math.max(0, Math.min(camEnd, heroX - charX)) : camS);
      vx = 0;
      setPhase('end');
    };

    const step1 = (now: number, dt: number) => {
      if (!started || !Number.isNaN(endT0)) return;
      const g = Number.isNaN(gateT0) ? 0 : reduce ? 1 : clamp01((now - gateT0) / 1500);
      if (g < 0.85) return;
      const sw = spriteW();
      const built = !Number.isNaN(beat.lego) && (reduce || now - beat.lego >= BUILD0 + L_DONE + columns.length * COL_STEP);
      const locked = now < lockUntil || !canPlay();
      const riding = Number.isNaN(beat.lego);

      // falling into the gap: wake up on the far ledge, half a heart down
      if (!Number.isNaN(fallT0)) {
        const ft = now - fallT0;
        if (ft >= FALL_DARK && !fallMoved) {
          fallMoved = true;
          heroX = pitB + step * 1.2;
          ky = top3();
          vy = 0;
          vx = 0;
          hp = Math.max(1, hp - 1);
          camS = NaN;
        }
        if (ft >= FALL_END) fallT0 = NaN;
        return;
      }

      let want = 0;
      if (!locked) {
        if (input.current.right) want += 1;
        if (input.current.left) want -= 1;
      }
      const maxV = (mobile ? RUN_M : RUN) * (riding ? HORSE_K : hurt ? 0.6 : 1);
      vx += (want * maxV - vx) * Math.min(1, dt * (want ? 12 : 16));
      if (!want && Math.abs(vx) < 6) vx = 0;
      if (want) { dir = want; moved = true; }

      const here = floorH(heroX, built);
      const grounded = ky <= Math.max(0, here) + 0.5 && vy <= 0 && Number.isFinite(here);
      let nx = heroX + vx * dt;
      const minX = charX * 0.55;
      const maxX = built ? towerGo + 1 : su - sw * 0.7;
      if (nx < minX) { nx = minX; vx = 0; }
      if (nx > maxX) { nx = maxX; vx = 0; }
      const ahead = floorH(nx, built);
      if (Number.isFinite(ahead) && ahead > ky + 0.5) {
        // stairs climb themselves; taller walls block
        if (grounded && ahead - ky <= step + 1) ky = ahead;
        else { nx = heroX; vx = 0; }
      }
      heroX = nx;

      if (grounded) lastGround = now;
      // a press shortly before landing still counts (jump buffer), and so does one just after stepping off a ledge (coyote time)
      if (input.current.jump) { jumpAt = now; input.current.jump = false; }
      if (!locked && now - jumpAt < COYOTE && (grounded || (now - lastGround < COYOTE && vy <= 0))) {
        vy = mobile ? JUMP_V_M : JUMP_V;
        jumpAt = -1e9;
        lastGround = -1e9;
      }
      const floorNow = floorH(heroX, built);
      if (vy !== 0 || ky > floorNow + 0.5 || !Number.isFinite(floorNow)) {
        vy -= GRAV * dt;
        ky += vy * dt;
        if (Number.isFinite(floorNow) && ky <= floorNow) { ky = floorNow; vy = 0; }
      }
      if (ky < -LH * 0.2) {
        fallT0 = now;
        fallMoved = false;
        vx = 0;
        return;
      }

      coins.forEach(c => {
        if (Number.isNaN(c.got) && Math.abs(heroX - c.x) < sw * 0.6 && c.h > ky && c.h < ky + spriteH() * 1.15) c.got = now;
      });

      const hit = (t0: number, x: number) => Number.isNaN(t0) && heroX >= x && ky <= 1;
      const hold = (ms: number) => { lockUntil = now + (reduce ? 0 : ms); vx = 0; };
      if (Number.isNaN(beat.lego) && heroX >= legoStop()) {
        beat.lego = now;
        horseAt = legoStop();
        heroX = horseAt + sw * 1.1;
        ky = 0;
        vy = 0;
        hold(DISMOUNT + 120);
      }
      else if (hit(beat.pc, pcStop())) beat.pc = now;
      else if (hit(beat.music, musicX - spriteW() * 1.1)) beat.music = now;
      else if (hit(beat.dragon, dragX)) { beat.dragon = now; heroX = dragX; hold(D_END); }
      else if (hit(beat.noodles, noodX - sw * 0.2)) beat.noodles = now;
      else if (heroX >= towerGo && !Number.isNaN(beat.noodles) && ky <= 1) beginEnd(now);

      const dragT = tOf(beat.dragon, now, D_END + 1);
      if (dragT >= D_BURN1 && dragT < D_END && !dragDone && hp > 3) { hp = 3; hurt = true; }
      if (dragT >= D_BURN2 && dragT < D_END && !dragDone && hp > 1) hp = 1;
      if (dragT >= D_END && !dragDone) { dragDone = true; heroX = atkWorld(); }
      const noodT = tOf(beat.noodles, now, NOOD_END + 1);
      if (noodT >= 0) {
        const bites = noodT < NOOD_LIFT ? 0 : Math.min(3, Math.floor((noodT - NOOD_LIFT) / NOOD_BITE) + 1);
        if (bites > noodBites) {
          noodBites = bites;
          hp = bites >= 3 ? HP_MAX : Math.min(HP_MAX, hp + 2);
          if (bites >= 3) hurt = false;
        }
      }
    };

    let raf = 0;
    let lastT = 0;
    let curY = 0;
    let idleFrames = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
      lastT = now;
      const rectTop = top - curY;
      const h = section.offsetHeight;
      const vis = !(rectTop > viewport.h || rectTop + h < 0);
      const overlap = Math.min(viewport.h, rectTop + h) - Math.max(0, rectTop);
      inView = vis && overlap > viewport.h * 0.6;
      // once the ending has been seen, leaving the section brings back the Press Start screen
      if (!Number.isNaN(endT0) && inView) endSeen = true;
      if (endSeen && rectTop > viewport.h * 0.6) reset();
      css(canvas, 'display', vis ? 'block' : 'none');
      if (!vis) { lastT = 0; return; }
      if (!warmed) {
        warmed = true;
        prewarmJourney(W, groundY, LH, mobile, dpr, { castleX, desertX, returnX, homeX, camEnd }, [() => groundTile('stone'), () => groundTile('grass'), () => groundTile('sand')]);
      }
      step1(now, dt);
      const busy = draw(now) || input.current.left || input.current.right;
      idleFrames = busy ? 0 : idleFrames + 1;
      if (idleFrames < 6) raf = requestAnimationFrame(frame);
      else lastT = 0;
    };
    const kick = () => { idleFrames = 0; if (!raf) raf = requestAnimationFrame(frame); };

    const start = () => {
      if (started) return;
      started = true;
      gateT0 = performance.now();
      setPhase('play');
      glideTo(top);
      kick();
    };

    // straight to the ending: every interest found, knight on the tower
    const finish = (glide: boolean) => {
      const now = performance.now();
      const long = now - 1e5;
      started = true;
      gateT0 = long;
      (Object.keys(beat) as (keyof typeof beat)[]).forEach(k => { if (Number.isNaN(beat[k])) beat[k] = long; });
      horseAt = legoStop();
      hp = HP_MAX;
      dragDone = true;
      noodBites = 3;
      fallT0 = NaN;
      heroX = towerGo;
      ky = 0;
      vy = 0;
      endKX = towerGo - camEnd;
      camS = NaN;
      endT0 = long;
      contT0 = long;
      endSeen = false;
      vx = 0;
      setPhase('end');
      showFooter(true);
      if (glide) glideTo(top + footH);
      kick();
    };

    // back to the Press Start screen (menu "Interests", or scrolling away after the ending)
    const reset = () => {
      started = false;
      gateT0 = NaN;
      heroX = charX;
      vx = 0;
      ky = 0;
      vy = 0;
      dir = 1;
      lockUntil = 0;
      moved = false;
      hp = HP_MAX;
      hurt = false;
      dragDone = false;
      noodBites = 0;
      fallT0 = NaN;
      fallMoved = false;
      horseAt = 0;
      lastGround = 0;
      jumpAt = -1e9;
      endT0 = NaN;
      contT0 = NaN;
      endSeen = false;
      standStart = NaN;
      camS = NaN;
      (Object.keys(beat) as (keyof typeof beat)[]).forEach(k => { beat[k] = NaN; });
      coins.forEach(c => { c.got = NaN; });
      input.current.left = false;
      input.current.right = false;
      input.current.jump = false;
      setPhase('idle');
      showFooter(false);
      kick();
    };

    api.current = { start, skip: () => finish(true) };

    const KEYS: Record<string, 'left' | 'right' | 'jump'> = {
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
      ArrowUp: 'jump', w: 'jump', W: 'jump',
    };
    const onDown = (e: KeyboardEvent) => {
      const k = KEYS[e.key];
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName))) return;
      if (!k || !canPlay()) return;
      e.preventDefault();
      if (k === 'jump') { if (!e.repeat) input.current.jump = true; }
      else input.current[k] = true;
      kick();
    };
    const onUp = (e: KeyboardEvent) => {
      const k = KEYS[e.key];
      if (k && k !== 'jump') input.current[k] = false;
    };
    const onBlur = () => { input.current.left = false; input.current.right = false; input.current.jump = false; };
    const onFinish = () => finish(false);
    const onReset = () => reset();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('interests:finish', onFinish);
    window.addEventListener('interests:reset', onReset);
    window.addEventListener('interests:kick', kick);

    const unsub = subscribe({
      measure: () => { layout(); kick(); },
      update: (y) => { curY = y; kick(); },
    });
    return () => {
      unsub();
      cancelAnimationFrame(raf);
      svhProbe?.remove();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('interests:finish', onFinish);
      window.removeEventListener('interests:reset', onReset);
      window.removeEventListener('interests:kick', kick);
      api.current = null;
    };
  }, []);

  const press = (key: 'left' | 'right' | 'jump', on: boolean) => {
    if (key === 'jump') { if (on) input.current.jump = true; }
    else input.current[key] = on;
    window.dispatchEvent(new Event('interests:kick'));
  };
  const padBtn = 'flex h-12 w-12 select-none items-center justify-center border-[3px] border-[#141414] bg-white/80 text-[#141414] shadow-[3px_3px_0_#141414] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_#141414] [touch-action:none]';
  const hold = (key: 'left' | 'right' | 'jump') => ({
    onPointerDown: (e: ReactPointerEvent) => {
      e.preventDefault();
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* synthetic or already-released pointer */ }
      press(key, true);
    },
    onPointerUp: () => press(key, false),
    onPointerCancel: () => press(key, false),
    onLostPointerCapture: () => press(key, false),
    onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
  });
  const heart = (
    <svg width="18" height="16" viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#141414" d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z" />
      <path fill="#e23b3b" d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1z" />
      <path fill="#ff8a7a" d="M2 2h1v1H2z" />
    </svg>
  );
  const emptyHeart = (
    <svg width="18" height="16" viewBox="0 0 9 8" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#141414" d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z" />
      <path fill="#cfc9be" d="M1 1h2v1h1v1h1V2h1V1h2v3H7v1H6v1H5v1H4V6H3V5H2V4H1z" />
    </svg>
  );

  return (
    <section id="interests" ref={sectionRef} aria-label="Interests: a little journey through the things I like" className="relative" style={{ zIndex: 2, background: SKY }}>
      <div ref={stageRef} className="sticky top-0 h-[calc(var(--vu)*100)] select-none overflow-hidden [-webkit-touch-callout:none]">
        <canvas ref={canvasRef} className="absolute inset-0 block" style={{ imageRendering: 'pixelated' }} aria-hidden="true" />

        <div ref={hudRef} className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-5 pt-20 sm:px-8 sm:pt-24">
          <div>
            <p className="text-[13px] text-black sm:text-[16px]" style={pixelFont}>INTERESTS</p>
            <div className="mt-3 flex items-center gap-1.5">
              {[0, 1, 2].map(i => (
                <span key={i} className="relative inline-block h-4 w-[18px]">
                  <span className="absolute inset-0">{emptyHeart}</span>
                  <span ref={el => { heartRefs.current[i] = el; }} className="absolute inset-0">{heart}</span>
                </span>
              ))}
            </div>
          </div>
          {phase === 'play' && (
            <button
              type="button"
              onClick={() => api.current?.skip()}
              className="pointer-events-auto text-[9px] text-black/55 underline decoration-black/25 underline-offset-4 transition-colors hover:text-black sm:text-[10px]"
              style={pixelFont}
            >
              SKIP &gt;&gt;
            </button>
          )}
        </div>

        <p ref={sayRef} className="sr-only" aria-live="polite" />

        <div ref={hintRef} className="pointer-events-none absolute inset-x-0 top-[26%] flex justify-center transition-opacity duration-500" style={{ opacity: 0 }}>
          <p className="animate-pulse border-[3px] border-[#141414] bg-white px-3 py-2 text-[9px] text-[#141414] shadow-[3px_3px_0_#141414] sm:text-[11px]" style={pixelFont}>
            {touch ? 'HOLD > TO RIDE' : '< > MOVE  -  ^ JUMP'}
          </p>
        </div>

        <div ref={thanksRef} className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center px-5 pt-20 text-center sm:pt-[72px]" style={{ opacity: 0, visibility: 'hidden' }}>
          <h2 className="text-[22px] text-white sm:text-[34px]" style={{ ...pixelFont, textShadow: '3px 3px 0 #141414' }}>LET&apos;S TALK</h2>
          <div className="mt-6 flex max-w-[300px] flex-wrap justify-center gap-3 sm:mt-8 sm:max-w-none sm:gap-4">
            {CONTACT.map(({ label, href, external, Icon }) => (
              <a
                key={label}
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="pointer-events-auto flex min-w-[132px] items-center justify-center gap-2.5 border-[3px] border-[#141414] bg-white px-4 py-3 text-[#141414] shadow-[4px_4px_0_#141414] transition-[transform,box-shadow] duration-100 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_#141414] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[2px_2px_0_#141414] sm:min-w-[170px] sm:px-5 sm:py-3.5"
              >
                <Icon size={15} />
                <span className="text-[10px] sm:text-[12px]" style={pixelFont}>{label}</span>
              </a>
            ))}
          </div>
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
            <img src={item.img} alt={item.alt} decoding="async" draggable={false} className="block w-full bg-[#e9e4da] object-cover" style={{ aspectRatio: String(item.ratio) }} />
            {item.more && (
              <span className="absolute right-2 top-2 border-2 border-[#141414] bg-white px-1.5 py-1 text-[9px] text-black sm:text-[10px]" style={pixelFont}>+{item.more.length}</span>
            )}
            <div className="flex items-center justify-between gap-2 border-t-[3px] border-[#141414] px-2.5 py-2 sm:px-3 sm:py-2.5">
              <span className="truncate text-[9px] text-black sm:text-[10px]" style={pixelFont}>{item.num} {item.label.toUpperCase()}</span>
              <span className="shrink-0 text-[10px] text-black/45 sm:text-[11px]">{item.sublabel}</span>
            </div>
          </button>
        ))}

        {phase === 'play' && touch && (
          <div className="pointer-events-none absolute inset-x-0 flex items-end justify-between px-3 [&>*]:pointer-events-auto" style={{ zIndex: 20, bottom: 'max(12px, env(safe-area-inset-bottom))', paddingLeft: 'max(12px, env(safe-area-inset-left))', paddingRight: 'max(12px, env(safe-area-inset-right))' }}>
            <div className="flex gap-2">
              <button type="button" aria-label="Move left" className={padBtn} {...hold('left')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges"><path d="M16 2v20L4 12z" /></svg>
              </button>
              <button type="button" aria-label="Move right" className={padBtn} {...hold('right')}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges"><path d="M8 2v20l12-10z" /></svg>
              </button>
            </div>
            <button type="button" aria-label="Jump" className={padBtn} {...hold('jump')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges"><path d="M2 16h20L12 4z" /></svg>
            </button>
          </div>
        )}

        <LoadingGate ref={gateRef}>
          <button
            type="button"
            onClick={() => api.current?.start()}
            className="border-[3px] border-white bg-white px-5 py-3.5 text-[11px] text-[#0d0d0d] shadow-[4px_4px_0_rgba(255,255,255,0.25)] transition-transform hover:-translate-y-0.5 sm:text-[13px]"
            style={pixelFont}
          >
            &#9654; PRESS START
          </button>
          <p className="mt-5 text-[11px] leading-relaxed text-white/55 sm:text-[12px]">
            This is a little journey I put together to explore my interests.
            <br />
            {touch ? 'Use the arrows to move and jump.' : 'Arrow keys to move, up arrow to jump.'}
          </p>
          <button
            type="button"
            onClick={() => api.current?.skip()}
            className="mt-4 text-[9px] text-white/45 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white sm:text-[10px]"
            style={pixelFont}
          >
            SKIP TO CONTACT
          </button>
        </LoadingGate>
      </div>

      <Lightbox item={open} onClose={close} />
    </section>
  );
}
