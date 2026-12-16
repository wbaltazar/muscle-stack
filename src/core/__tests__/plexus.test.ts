import { describe, expect, it } from "vitest";
import {
  buildPlexus, createPlexusRound, findByName, mainInnervation, nameMatches, nextPlexus, plexusDone, quizPool, recordPlexus,
} from "../plexus";
import { PLEXUSES } from "../plexusData";
import { realDataset } from "./helpers";

const ds = realDataset();
const P = Object.fromEntries(PLEXUSES.map((d) => [d.id, buildPlexus(ds, d)]));
function onSegment([x, y]: [number, number], [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const len = Math.hypot(bx - ax, by - ay);
  const t = Math.min(1, Math.max(0, len ? ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len ** 2 : 0));
  return Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) < 8;
}
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("plexus data", () => {
  for (const p of Object.values(P)) {
    it(`${p.name}: ids unique, links resolve, no cycles, lines join their parents`, () => {
      expect(new Set(p.nodes.map((n) => n.id)).size).toBe(p.nodes.length);
      for (const n of p.nodes) {
        for (const f of n.from) expect(p.byId.has(f), `${n.id} from ${f}`).toBe(true);
        expect(p.ancestors.get(n.id)!.has(n.id), `${n.id} cycle`).toBe(false);
        expect(n.kind === "root" ? n.from.length === 0 : n.from.length > 0, n.id).toBeTruthy();
        expect(n.pts.length).toBeGreaterThan(0);
        for (const line of n.pts) for (const [x, y] of line) {
          expect(x >= 0 && x <= p.width && y >= 0 && y <= p.height, `${n.id} (${x},${y}) off canvas`).toBe(true);
        }
        // every parent's line ends where one of this structure's lines starts
        // every parent's line passes through where one of this structure's lines starts
        for (const f of n.from) {
          const segs = p.byId.get(f)!.pts.flatMap((l) => l.slice(1).map((b, i) => [l[i]!, b] as const));
          const joined = n.pts.some(([s]) => segs.some(([a, b]) => onSegment(s!, a, b)));
          expect(joined, `${n.id} not joined to ${f}`).toBe(true);
        }
      }
    });
  }

  it("every nerve with a muscle regex supplies at least one muscle", () => {
    for (const p of Object.values(P)) for (const n of p.nodes) if (n.match) expect(p.supplies.get(n.id)?.length ?? 0, `${p.id}/${n.id}`).toBeGreaterThan(0);
  });
});

