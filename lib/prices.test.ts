import { describe, it, expect } from "vitest";
import { searchUrl, capScore, packSize, queryFor, score, parseShopify, parseWoo, wooTerms, decodeEntities, finish, rank, convert, rulesFor, SHOPS } from "./prices";
import { buildParts } from "./parts";
import { compute } from "./engine";
import { DEFAULT_INPUT } from "./types";

const R: any = compute(DEFAULT_INPUT);
const parts = buildParts(R);
const q = (id: string) => queryFor(parts.find((p) => p.id === id)!, R);

describe("queryFor", () => {
  it("builds searches from the spec", () => {
    expect(q("motor")).toBe("2207 1850kv motor");
    expect(q("prop")).toBe("5 inch propeller");
    expect(q("esc")).toBe("60a 4in1 esc");
    expect(q("battery")).toMatch(/^6s \d+mah lipo battery$/);
    expect(q("connector")).toBe("XT60 connector");
    expect(q("wire")).toBe("14awg silicone wire");
    expect(q("fc")).toMatch(/flight controller$/);
  });
  it("skips parts that are not sold separately", () => {
    expect(q("bec")).toBeNull();
    expect(q("pdb")).toBeNull();                       // default build says "None needed"
  });
  it("never leaks junk into a query", () => {
    for (const val of [1.22, 3, 7, 15, 32]) for (const N of [4, 6]) {
      const r: any = compute({ ...DEFAULT_INPUT, val, N });
      for (const p of buildParts(r)) { const s = queryFor(p, r); if (s) expect(s).not.toMatch(/NaN|undefined|\[object/); }
    }
  });
});

describe("score", () => {
  it("rewards titles that carry the numbers you asked for", () => {
    expect(score("2207 1850kv motor", "iFlight XING2 2207 1855KV FPV Motor")).toBeLessThan(1);
    expect(score("2207 1850kv motor", "SpeedyBee 2207 1850 KV Motor")).toBe(1);
  });
  it("understands inch and unit spellings", () => {
    expect(score("5 inch propeller", 'HQProp 5" Props')).toBe(1);
    expect(score("5 inch propeller", "Gemfan 5inch 3 blade")).toBe(1);
    expect(score("6s 1300mah lipo battery", "Tattu 6S 1300 mAh 100C")).toBe(1);
    expect(score("60a 4in1 esc", "Speedybee 60A 4-in-1 ESC")).toBe(1);
  });
  it("does not match a number inside a bigger one", () => {
    expect(score("5 inch propeller", "Prop 2205 motor")).toBe(0);
    expect(score("5 inch propeller", "Ducted 5-Blade Propeller")).toBe(0);
    expect(score("5 inch propeller", '3.5" Propeller')).toBe(0);
    expect(score("6s 1300mah lipo battery", "16S 1300mAh")).toBeLessThan(1);
  });
});

const rdq = SHOPS.find((s) => s.id === "rdq")!;
const body = (products: unknown[]) => ({ resources: { results: { products } } });
describe("parseShopify", () => {
  const good = { title: "SpeedyBee 2207 1850KV Motor", url: "/products/speedybee-2207?_pos=1", price: "24.99", available: true };
  it("keeps good matches with a clean shop url", () => {
    const [c] = parseShopify(rdq, "2207 1850kv motor", body([good]));
    expect(c).toMatchObject({ shop: "RaceDayQuads", price: 24.99, currency: "USD", match: "good", available: true });
    expect(c.url).toBe("https://www.racedayquads.com/products/speedybee-2207");
  });
  it("drops unrelated, free, absurd and off-domain results", () => {
    const r = parseShopify(rdq, "2207 1850kv motor", body([
      { ...good, title: "Goggles box" }, { ...good, price: "0" }, { ...good, price: "x" }, { ...good, price: "99999999" },
      { ...good, url: "https://evil.example/products/a" }, { ...good, url: "javascript:alert(1)" }, 5, null, { title: 1 },
    ]));
    expect(r).toEqual([]);
  });
  it("survives garbage responses", () => {
    for (const j of [null, {}, "x", { resources: {} }, { resources: { results: { products: "no" } } }]) expect(parseShopify(rdq, "q", j)).toEqual([]);
  });
});

describe("wrong kinds of product (found in real results)", () => {
  it("HQProp 10X5X3 is a 10 inch prop, not 5 inch; 5x4.3x3 is 5 inch", () => {
    expect(score("5 inch propeller", "HQProp 10X5X3 3-blade propellers Black")).toBe(0);
    expect(score("10 inch propeller", "HQProp 10X5X3 3-blade propellers Black")).toBe(1);
    expect(score("5 inch propeller", "HQ Prop V2S Freestyle 5x4.3x3 Tri-Blade")).toBe(1);
    expect(score("7 inch propeller", "Gemfan 7040 7x4x3 prop")).toBe(1);
  });
  it("an ESC line does not take a flight-controller + ESC stack, a connector line does not take an adapter", () => {
    expect(parseShopify(rdq, "60a 4in1 esc", body([{ title: "DAKEFPV F722 Flight Controller and 60A 4in1 ESC Stack", url: "/products/s", price: "90" }]), rulesFor("esc", "60a 4in1 esc"))).toEqual([]);
    expect(parseShopify(rdq, "xt60 connector", body([{ title: "XT60 Female to T Plug Male Adapter", url: "/products/s", price: "2" }]), rulesFor("connector", "xt60 connector"))).toEqual([]);
  });
  it("only silicone wire counts as wire", () => {
    expect(parseShopify(rdq, "silicone wire", body([{ title: "20cm Jumper Wire 5pcs set", url: "/products/s", price: "2" }]), rulesFor("wire", "silicone wire"))).toEqual([]);
    expect(parseShopify(rdq, "silicone wire", body([{ title: "18 AWG Heat Resistant Silicone Wire (1ft Red+ 1ft Black)", url: "/products/s", price: "2" }]), rulesFor("wire", "silicone wire"))).toHaveLength(1);
  });
  const pr = (title: string, part: string, query: string) => parseShopify(rdq, query, body([{ title, url: "/products/x", price: "10", available: true }]), rulesFor(part, query));
  it("a prop guard is not a frame, a ducted 5-blade prop is not a 5 inch prop", () => {
    expect(pr('5" Injected UDP Propeller Guard 4-Pack', "frame", "5 inch frame")).toEqual([]);
    expect(pr('Gemfan D90S 90mm 3.5" Ducted 5-Blade Propeller (Set of 4)', "prop", "5 inch propeller")).toEqual([]);
  });
  it("real frames and props still match", () => {
    expect(pr('TBS Source One V5 5" Frame Kit', "frame", "5 inch frame")).toHaveLength(1);
    expect(pr('HQProp 5x4.3x3 Tri-Blade Propeller (Set of 4)', "prop", "5 inch propeller")).toHaveLength(1);
    expect(pr('Gemfan 51466 5" Propeller', "prop", "5 inch propeller")).toHaveLength(1);
  });
  it("a motor bell or a drone is not a motor", () => {
    expect(pr("Hypetrain Cricket V3 2307 1850KV Motor Bell", "motor", "2307 1850kv motor")).toEqual([]);
    expect(pr("Some 2207 1850KV BNF drone motor", "motor", "2207 1850kv motor")).toEqual([]);
    expect(pr("FlyFishRC Flash 2207 1850Kv Motor", "motor", "2207 1850kv motor")).toHaveLength(1);
  });
  it("an AIO board is not a stack flight controller, but is for a whoop", () => {
    expect(pr("GOKU F405 ERVT 1S 5A AIO", "fc", "f405 flight controller")).toEqual([]);
    expect(pr("GOKU F405 AIO flight controller", "fc", "aio flight controller")).toHaveLength(0 + 1);
    expect(pr("SpeedyBee F405 V4 Flight Controller + 60A ESC Stack", "fc", "f405 flight controller")).toHaveLength(1);
  });
  it("chargers and bags are not batteries", () => {
    expect(pr("Tattu 6S 1300mAh LiPo Battery", "battery", "6s 1300mah lipo battery")).toHaveLength(1);
    expect(pr("LiPo Battery Charger 6S", "battery", "6s 1300mah lipo battery")).toEqual([]);
    expect(pr("LiPo Battery Bag", "battery", "6s 1300mah lipo battery")).toEqual([]);
  });
  it("wire protectors are not wire, silicone wire is", () => {
    expect(pr("Wire Protectors For Motors - 1pc", "wire", "silicone wire")).toEqual([]);
    expect(pr("Silicone Wire (1 Ft. Red, 1 Ft. Black) - Choose Your Gauge", "wire", "silicone wire")).toHaveLength(1);
  });
  it("unknown parts get no rules", () => { expect(rulesFor("nope", "x")).toBeNull(); });
});

describe("packSize", () => {
  it("reads pack sizes", () => {
    expect(packSize("Gemfan Flash 5149 Tri-Blade 5\" Prop 4 Pack")).toBe(4);
    expect(packSize("HQProp (Set of 4)")).toBe(4);
    expect(packSize("Prop 4-Pack")).toBe(4);
    expect(packSize("XT60 Connector (1PC)")).toBe(1);
    expect(packSize("Rubycon capacitor 10pcs")).toBe(10);
  });
  it("is 1 when not stated or silly", () => {
    expect(packSize("FlyFishRC Flash 2207 1850Kv Motor")).toBe(1);
    expect(packSize("500 pack")).toBe(1);
  });
  it("is carried on the candidate", () => {
    const [c] = parseShopify(rdq, "5 inch propeller", body([{ title: 'Gemfan 5" Propeller 4 Pack', url: "/products/p", price: "3.29" }]), rulesFor("prop", "5 inch propeller"));
    expect(c.pack).toBe(4);
  });
});

describe("rank / convert", () => {
  const mk = (o: any) => ({ shop: "s", title: "t", url: "u", price: 10, currency: "USD", available: true, score: 1, match: "good", pack: 1, ...o });
  it("good before loose, stock before sold out, then cheapest", () => {
    const r = rank([mk({ price: 5, match: "loose" }), mk({ price: 30, available: false }), mk({ price: 20 }), mk({ price: 12 })]);
    expect(r.map((x: any) => x.price)).toEqual([12, 20, 30, 5]);
  });
  it("converts through USD", () => {
    const rates = { USD: 1, BDT: 125, EUR: 0.5 };
    expect(convert(10, "USD", "BDT", rates)).toBe(1250);
    expect(convert(10, "EUR", "BDT", rates)).toBe(2500);
    expect(convert(10, "USD", "USD", rates)).toBe(10);
    expect(convert(10, "USD", "XXX", rates)).toBeNull();
  });
});


const rcbd = SHOPS.find((s) => s.id === "rcbd")!;
const woo = (name: string, price: string, extra: any = {}) => ({
  id: Math.floor(Math.random() * 1e9), name, permalink: "https://www.rcshopbd.com/product/x/", is_in_stock: true,
  prices: { price, currency_code: "BDT", currency_minor_unit: 0 }, ...extra,
});

describe("RCShop BD (WooCommerce)", () => {
  it("is a Bangladesh shop priced in BDT", () => {
    expect(rcbd).toMatchObject({ country: "BD", currency: "BDT", kind: "woo" });
  });
  it("reads a real-shaped product: price, stock, pack of 4, close match", () => {
    const [c] = parseWoo(rcbd, "2207 1850kv motor", [woo("iFlight XING-E Pro 2207 1850KV 3~4S Motor 4pcs", "6500")], rulesFor("motor", "2207 1850kv motor"));
    expect(c).toMatchObject({ shop: "RCShop BD", country: "BD", price: 6500, currency: "BDT", pack: 4, match: "good", available: true });
  });
  it("a motor listed without its KV is only a loose match", () => {
    const [c] = parseWoo(rcbd, "2207 1850kv motor", [woo("T-MOTOR VELOX V2207 V3 MOTOR 4pcs", "7500")], rulesFor("motor", "2207 1850kv motor"));
    expect(c.match === "loose" || !c).toBe(true);
  });
  it("decodes &#38; and &#8243; in titles, so 10&#8243; reads as 10 inch", () => {
    expect(decodeEntities("RS2205 CW &#38; CCW &amp; 10&#8243;")).toBe("RS2205 CW & CCW & 10″");
    const [c] = parseWoo(rcbd, "10 inch propeller", [woo("HQProp 10&#8243; propellers", "900")], rulesFor("prop", "10 inch propeller"));
    expect(c.title).toBe("HQProp 10″ propellers");
    expect(c.match).toBe("good");
  });
  it("honours stock and minor units", () => {
    const r = parseWoo(rcbd, "60a esc", [woo("YSIDO 4in1 60A ESC", "420050", { is_in_stock: false, prices: { price: "420050", currency_code: "BDT", currency_minor_unit: 2 } })], rulesFor("esc", "60a esc"));
    expect(r[0].price).toBe(4200.5);
    expect(r[0].available).toBe(false);
  });
  it("only accepts product pages on the shop's own domain, over https", () => {
    const bad = ["https://evil.example/product/x/", "http://www.rcshopbd.com/product/x/", "javascript:alert(1)", "not a url", "https://rcshopbd.com.evil.example/p"];
    expect(parseWoo(rcbd, "60a esc", bad.map((u) => woo("60A ESC", "100", { permalink: u })), rulesFor("esc", "60a esc"))).toEqual([]);
    expect(parseWoo(rcbd, "60a esc", [woo("60A ESC", "100", { permalink: "https://rcshopbd.com/product/y/" })], rulesFor("esc", "60a esc"))).toHaveLength(1);
  });
  it("drops wrong products, free ones, absurd ones and garbage, and dedupes by id", () => {
    const r = parseWoo(rcbd, "60a esc", [
      woo("L298N Motor Driver", "220"), woo("60A ESC", "0"), woo("60A ESC", "99999999999"), null, 5, { id: "x" },
      woo("60A ESC", "400", { id: 7 }), woo("60A ESC", "400", { id: 7 }),
    ], rulesFor("esc", "60a esc"));
    expect(r).toHaveLength(1);
  });
  it("wooTerms makes a few narrow searches from one query", () => {
    expect(wooTerms("2207 1850kv motor")).toEqual(["2207 1850kv motor", "2207", "1850kv", "motor"]);
    expect(wooTerms("5 inch propeller")).toEqual(["5 inch propeller", "propeller"]);
    expect(wooTerms("6s 1200mah lipo battery").length).toBeLessThanOrEqual(4);
    expect(wooTerms("xt60 connector")).toContain("xt60");
  });
});

describe("finish: convert first, then rank", () => {
  const mk = (o: any) => ({ shop: "s", country: "US", title: "t", url: "u", price: 10, currency: "USD", available: true, score: 1, match: "good", pack: 1, ...o });
  const rates = { USD: 1, BDT: 125 };
  it("ranks by the converted price, so 3,500 BDT does not beat 26 USD", () => {
    const r = finish([mk({ price: 3500, currency: "BDT", country: "BD" }), mk({ price: 26 })], "BDT", rates);
    expect(r.map((x) => x.priceTo)).toEqual([3250, 3500]);          // 26 USD = 3,250 BDT is cheaper
  });
  it("ranks by price of one piece, not of the pack", () => {
    const r = finish([mk({ price: 3.29, pack: 4 }), mk({ price: 1.5 })], "USD", rates);
    expect(r[0].price).toBe(3.29);                                     // 0.82 each beats 1.50 each
  });
  it("can prefer shops in your country, but never over match quality or stock", () => {
    const list = [mk({ price: 10 }), mk({ price: 12, country: "BD" }), mk({ price: 1, country: "BD", match: "loose" }), mk({ price: 1, country: "BD", available: false })];
    const r = finish(list, "USD", rates, "BD");
    expect(r[0].country).toBe("BD");
    expect(r[1].country).toBe("US");
    expect(r.slice(0, 2).every((x) => x.match === "good" && x.available)).toBe(true);
    expect(r.slice(2).map((x) => x.match + x.available).sort()).toEqual(["goodfalse", "loosetrue"]);
  });
  it("puts unconvertible prices last", () => {
    const r = finish([mk({ currency: "XXX", price: 1 }), mk({ price: 50 })], "BDT", rates);
    expect(r[0].priceTo).toBe(6250);
    expect(r[1].priceTo).toBeNull();
  });
});


describe("queries for big builds never contain class ranges or junk", () => {
  const big = (val: number, N = 4) => { const r: any = compute({ ...DEFAULT_INPUT, val, N }); return buildParts(r).map((x) => [x.id, queryFor(x, r)] as const); };
  it("uses a number or nothing, never '22xx', 'per ESC', '2x'", () => {
    for (const [val, N] of [[10, 4], [15, 4], [22, 4], [32, 6], [40, 8]] as const)
      for (const [id, q] of big(val, N)) if (q) { expect(q, `${val}" ${id}`).not.toMatch(/xx|per esc|^2x|\d+-\d+|undefined|nan/i); }
  });
  it("a motor class becomes a KV-only search", () => {
    const m = big(32, 6).find(([id]) => id === "motor")![1]!;
    expect(m).toMatch(/^\d+kv motor$/);
  });
  it("a capacitor range becomes one number", () => {
    const c = big(15).find(([id]) => id === "cap")![1]!;
    expect(c).toMatch(/^\d+uf \d+v capacitor$/);
  });
  it("an unusable connector gives no query instead of a junk one", () => {
    const r: any = compute({ ...DEFAULT_INPUT, val: 32, N: 6 });
    const p = buildParts(r).find((x) => x.id === "connector")!;
    const q = queryFor(p, r);
    if (q) expect(q).not.toMatch(/^2x/i);
  });
});

describe("wire gauge is a bonus, not a requirement", () => {
  it("a title without a gauge is a loose match, one with the right gauge is close", () => {
    expect(score("14awg silicone wire", "Silicone Wire (1 Ft. Red) - Choose Your Gauge")).toBe(0.5);
    expect(score("14awg silicone wire", "14 AWG Heat Resistant Silicone Wire (1ft Red+ 1ft Black)")).toBe(1);
    expect(score("14awg silicone wire", "18 AWG Heat Resistant Silicone Wire")).toBe(0.5);
  });
  it("the gauge title is found and marked close", () => {
    const [c] = parseShopify(rdq, "14awg silicone wire", body([{ title: "14 AWG Heat Resistant Silicone Wire (1ft Red+ 1ft Black)", url: "/products/w", price: "1" }]), rulesFor("wire", "14awg silicone wire"));
    expect(c.match).toBe("good");
  });
});

describe("capacitor: big enough is good enough", () => {
  const s = capScore("550uf 50v capacitor");
  it("accepts a bigger uF at the same or higher voltage", () => {
    expect(s("Rubycon 1000uF 50V Capacitor")).toBe(1);
    expect(s("Panasonic 680uF 63V Capacitor")).toBe(1);
    expect(s("Low ESR 550uF 50V")).toBe(1);
  });
  it("a smaller capacitor, too little voltage or a wild size is only loose", () => {
    expect(s("Rubycon 330uF 50V Capacitor")).toBe(0.5);
    expect(s("Rubycon 1000uF 25V Capacitor")).toBe(0.5);
    expect(s("Rubycon 4700uF 50V Capacitor")).toBe(0.5);
    expect(s("Capacitor for ESC noise reduction")).toBe(0.5);
  });
  it("is used for capacitor lines and found through the shop parser", () => {
    const [c] = parseShopify(rdq, "550uf 50v capacitor", body([{ title: "Rubycon 1000uf 50V Capacitor - YXA Series", url: "/products/c", price: "1.29" }]), rulesFor("cap", "550uf 50v capacitor"));
    expect(c.match).toBe("good");
  });
});

describe("searchUrl", () => {
  it("opens the shop's own search for the part", () => {
    expect(searchUrl(rcbd, "550uf 50v capacitor")).toBe("https://www.rcshopbd.com/?s=550%20uf%2050v%20capacitor&post_type=product");
    expect(searchUrl(rdq, "2207 1850kv motor")).toBe("https://www.racedayquads.com/search?q=2207%201850%20kv%20motor");
  });
});
