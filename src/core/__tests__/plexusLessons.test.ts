import { describe, expect, it } from "vitest";
import { PLEXUSES } from "../plexusData";
import { PLEXUS_LESSONS } from "../plexusLessons";

describe("plexus lessons", () => {
  for (const p of PLEXUSES) {
    const steps = PLEXUS_LESSONS[p.id];
    const ids = new Set(p.nodes.map((n) => n.id));
    it(`${p.id}: every highlighted structure exists`, () => {
      const missing = steps.flatMap((s) => [...s.show, ...(s.focus ? [s.focus] : [])].filter((id) => !ids.has(id)).map((id) => `${s.title}: ${id}`));
      expect(missing).toEqual([]);
    });
    it(`${p.id}: builds the plexus, then nerves, then injuries`, () => {
      const parts = steps.map((s) => s.part);
      expect(parts.indexOf("nerves")).toBeGreaterThan(parts.lastIndexOf("build"));
      expect(parts.indexOf("injury")).toBeGreaterThan(parts.lastIndexOf("nerves"));
      expect(parts.filter((x) => x === "build").length).toBeGreaterThan(2);
    });
    it(`${p.id}: each step has its teaching text`, () => {
      for (const s of steps) {
        if (s.part === "injury") expect([s.cause, s.lost, s.sign].every(Boolean)).toBe(true);
        else expect(s.text).toBeTruthy();
        if (s.part === "nerves") expect(s.focus).toBeTruthy();
      }
    });
  }
});
