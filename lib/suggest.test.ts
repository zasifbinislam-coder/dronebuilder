import { describe, it, expect } from "vitest";
import { suggest, pinned } from "./suggest";
import { checkBuild } from "./check";
import { compute } from "./engine";
import { DEFAULT_INPUT, type BuildInput } from "./types";

const I = (o: Partial<BuildInput> = {}): BuildInput => ({ ...DEFAULT_INPUT, ...o });
const R = (o: Partial<BuildInput> = {}) => compute(I(o)) as any;

describe("checkBuild", () => {
  it("the default build has no errors", () => {
    expect(checkBuild(R()).filter((x) => x.level === "error")).toEqual([]);
  });
  it("small builds size current from the ESC, so their ESC is never undersized (engine rule)", () => {
    expect(checkBuild(R({ escOv: 10 })).some((x) => x.part === "esc" && x.level === "error")).toBe(false);
  });
  it("flags an undersized ESC and says what to use", () => {
    const issues = checkBuild(R({ val: 15, escOv: 20 }));
    const e = issues.find((x) => x.part === "esc" && x.level === "error");
    expect(e?.text).toMatch(/Use \d+ A or more/);
  });
  it("notes an oversized ESC without calling it an error", () => {
    const i = checkBuild(R({ val: 15, escOv: 200 })).find((x) => x.part === "esc");
    expect(i?.level).toBe("info");
  });
  it("flags tip speed from too much KV", () => {
    const i = checkBuild(R({ kvOv: 4000 })).find((x) => x.part === "motor");
    expect(i && i.level !== "info").toBe(true);
  });
  it("flags a tiny battery", () => {
    expect(checkBuild(R({ mahOv: 100 })).some((x) => x.part === "battery")).toBe(true);
  });
});

describe("suggest", () => {
  it("never suggests a build with an error or unsafe tip speed", () => {
    for (const val of [1.22, 3, 5, 7, 10, 15, 32]) {
      const { list } = suggest(I({ val }));
      for (const s of list) {
        const r = R({ val, ...s.apply });
        expect(checkBuild(r).filter((x) => x.level === "error")).toEqual([]);
        expect(r.mach * 0.8).toBeLessThanOrEqual(0.7);
      }
    }
  });
  it("is ranked by hover time, longest first, and excludes the current build", () => {
    const { list, current } = suggest(I({ val: 5 }), 5);
    for (let i = 1; i < list.length; i++) expect(list[i - 1].ft).toBeGreaterThanOrEqual(list[i].ft);
    expect(list.some((s) => s.S === current.S && s.kv === current.kv)).toBe(false);
  });
  it("applying a suggestion produces the hover time it promised", () => {
    const { list } = suggest(I({ val: 7 }));
    for (const s of list) expect(R({ val: 7, ...s.apply }).ft).toBeCloseTo(s.ft, 6);
  });
  it("does not change a part the user pinned", () => {
    const withCells = suggest(I({ S: 4 }), 10).list;
    for (const s of withCells) expect(s.S).toBe(4);
    const withKv = suggest(I({ kvOv: 2000 }), 10).list;
    for (const s of withKv) { expect(s.kv).toBe(2000); expect(s.apply).not.toHaveProperty("kv"); }
  });
  it("pinned() reads the user's choices", () => {
    expect(pinned(I())).toEqual({ cells: false, kv: false });
    expect(pinned(I({ S: 6 })).cells).toBe(true);
    expect(pinned(I({ mode: "kv", val: 2000 })).kv).toBe(true);
    expect(pinned(I({ kvOv: 1800 })).kv).toBe(true);
  });
  it("best is only offered when it actually beats the current build", () => {
    const { best, current } = suggest(I({ val: 5 }));
    if (best) expect(best.ft).toBeGreaterThan(current.ft);
  });
});
