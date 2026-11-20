type Node = { x: number; y: number; r: number };

const HUBS: Record<string, Node & { label: string[] }> = {
  M: { x: 150, y: 66, r: 30, label: ['Macrophage'] },
  F: { x: 66, y: 214, r: 30, label: ['Fibroblast'] },
  S: { x: 234, y: 214, r: 30, label: ['Smooth', 'muscle'] },
};

const MEDIATORS: Record<string, Node> = {
  a: { x: 96, y: 134, r: 5 },
  b: { x: 204, y: 134, r: 5 },
  c: { x: 150, y: 168, r: 5 },
  d: { x: 150, y: 252, r: 5 },
  e: { x: 30, y: 116, r: 5 },
  f: { x: 270, y: 116, r: 5 },
  g: { x: 112, y: 282, r: 5 },
  h: { x: 188, y: 282, r: 5 },
};

type Edge = { from: string; to: string; sign: 1 | -1; cite?: string };

const EDGES: Edge[] = [
  { from: 'M', to: 'a', sign: 1 },
  { from: 'a', to: 'F', sign: 1, cite: '[12]' },
  { from: 'M', to: 'b', sign: 1 },
  { from: 'b', to: 'S', sign: 1, cite: '[4]' },
  { from: 'F', to: 'c', sign: 1 },
  { from: 'c', to: 'M', sign: 1 },
  { from: 'S', to: 'c', sign: 1 },
  { from: 'S', to: 'd', sign: 1 },
  { from: 'd', to: 'F', sign: 1, cite: '[27]' },
  { from: 'e', to: 'M', sign: -1 },
  { from: 'F', to: 'e', sign: 1 },
  { from: 'f', to: 'M', sign: 1, cite: '[9]' },
  { from: 'S', to: 'f', sign: 1 },
  { from: 'g', to: 'F', sign: -1 },
  { from: 'h', to: 'S', sign: 1 },
  { from: 'F', to: 'g', sign: 1 },
];

const nodeOf = (k: string): Node => HUBS[k] ?? MEDIATORS[k];

export function FibroidNetwork() {
  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" aria-hidden="true">
      <defs>
        <marker id="fk-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 1 L9 5 L0 9 Z" fill="black" />
        </marker>
        <marker id="fk-bar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M5 0 L5 10" stroke="black" strokeWidth="2.2" />
        </marker>
      </defs>
      {EDGES.map((e, i) => {
        const a = nodeOf(e.from);
        const b = nodeOf(e.to);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const x1 = a.x + ux * (a.r + 3);
        const y1 = a.y + uy * (a.r + 3);
        const x2 = b.x - ux * (b.r + 4);
        const y2 = b.y - uy * (b.r + 4);
        const mx = (x1 + x2) / 2 - uy * 9;
        const my = (y1 + y2) / 2 + ux * 9;
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="black" strokeOpacity={e.sign > 0 ? 0.75 : 0.55} strokeWidth={1.2} strokeDasharray={e.sign > 0 ? undefined : '3 2.5'} markerEnd={`url(#${e.sign > 0 ? 'fk-arrow' : 'fk-bar'})`} />
            {e.cite && (
              <text x={mx} y={my} textAnchor="middle" dominantBaseline="middle" fontSize={7.5} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.5}>{e.cite}</text>
            )}
          </g>
        );
      })}
      {Object.values(MEDIATORS).map((m, i) => (
        <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={i % 3 === 0 ? 'white' : 'black'} stroke="black" strokeWidth={1.2} />
      ))}
      {Object.values(HUBS).map(h => (
        <g key={h.label.join()}>
          <circle cx={h.x} cy={h.y} r={h.r + 5} fill="none" stroke="black" strokeOpacity={0.15} />
          <circle cx={h.x} cy={h.y} r={h.r} fill="white" stroke="black" strokeWidth={1.6} />
          {h.label.map((l, j) => (
            <text key={l} x={h.x} y={h.y + (j - (h.label.length - 1) / 2) * 10} textAnchor="middle" dominantBaseline="middle" fontSize={8.5} fill="black" letterSpacing={0.2}>{l}</text>
          ))}
        </g>
      ))}
    </svg>
  );
}

