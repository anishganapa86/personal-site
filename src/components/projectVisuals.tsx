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
