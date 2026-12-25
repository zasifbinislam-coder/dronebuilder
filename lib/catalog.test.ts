import { describe, it, expect } from "vitest";
import { fromCatalog, type CatItem } from "./catalog";
import { classify, specs, isPart } from "./ingest";

const item = (k: string, n: string, p: number | null, over: Partial<CatItem> = {}): CatItem =>
  ({ k, n, s: "irlock", u: "https://irlock.com/products/" + n.replace(/\W+/g, "-"), p, c: "USD", usd: p, a: true, sp: {}, ...over });
const cat = (items: CatItem[]) => items;
const names = { irlock: "IR-LOCK" };

describe("fromCatalog", () => {
  const c = cat([
    item("motor", "T-Motor U13Ⅱ KV130", 379.9),
    item("motor", "T-Motor U13Ⅱ KV65", 379.9),
    item("prop", "T-Motor G32x11 prop for U13 KV130", 120),
    item("motor", "Some 130KV motor without price", null),
  ]);
  it("finds a heavy-lift motor by KV even when the title writes KV130", () => {
    const r = fromCatalog(c, names, "motor", "130kv motor");
    expect(r.map((x) => x.title)).toEqual(["T-Motor U13Ⅱ KV130"]);
    expect(r[0].price).toBe(379.9);
  });
  it("never returns another category or an unpriced row", () => {
    expect(fromCatalog(c, names, "motor", "130kv motor").every((x) => !/prop/i.test(x.title))).toBe(true);
    expect(fromCatalog(c, names, "prop", "130kv motor")).toEqual([]);
  });
  it("returns nothing for a part with no rules (bec)", () => { expect(fromCatalog(c, names, "bec", "130kv")).toEqual([]); });
});

describe("ingest classify / specs", () => {
  it("classifies the usual parts", () => {
    expect(classify("T-Motor U13Ⅱ KV130", "Multi-rotor UAV Motors")).toBe("motor");
    expect(classify("Tattu R-Line V5 LiPo Battery Pack 1200mAh 6S 22.2V 150C with XT60")).toBe("battery");
    expect(classify("Gemfan Hurricane 51377 5in 3-Blade Propeller")).toBe("prop");
    expect(classify("SpeedyBee F405 V4 55A 4in1 ESC")).toBe("esc");
    expect(classify("SpeedyBee F405 V4 Flight Controller")).toBe("fc");
  });
  it("drops servos, repair items and toys", () => {
    expect(classify("Futaba servo 20kg")).toBeNull();
    expect(classify("Mobula6 | Motor 3 ESC Fault, Spares or Repair")).toBeNull();
    expect(isPart("DarwinFPV Johnny 5 5-Inch FPV Drone BNF", "fc")).toBe(false);
  });
  it("keeps ESC accessories out of the ESC category", () => {
    expect(classify("Panasonic 330uF 50V (NHG-Series) Capacitor for ESC Noise Reduction")).toBe("cap");
    expect(classify("8 Pin JST-SH Omnibus to 4in1 ESC Cable v2 (3cm)")).toBeNull();
    expect(classify("XLPower Stratos 200 ESC Cover (XL20B120)")).toBeNull();
    expect(classify("RDQ 3/8'' x 2ft. Braided Mesh Wire Wrap for ESC and Motor Wires")).toBeNull();
    expect(classify("ESC Mounting Plate KIT")).toBeNull();
    expect(classify("GEPRC Vapor-D5 HD DJI O4 Pro Wheelbase 230mm F722-HD V2 60A ESC M10 GPS 5 Inch FPV Drone - ELRS")).toBeNull();
  });
  it("does not treat motor + ESC kits as an ESC", () => {
    expect(classify("PowerX MC1106 3800KV 1S-2S Brushless Motor Kit with 5A ESC + 5030 Prop")).not.toBe("esc");
    expect(classify("T-Motor XU8XXL-X KV100 Modular Propulsion System, ALPHA 60A 12S ESC + MF3016")).not.toBe("esc");
  });
  it("keeps real ESCs whose title mentions an accessory", () => {
    expect(classify("iFlight BLITZ E55 4-in-1 ESC 55A (with Cable)")).toBe("esc");
    expect(classify("BLHeli_32 45A ESC Noise Filter included")).toBe("esc");
    expect(classify("Airbot 45A ESC heatsink included")).toBe("esc");
    expect(classify("4-in-1 ESC 50A 20x20 harness")).toBe("esc");
    expect(classify("Racerstar 60A 4-in-1 ESC with capacitor")).toBe("esc");
  });
  it("does not let an amp rating turn accessories, PDBs or drone kits into ESCs", () => {
    for (const t of ["30A cable for ESC", "ESC power cable 60A", "ESC Signal Cable 30A", "XT60 cable ESC 40A adapter", "ESC 45A heatsink", "ESC heatsink 45A",
      "ESC 30A Wire Harness", "ESC cover 20A", "Adapter board for ESC 30 A", "ESC Programmer USB 45 A", "FPV Racing Drone 5 inch 40A ESC 2306 motor frame kit"])
      expect(classify(t), t).not.toBe("esc");
    expect(classify("Power Distribution Board PDB 5V 12V 30A with ESC")).toBe("pdb");
    expect(classify("Low ESR capacitor 1000uF 35V 35A")).toBe("cap");
  });
  it("drops pumps even when the shop files them under ESC", () => {
    expect(classify("RCDrone DF 24V/48-58.8V Brushless Water Pump for Agriculture Sprayer Drone (DJI MG-1), 4.5-5.5 L/min", "ESC")).toBeNull();
  });
  it("still classifies real ESCs", () => {
    expect(classify("HAKRC 40A 32-bit 4-in-1 Mini ESC - 2-6S, BLHeli_32, 20x20mm Mount, for FPV Drones")).toBe("esc");
    expect(classify("T-Motor AT20A Electronic Speed Controller (ESC) 20A, 2-3S LiPo, 5V/2A Linear BEC")).toBe("esc");
    expect(classify("OddityRC Vortex F100 3-8S 100A Single ESC (BLS Bluejay) XT60 Lead & Caps")).toBe("esc");
    expect(classify("XR10 PRO G2S ESC")).toBe("esc");
    expect(classify("Flycolor X-Cross HV3 5-12S 60A/80A ESC for FPV Drone - Aluminum Heat Sink - 60A")).toBe("esc");
    expect(classify("iFlight Blitz E80A X-Class 32Bit 2-8S 80A ESC - CNC Alum Cover")).toBe("esc");
  });
  it("reads specs from a title", () => {
    expect(specs("EMAX 2207 1900KV Motor", "motor")).toMatchObject({ kv: 1900, stator: "2207" });
    expect(specs("T-Motor U13Ⅱ KV130", "motor").kv).toBe(130);
    expect(specs("Tattu 1200mAh 6S 22.2V", "battery")).toMatchObject({ mah: 1200, cells: 6 });
  });
});