const PK_DOSES = [
  { t: 0, d: 1 },
  { t: 7, d: 1 },
  { t: 11, d: 0.9 },
  { t: 15, d: 1 },
];
const PK_KA = 0.9;
const PK_KE = 0.16;
const PK_HOURS = 26;

function pkAt(t: number, only?: number) {
  let c = 0;
  PK_DOSES.forEach((dose, i) => {
    if (only !== undefined && only !== i) return;
    const dt = t - dose.t;
    if (dt <= 0) return;
    c += dose.d * (Math.exp(-PK_KE * dt) - Math.exp(-PK_KA * dt));
  });
  return c;
}

const PK_BOX = { x0: 34, x1: 284, y0: 30, y1: 206 };
const PK_MAX = (() => {
  let m = 0;
  for (let t = 0; t <= PK_HOURS; t += 0.1) m = Math.max(m, pkAt(t));
  return m * 1.12;
})();
const PK_THRESHOLD = PK_MAX * 0.72;
const pkX = (t: number) => PK_BOX.x0 + (t / PK_HOURS) * (PK_BOX.x1 - PK_BOX.x0);
const pkY = (c: number) => PK_BOX.y1 - (c / PK_MAX) * (PK_BOX.y1 - PK_BOX.y0);

function pkPath(only?: number) {
  let d = '';
  for (let t = 0; t <= PK_HOURS + 0.001; t += 0.25) d += `${d ? 'L' : 'M'}${pkX(t).toFixed(1)} ${pkY(pkAt(t, only)).toFixed(1)}`;
  return d;
}

const PK_CROSS = (() => {
  for (let t = 0; t <= PK_HOURS; t += 0.05) if (pkAt(t) >= PK_THRESHOLD) return t;
  return PK_HOURS;
})();

