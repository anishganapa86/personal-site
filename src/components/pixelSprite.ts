type Frames = { run1: string[]; run2: string[]; idle: string[]; jump: string[] };
type Character = { frames: Frames; palette: Record<string, string>; headTop: number };

const KNIGHT_TOP = [
  '.MM.........',
  '..MMKKK.....',
  '...KKKKK....',
  '...OAAAAO...',
  '..OAAAAAAO..',
  '..OAAKKKKO..',
  '..OAAAAAAO..',
  '...OAAAAO...',
  '....OMMO....',
  'KKKMAAAAMO..',
  'KBKAMAAMAAO.',
  'KBKAMAAMAAO.',
  'KMKAAAAAAMO.',
  '.KKMMMMMMO..',
];

const KNIGHT_JUMP_TOP = [
  '.MM.......B.',
  '..MMKKK...B.',
  '...KKKKK..B.',
  '...OAAAAO.B.',
  '..OAAAAAAOK.',
  '..OAAKKKKOM.',
  '..OAAAAAAOM.',
  '...OAAAAO.M.',
  '....OMMO..M.',
  'KKKMAAAAMOM.',
  'KBKAMAAMAAO.',
  'KBKAMAAMAAO.',
  'KMKAAAAAAMO.',
  '.KKMMMMMMO..',
];

const KNIGHT: Character = {
  headTop: 0,
  palette: {
    K: '#141414',
    O: '#141414',
    A: '#d8d3c9',
    M: '#8b867d',
    B: '#fbfaf7',
  },
  frames: {
    run1: [...KNIGHT_TOP, '...MMM.MMM..', '..MMM...MMM.', '.MMM.....MM.', '.KK......KK.'],
    run2: [...KNIGHT_TOP, '...MMMMMM...', '....MMMM....', '....MM.MM...', '...KKK.KKK..'],
    idle: [...KNIGHT_TOP, '...MMMMMM...', '...MM..MM...', '...MM..MM...', '..KKK..KKK..'],
    jump: [...KNIGHT_JUMP_TOP, '..MMM..MMM..', '..MM....MM..', '..MMM..MMM..', '...KK..KK...'],
  },
};

const MICROBE_BODY = [
  '............',
  '............',
  '............',
  '............',
  '............',
  '...OOOOOO...',
  '..OGGGGGGO..',
  '.OGGGGGWKGO.',
  '.OGGDGGWKGO.',
  '.OGGGGGGGGO.',
  '.OGGGGDGGGO.',
  '.OGDGGGGGGO.',
  '..OGGGGGGO..',
  '...OOOOOO...',
];

const MICROBE: Character = {
  headTop: 5,
  palette: {
    O: '#141414',
    K: '#141414',
    G: '#d8d3c9',
    D: '#8b867d',
    W: '#fbfaf7',
    F: '#4b4b4b',
  },
  frames: {
    run1: [...MICROBE_BODY, '..F..F..F...', '.F..F..F....', '..F..F..F...', '.F..F..F....'],
    run2: [...MICROBE_BODY, '...F..F..F..', '....F..F..F.', '...F..F..F..', '....F..F..F.'],
    idle: [...MICROBE_BODY, '..F..F..F...', '..F..F..F...', '..F..F..F...', '..F..F..F...'],
    jump: [...MICROBE_BODY, '.F...F...F..', 'F...F...F...', '............', '............'],
  },
};

export const CHARACTERS = { knight: KNIGHT, microbe: MICROBE };
export type CharacterName = keyof typeof CHARACTERS;
export const ACTIVE: CharacterName = 'knight';

export type FrameName = keyof Frames;

export const SPRITE_W = 12;
export const SPRITE_H = 18;
export const HEAD_TOP_ROW = CHARACTERS[ACTIVE].headTop;

export function drawSprite(ctx: CanvasRenderingContext2D, frame: FrameName, x: number, y: number, scale: number, who: CharacterName = ACTIVE) {
  const { frames, palette } = CHARACTERS[who];
  const rows = frames[frame];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), scale, scale);
    }
  }
}

export function drawDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, px: number, color: string) {
  ctx.fillStyle = color;
  const widths = [1, 3, 5, 3, 1];
  widths.forEach((w, r) => {
    ctx.fillRect(Math.round(cx - (w * px) / 2), Math.round(cy + (r - 2.5) * px), w * px, px);
  });
}

const CLOUD = [
  '....XXXX......',
  '..XXXXXXXX.XX.',
  '.XXXXXXXXXXXXX',
  'XXXXXXXXXXXXXX',
  '.XXXXXXXXXXXX.',
];

export const CLOUD_W = CLOUD[0].length;
export const CLOUD_H = CLOUD.length;

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, px: number) {
  ctx.fillStyle = '#ffffff';
  CLOUD.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === 'X') ctx.fillRect(Math.round(x + c * px), Math.round(y + r * px), px, px);
  });
}