describe("muscles supplied", () => {
  const nerve = (pid: string, mid: string) => P[pid]!.nerveOf.get(mid);
  it("classic brachial plexus pairs", () => {
    expect(nerve("brachial", "deltoid")).toBe("axillary");
    expect(nerve("brachial", "teres_minor")).toBe("axillary");
    expect(nerve("brachial", "brachialis")).toBe("musculocutaneous");
    expect(nerve("brachial", "serratus_anterior")).toBe("long_thoracic");
    expect(nerve("brachial", "latissimus_dorsi")).toBe("thoracodorsal");
    expect(nerve("brachial", "supraspinatus")).toBe("suprascapular");
    expect(nerve("brachial", "teres_major")).toBe("lower_subscapular");
    expect(nerve("brachial", "pronator_quadratus")).toBe("anterior_interosseous");
    expect(nerve("brachial", "supinator")).toBe("deep_radial");
    expect(nerve("brachial", "adductor_pollicis")).toBe("deep_ulnar");
    expect(nerve("brachial", "flexor_carpi_ulnaris")).toBe("ulnar");
  });
  it("muscles with two nerves are listed under both but never asked", () => {
    const p = P.brachial!;
    expect(p.nerveOf.has("flexor_digitorum_profundus")).toBe(false);
    expect(p.supplies.get("ulnar")).toContain("flexor_digitorum_profundus");
    expect(p.supplies.get("anterior_interosseous")).toContain("flexor_digitorum_profundus");
    expect(p.nerveOf.has("subscapularis")).toBe(false);
  });
  it("lumbosacral and cervical pairs", () => {
    expect(nerve("lumbosacral", "pectineus")).toBe("femoral");
    expect(nerve("lumbosacral", "cremaster")).toBe("genitofemoral");
    expect(nerve("lumbosacral", "semitendinosus")).toBe("sciatic");
    expect(nerve("lumbosacral", "gluteus_maximus")).toBe("inferior_gluteal");
    expect(nerve("lumbosacral", "tensor_fasciae_latae")).toBe("superior_gluteal");
    expect(nerve("lumbosacral", "tibialis_anterior")).toBe("deep_fibular");
    expect(nerve("lumbosacral", "fibularis_longus")).toBe("superficial_fibular");
    expect(nerve("lumbosacral", "adductor_longus")).toBe("obturator");
    expect(nerve("cervical", "diaphragm")).toBe("phrenic");
    expect(nerve("cervical", "sternohyoid")).toBe("ansa_cervicalis");
    expect(nerve("cervical", "omohyoid_superior_belly")).toBe("ansa_superior_root");
    expect(nerve("cervical", "thyrohyoid")).toBe("c1_hypoglossal");
  });
  it("lookalike names don't cross-match", () => {
    expect(P.lumbosacral!.supplies.get("femoral")).not.toContain("cremaster");
    expect(P.lumbosacral!.supplies.get("tibial")).not.toContain("tibialis_anterior");
    expect(P.cervical!.supplies.get("ansa_cervicalis")).not.toContain("omohyoid_superior_belly");
  });
  it("hedged extra nerves are ignored", () => {
    expect(mainInnervation("Femoral nerve (L2–L4); sometimes also obturator nerve")).toBe("Femoral nerve (L2–L4)");
  });
});

describe("answers", () => {
  const b = P.brachial!;
  it("forgives 'nerve', case and small typos", () => {
    expect(nameMatches(b.byId.get("musculocutaneous")!, "musculocutaneus")).toBe(true);
    expect(nameMatches(b.byId.get("axillary")!, "Axillary")).toBe(true);
    expect(nameMatches(b.byId.get("anterior_interosseous")!, "AIN")).toBe(true);
    expect(nameMatches(b.byId.get("deep_radial")!, "posterior interosseous nerve")).toBe(true);
    expect(nameMatches(b.byId.get("axillary")!, "radial")).toBe(false);
  });
  it("finds what a wrong answer named", () => {
    expect(findByName(b, "ulnar nerve")?.id).toBe("ulnar");
  });
});

describe("questions", () => {
  for (const p of Object.values(P)) {
    it(`${p.name}: quiz options are 4 distinct with the answer included`, () => {
      const pool = quizPool(ds, p, seeded(3));
      expect(pool.length).toBeGreaterThan(10);
      for (const q of pool) {
        const o = q.quiz!.options;
        expect(o.length, q.quiz!.prompt).toBe(4);
        expect(new Set(o).size, q.quiz!.prompt).toBe(4);
        expect(q.quiz!.answer).toBeGreaterThanOrEqual(0);
      }
    });
  }
  it("'which nerve' distractors are never the answer's own branches or parents", () => {
    const p = P.brachial!;
    for (const q of quizPool(ds, p, seeded(9)).filter((x) => x.quiz!.kind === "supplies")) {
      const others = q.quiz!.options.filter((_, i) => i !== q.quiz!.answer).map((name) => p.nodes.find((n) => n.name === name)!.id);
      for (const o of others) {
        expect(p.ancestors.get(o)!.has(q.id) || p.ancestors.get(q.id)!.has(o), `${q.quiz!.prompt}: ${o}`).toBe(false);
      }
    }
  });
  it("a round runs to the end", () => {
    let r = createPlexusRound(ds, P.brachial!, "locate", 5, seeded(1));
    expect(r.questions).toHaveLength(5);
    r = recordPlexus(r, true);
    while (!plexusDone(r)) r = nextPlexus(r);
    expect(r.answers.map((a) => a.correct)).toEqual([true, false, false, false, false]);
  });
});