export function PharmakonCurve() {
  const total = pkPath();
  const area = `${total}L${PK_BOX.x1} ${PK_BOX.y1}L${PK_BOX.x0} ${PK_BOX.y1}Z`;
  const cx = pkX(PK_CROSS);
  const cy = pkY(PK_THRESHOLD);
  return (
    <svg viewBox="0 0 300 240" className="h-full w-full" aria-hidden="true">
      <path d={area} fill="black" fillOpacity={0.06} />
      {PK_DOSES.map((_, i) => (
        <path key={i} d={pkPath(i)} fill="none" stroke="black" strokeOpacity={0.28} strokeWidth={1} strokeDasharray="2 2.5" />
      ))}
      <path d={total} fill="none" stroke="black" strokeWidth={1.8} strokeLinejoin="round" />
      <line x1={PK_BOX.x0} x2={PK_BOX.x1} y1={cy} y2={cy} stroke="black" strokeOpacity={0.55} strokeWidth={1} strokeDasharray="5 4" />
      <text x={PK_BOX.x1} y={cy - 6} textAnchor="end" fontSize={8} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.55}>threshold</text>
      <line x1={PK_BOX.x0} x2={PK_BOX.x0} y1={PK_BOX.y0 - 8} y2={PK_BOX.y1} stroke="black" strokeWidth={1.2} />
      <line x1={PK_BOX.x0} x2={PK_BOX.x1 + 4} y1={PK_BOX.y1} y2={PK_BOX.y1} stroke="black" strokeWidth={1.2} />
      {PK_DOSES.map((dose, i) => (
        <path key={i} d={`M${pkX(dose.t)} ${PK_BOX.y1 + 4}l-3.5 6h7Z`} fill={i % 2 ? 'white' : 'black'} stroke="black" strokeWidth={1} />
      ))}
      <text x={PK_BOX.x0} y={PK_BOX.y1 + 22} fontSize={7.5} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.5}>doses</text>
      <text x={PK_BOX.x1} y={PK_BOX.y1 + 22} textAnchor="end" fontSize={7.5} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.5}>time (h)</text>
      <text x={12} y={(PK_BOX.y0 + PK_BOX.y1) / 2} textAnchor="middle" fontSize={7.5} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.5} transform={`rotate(-90 12 ${(PK_BOX.y0 + PK_BOX.y1) / 2})`}>concentration</text>
      <circle cx={cx} cy={cy} r={9} fill="white" stroke="black" strokeWidth={1.4} />
      <text x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight={700} fill="black">!</text>
      <g transform={`translate(${Math.min(cx + 14, 180)} ${PK_BOX.y0 - 14})`}>
        <rect width={104} height={18} rx={9} fill="black" />
        <text x={52} y={9.5} textAnchor="middle" dominantBaseline="middle" fontSize={7.5} fontFamily="ui-monospace, monospace" fill="white">duplicate ingredient</text>
      </g>
    </svg>
  );
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function cursiveLine(x0: number, base: number, width: number, seed: number) {
  const rand = seeded(seed);
  const pts: [number, number][] = [];
  let x = x0;
  while (x < x0 + width) {
    const letters = 2 + Math.floor(rand() * 5);
    for (let l = 0; l < letters; l++) {
      const r = rand();
      const kind = r < 0.2 ? 'tall' : r < 0.32 ? 'desc' : r < 0.66 ? 'loop' : 'arch';
      const adv = kind === 'arch' ? 1.5 + rand() * 0.3 : 1.05 + rand() * 0.25;
      const amp = kind === 'tall' ? 13 + rand() * 4 : kind === 'desc' ? -(7 + rand() * 2) : 5 + rand() * 2.5;
      const loop = kind === 'arch' ? 0.5 : kind === 'loop' ? adv * (1.5 + rand() * 0.4) : 2.2;
      const n = 16;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2;
        const lx = x + adv * t - loop * Math.sin(t);
        const ly = base - amp * (1 - Math.cos(t)) / 2;
        pts.push([lx + (base - ly) * 0.26, ly]);
      }
      x += adv * Math.PI * 2;
    }
    pts.push([NaN, NaN]);
    x += 9 + rand() * 6;
  }
  let d = '';
  let pen = false;
  let last: [number, number] = [x0, base];
  for (const [px, py] of pts) {
    if (Number.isNaN(px)) { pen = false; continue; }
    if (px > x0 + width + 6) break;
    d += `${pen ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
    pen = true;
    last = [px, py];
  }
  return { d, end: last };
}

const SCRIBE_BASES = [130, 166, 202, 238];

const SCRIBE_LINES = [
  { width: 196, seed: 7 },
  { width: 188, seed: 23 },
  { width: 200, seed: 41 },
  { width: 108, seed: 59 },
].map((l, i) => ({ ...l, ...cursiveLine(56, SCRIBE_BASES[i], l.width, l.seed) }));

export function ScribePlotter() {
  const pen = SCRIBE_LINES[SCRIBE_LINES.length - 1].end;
  return (
    <svg viewBox="20 18 260 268" className="h-full w-full" aria-hidden="true">
      <rect x={36} y={28} width={228} height={34} rx={6} fill="white" stroke="black" strokeOpacity={0.5} strokeWidth={1} />
      <text x={48} y={49} fontSize={10} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.8}>hello from a 3D printer_</text>
      <text x={252} y={49} textAnchor="end" fontSize={7} fontFamily="ui-monospace, monospace" fill="black" fillOpacity={0.4}>typed</text>
      <path d="M150 66v14m-4-4 4 4 4-4" fill="none" stroke="black" strokeOpacity={0.45} strokeWidth={1.2} strokeLinecap="round" />
      <rect x={36} y={92} width={228} height={186} rx={3} fill="white" stroke="black" strokeOpacity={0.25} />
      <line x1={48} x2={48} y1={92} y2={278} stroke="black" strokeOpacity={0.18} />
      {SCRIBE_BASES.map(y => (
        <line key={y} x1={36} x2={264} y1={y + 1.5} y2={y + 1.5} stroke="black" strokeOpacity={0.1} />
      ))}
      {SCRIBE_LINES.map(l => (
        <path key={l.seed} d={l.d} fill="none" stroke="black" strokeOpacity={0.85} strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      <line x1={22} x2={278} y1={pen[1] - 25} y2={pen[1] - 25} stroke="black" strokeOpacity={0.4} strokeWidth={2} strokeLinecap="round" />
      <g transform={`translate(${pen[0]} ${pen[1]})`}>
        <rect x={-11} y={-30} width={22} height={10} rx={2} fill="black" />
        <rect x={-3.5} y={-20} width={7} height={13} fill="white" stroke="black" strokeWidth={1.2} />
        <path d="M-3.5 -7 0 0 3.5 -7Z" fill="black" />
      </g>
    </svg>
  );
}
