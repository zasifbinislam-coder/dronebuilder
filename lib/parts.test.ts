import { describe, it, expect } from "vitest";
import { buildParts, priceLines, toCsv, toText } from "./parts";
import { compute } from "./engine";
import { DEFAULT_INPUT, type BuildInput } from "./types";

const R = (o: Partial<BuildInput> = {}) => compute({ ...DEFAULT_INPUT, ...o }) as any;

describe("buildParts", () => {
  it("lists every part with a sensible quantity and no junk", () => {
    const p = buildParts(R());
    expect(p.map((x) => x.id)).toEqual(["frame", "motor", "prop", "esc", "fc", "battery", "connector", "wire", "wiremotor", "cap", "pdb", "bec"]);
    expect(p.find((x) => x.id === "motor")!.qty).toBe(4);
    expect(p.find((x) => x.id === "esc")!.qty).toBe(1);
    for (const x of p) { expect(x.spec).toBeTruthy(); expect(x.spec).not.toMatch(/NaN|undefined|\[object/); expect(x.qty).toBeGreaterThan(0); }
  });
  it("big and multi-rotor builds get one ESC per motor", () => {
    expect(buildParts(R({ val: 32, N: 6 })).find((x) => x.id === "esc")!.qty).toBe(6);
    expect(buildParts(R({ N: 6 })).find((x) => x.id === "motor")!.qty).toBe(6);
  });
  it("works for every size", () => {
    for (const val of [1.22, 2, 3, 5, 7, 10, 15, 22, 32, 40]) for (const N of [4, 6, 8])
      for (const x of buildParts(R({ val, N }))) expect(x.spec).not.toMatch(/NaN|undefined/);
  });
});

describe("priceLines", () => {
  const parts = buildParts(R());
  it("multiplies by quantity and totals", () => {
    const { lines, total } = priceLines(parts, [], { motor: 25.5, frame: 40 });
    expect(lines.find((l) => l.id === "motor")!.total).toBe(102);
    expect(total).toBe(142);
  });
  it("leaves unpriced lines out of the total and counts them", () => {
    const r = priceLines(parts, [], { frame: 10 });
    expect(r.total).toBe(10);
    expect(r.unpriced).toBe(parts.length - 1 - 2);          // minus the priced frame and the two "included" lines
    expect(r.lines.find((l) => l.id === "esc")!.total).toBeNull();
  });
  it("a price of 0 is a price, not missing", () => {
    expect(priceLines(parts, [], { frame: 0 }).lines[0].unit).toBe(0);
  });
  it("ignores invalid prices", () => {
    const r = priceLines(parts, [], { frame: -5, motor: NaN, esc: Infinity });
    expect(r.total).toBe(0);
    expect(r.unpriced).toBe(parts.length - 2);                // PDB and BEC are included, so they are not "missing"
  });
  it("includes extra lines you added", () => {
    const r = priceLines(parts, [{ id: "x1", name: "Camera", qty: 2 }], { x1: 30 });
    expect(r.lines.at(-1)!.name).toBe("Camera");
    expect(r.total).toBe(60);
  });
  it("does not accumulate float error", () => {
    expect(priceLines(parts, [], { motor: 0.1, prop: 0.2, frame: 0.3 }).total).toBe(1.5);
  });
});

describe("included parts", () => {
  it("BEC and a not-needed PDB are included, so they are never 'no price'", () => {
    const parts = buildParts(R());
    expect(parts.find((p) => p.id === "bec")!.included).toBeTruthy();
    expect(parts.find((p) => p.id === "pdb")!.included).toBeTruthy();   // default 5" says "None needed"
    const { lines, total } = priceLines(parts, [], {});
    for (const id of ["pdb", "bec"]) expect(lines.find((l) => l.id === id)).toMatchObject({ unit: 0, total: 0, source: "included" });
    expect(total).toBe(0);
  });
  it("a separate PDB on a big build is a real line", () => {
    expect(buildParts(R({ val: 15 })).find((p) => p.id === "pdb")!.included).toBeUndefined();
  });
  it("you can still price an included part", () => {
    expect(priceLines(buildParts(R()), [], { bec: 300 }).lines.find((l) => l.id === "bec")).toMatchObject({ unit: 300, source: "you" });
  });
  it("exports say 'included'", () => {
    const { lines, total, unpriced } = priceLines(buildParts(R()), [], {});
    expect(toCsv("b", lines, total, "BDT")).toContain("included: built into the FC");
    expect(toText("b", lines, total, "BDT", unpriced)).toContain("included: built into");
  });
});

describe("online prices", () => {
  const parts = buildParts(R());
  const auto = { motor: { price: 20, note: "Shop X: A Motor https://x.example/p" }, frame: { price: 50, note: "n" } };
  it("uses a found price when you gave none", () => {
    const r = priceLines(parts, [], {}, auto);
    expect(r.lines.find((l) => l.id === "motor")).toMatchObject({ unit: 20, total: 80, source: "shop" });
    expect(r.total).toBe(130);
  });
  it("your own price always wins", () => {
    const r = priceLines(parts, [], { motor: 30 }, auto);
    expect(r.lines.find((l) => l.id === "motor")).toMatchObject({ unit: 30, source: "you", note: "" });
  });
  it("ignores a bad found price", () => {
    expect(priceLines(parts, [], {}, { motor: { price: NaN, note: "" }, frame: { price: -1, note: "" } }).total).toBe(0);
  });
  it("csv says where each price came from", () => {
    const { lines, total } = priceLines(parts, [], { frame: 40 }, auto);
    const csv = toCsv("b", lines, total, "BDT");
    expect(csv).toContain("you entered");
    expect(csv).toContain("Shop X: A Motor https://x.example/p");
  });
});

describe("exports", () => {
  const { lines, total, unpriced } = priceLines(buildParts(R()), [{ id: "x", name: '=HYPERLINK("http://evil")', qty: 1 }], { frame: 40, x: 9 });
  it("csv has a header, one row per line and a total", () => {
    const rows = toCsv("My, build", lines, total, "BDT").trim().split("\n");
    expect(rows[0]).toBe('"My, build"');
    expect(rows[1]).toContain("Part,Qty,Spec");
    expect(rows.at(-1)).toBe(`Total,,,,${total},`);
  });
  it("csv neutralises spreadsheet formulas in names", () => {
    const csv = toCsv("b", lines, total, "BDT");
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).not.toMatch(/(^|\n)=HYPERLINK/);
  });
  it("text says how many lines are unpriced", () => {
    const t = toText("b", lines, total, "BDT", unpriced);
    expect(t).toMatch(/Total: 49 BDT/);
    expect(t).toMatch(/without a price are not included/);
  });
});
