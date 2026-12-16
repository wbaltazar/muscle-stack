import { useMemo } from "react";

/**
 * Decorative: a multipolar neuron (dendritic tree, soma with nucleus, axon hillock, myelinated axon
 * with nodes of Ranvier, axon terminals), drawn procedurally from a seed so it never changes between visits.
 */
const W = 400;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

interface Seg { d: string; w: number }

/** `length`: how far down the picture runs; the axon ends 140 above it */
function build(seed: number, length: number) {
  const r = rng(seed);
  const soma = { x: 200, y: 250 };
  const dendrites: Seg[] = [];
  const spines: { x: number; y: number }[] = [];
  // tapered, gently curving branches; each splits in two (sometimes one) until thin
  const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const bend = (r() - 0.5) * 0.7;
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    const cx = x + Math.cos(ang + bend) * len * 0.55, cy = y + Math.sin(ang + bend) * len * 0.55;
    dendrites.push({ d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, w });
    if (depth === 0) {
      spines.push({ x: ex, y: ey });
      return;
    }
    const kids = depth > 1 || r() < 0.7 ? 2 : 1;
    for (let k = 0; k < kids; k++) {
      const spread = (0.28 + r() * 0.35) * (kids === 1 ? (r() - 0.5) : k === 0 ? -1 : 1);
      branch(ex, ey, ang + spread, len * (0.62 + r() * 0.18), w * 0.66, depth - 1);
    }
  };
  // primary dendrites fan out over the top and sides; the bottom is left for the axon
  const primaries = 6;
  for (let i = 0; i < primaries; i++) {
    const ang = Math.PI * (1.02 + (i / (primaries - 1)) * 0.96) + (r() - 0.5) * 0.25;
    const sx = soma.x + Math.cos(ang) * 30, sy = soma.y + Math.sin(ang) * 26;
    branch(sx, sy, ang, 62 + r() * 30, 11, 3 + (r() < 0.5 ? 1 : 0));
  }
  // a couple of short basal dendrites low on the soma
  for (const side of [-1, 1]) {
    const ang = Math.PI / 2 + side * (0.95 + r() * 0.3);
    branch(soma.x + Math.cos(ang) * 30, soma.y + Math.sin(ang) * 24, ang, 50 + r() * 20, 8, 2);
  }

  // soma: a slightly irregular rounded blob
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2, rad = 36 + (r() - 0.5) * 10;
    return [soma.x + Math.cos(a) * rad, soma.y + Math.sin(a) * rad * 0.88] as const;
  });
  const mid = (a: readonly number[], b: readonly number[]) => `${((a[0]! + b[0]!) / 2).toFixed(1)} ${((a[1]! + b[1]!) / 2).toFixed(1)}`;
  let body = `M${mid(pts[9]!, pts[0]!)}`;
  for (let i = 0; i < 10; i++) body += `Q${pts[i]![0].toFixed(1)} ${pts[i]![1].toFixed(1)} ${mid(pts[i]!, pts[(i + 1) % 10]!)}`;

  // axon: a gentle S down the page
  const top = soma.y + 30, end = length - 140;
  const ax = (y: number) => soma.x + 22 * Math.sin((y - top) / 150) * Math.min(1, (y - top) / 120);
  const path = (y0: number, y1: number) => {
    let d = `M${ax(y0).toFixed(1)} ${y0}`;
    for (let y = y0 + 8; y <= y1; y += 8) d += `L${ax(y).toFixed(1)} ${y}`;
    return d;
  };
  const myelin: string[] = [];
  for (let y = top + 70; y + 64 < end - 30; y += 76) myelin.push(path(y, y + 64));
  // terminals: the axon splits into a few collaterals ending in boutons
  const tx = ax(end);
  const terminals: Seg[] = [];
  const boutons: { x: number; y: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = Math.PI / 2 + (i - 2) * 0.32 + (r() - 0.5) * 0.15, len = 55 + r() * 40;
    const ex = tx + Math.cos(ang) * len, ey = end + Math.sin(ang) * len;
    terminals.push({ d: `M${tx.toFixed(1)} ${end}Q${(tx + Math.cos(ang) * len * 0.3).toFixed(1)} ${(end + len * 0.6).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, w: 3 });
    boutons.push({ x: ex, y: ey });
  }
  return { soma, dendrites, spines, body, axon: path(top, end), hillock: top, myelin, terminals, boutons };
}

export function NeuronBackdrop({ seed, mirror = false, horizontal = false, className }: {
  seed: number;
  mirror?: boolean;
  /** lie it on its side: dendrites on the left, axon running right */
  horizontal?: boolean;
  className: string;
}) {
  // lying down, the page is wide: a longer axon keeps the dendritic tree in proportion
  const H = horizontal ? 1750 : 1100;
  const n = useMemo(() => build(seed, H), [seed, H]);
  // horizontal: (x, y) -> (y, W - x), a quarter turn anticlockwise
  const [vw, vh] = horizontal ? [H, W] : [W, H];
  const transform = horizontal ? `matrix(0 -1 1 0 0 ${W})` : mirror ? `matrix(-1 0 0 1 ${W} 0)` : undefined;
  return (
    <svg className={className} viewBox={`0 0 ${vw} ${vh}`} style={{ aspectRatio: `${vw} / ${vh}` }} aria-hidden="true" focusable="false">
      <g transform={transform} className="neuron">
        {n.dendrites.map((s, i) => <path key={i} d={s.d} strokeWidth={s.w} className="dendrite" />)}
        {n.spines.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={2.6} className="tip" />)}
        <path d={n.axon} className="axon" />
        {/* axon hillock */}
        <path d={`M${n.soma.x - 16} ${n.hillock - 14}Q${n.soma.x} ${n.hillock + 10} ${n.soma.x - 3} ${n.hillock + 34}L${n.soma.x + 3} ${n.hillock + 34}Q${n.soma.x} ${n.hillock + 10} ${n.soma.x + 16} ${n.hillock - 14}Z`} className="soma" />
        <path d={n.body} className="soma" />
        <circle cx={n.soma.x + 3} cy={n.soma.y - 2} r={14} className="nucleus" />
        <circle cx={n.soma.x + 7} cy={n.soma.y - 5} r={4.5} className="nucleolus" />
        {n.myelin.map((d, i) => <path key={i} d={d} className="myelin" />)}
        {n.terminals.map((s, i) => <path key={i} d={s.d} strokeWidth={s.w} className="terminal" />)}
        {n.boutons.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={7} className="bouton" />)}
      </g>
    </svg>
  );
}
