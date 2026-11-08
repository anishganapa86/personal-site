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

const X0 = 64;
const X1 = 292;
const PEAKS = [
  { x: 92, w: 7 },
  { x: 150, w: 9 },
  { x: 205, w: 6 },
  { x: 258, w: 8 },
];

function coverage(base: number, h: number, heights: number[], noise: number) {
  const pts: string[] = [];
  for (let x = X0; x <= X1; x += 1.5) {
    let v = noise * (0.5 + 0.5 * Math.sin(x * 0.9) * Math.sin(x * 0.23 + 1.3)) + noise * 0.4 * Math.abs(Math.sin(x * 2.7));
    PEAKS.forEach((p, i) => { v += heights[i] * Math.exp(-(((x - p.x) / p.w) ** 2)); });
    pts.push(`${x.toFixed(1)} ${(base - Math.min(1, v) * h).toFixed(2)}`);
  }
  return `M${X0} ${base} L${pts.join(' L')} L${X1} ${base} Z`;
}

const TRACKS = [
  { label: 'IgG', heights: [0.05, 0.08, 0.04, 0.06], noise: 0.09, op: 0.32 },
  { label: 'Cond A', heights: [0.55, 0.95, 0.3, 0.7], noise: 0.07, op: 0.85 },
  { label: 'Cond B', heights: [0.6, 0.45, 0.05, 0.9], noise: 0.07, op: 0.85 },
];

const CALLS = [
  { label: 'MACS3', spans: [[84, 101], [140, 161], [198, 212], [248, 268]] },
  { label: 'SEACR', spans: [[86, 99], [138, 163], [250, 266]] },
  { label: 'WonderPeaks', spans: [[87, 98], [143, 158], [201, 209], [251, 265], [118, 124]] },
];

export function PeakTracks() {
  const mono = { fontFamily: 'ui-monospace, monospace', fill: 'black' } as const;
  return (
    <svg viewBox="0 0 300 300" className="h-full w-full" aria-hidden="true">
      <rect x={196} y={52} width={18} height={232} fill="black" fillOpacity={0.06} />
      <text x={X0} y={18} fontSize={8} fillOpacity={0.55} {...mono}>chr1</text>
      <line x1={X0} x2={X1} y1={26} y2={26} stroke="black" strokeOpacity={0.5} />
      {Array.from({ length: 12 }, (_, i) => X0 + i * ((X1 - X0) / 11)).map((x, i) => (
        <line key={i} x1={x} x2={x} y1={26} y2={i % 5 === 0 ? 20 : 23} stroke="black" strokeOpacity={0.5} />
      ))}
      <line x1={X0 + 10} x2={X1 - 10} y1={44} y2={44} stroke="black" strokeOpacity={0.6} />
      {[[80, 104], [134, 150], [176, 186], [240, 270]].map(([a, b], i) => (
        <rect key={i} x={a} y={39} width={b - a} height={10} fill="black" fillOpacity={0.8} />
      ))}
      {[110, 160, 220].map(x => (
        <path key={x} d={`M${x - 3} 41 L${x} 44 L${x - 3} 47`} fill="none" stroke="black" strokeOpacity={0.6} />
      ))}
      {TRACKS.map((t, i) => {
        const base = 96 + i * 46;
        return (
          <g key={t.label}>
            <text x={8} y={base - 6} fontSize={8} fillOpacity={0.6} {...mono}>{t.label}</text>
            <path d={coverage(base, 36, t.heights, t.noise)} fill="black" fillOpacity={t.op} />
            <line x1={X0} x2={X1} y1={base} y2={base} stroke="black" strokeOpacity={0.25} />
          </g>
        );
      })}
      {CALLS.map((c, i) => {
        const y = 218 + i * 22;
        return (
          <g key={c.label}>
            <text x={8} y={y + 6} fontSize={7.5} fillOpacity={0.6} {...mono}>{c.label}</text>
            <line x1={X0} x2={X1} y1={y + 3.5} y2={y + 3.5} stroke="black" strokeOpacity={0.12} />
            {c.spans.map(([a, b], j) => (
              <rect key={j} x={a} y={y} width={b - a} height={7} rx={1} fill={i === 1 ? 'white' : 'black'} stroke="black" strokeWidth={1.1} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
