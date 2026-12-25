/**
 * Static (zero airspeed) propeller coefficients derived from the UIUC Propeller Database.
 * Only derived numbers are kept, not the raw files. Cite as requested by the authors:
 * J.B. Brandt, R.W. Deters, G.K. Ananda, O.D. Dantsker and M.S. Selig, UIUC Propeller Database, Vols 1-4,
 * University of Illinois at Urbana-Champaign, https://m-selig.ae.illinois.edu/props/propDB.html
 */
export type PropStatic = { id: string; fam: string; D: number; P: number; ct: number; cp: number; fm: number; rpmMax: number };
export const DIAMETER_BINS: [number, number][] = [[1, 3], [3, 5], [5, 7], [7, 10], [10, 15], [15, 40]];

/** Hover figure of merit from static coefficients: ideal induced power over actual shaft power. */
export function figureOfMerit(ct: number, cp: number): number | null {
  return ct > 0 && cp > 0 ? Math.sqrt(2 / Math.PI) * ct ** 1.5 / cp : null;
}

const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** One `<family>_<D>x<P>_static_<run>.txt` file ("RPM CT CP" columns). Uses the points at or above half the top RPM, where the low-Reynolds-number readings have settled. */
export function parseStaticFile(fileName: string, text: string): PropStatic | null {
  const m = fileName.match(/^([a-z0-9]+)_(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)_static/i);
  if (!m) return null;
  const pts: [number, number, number][] = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    const t = line.trim().split(/\s+/).map(Number);
    if (t.length >= 3 && t.slice(0, 3).every(Number.isFinite)) pts.push([t[0], t[1], t[2]]);
  }
  if (pts.length < 4) return null;
  const rpmMax = Math.max(...pts.map((p) => p[0]));
  const hi = pts.filter((p) => p[0] >= rpmMax / 2 && p[1] > 0 && p[2] > 0);
  if (hi.length < 3) return null;
  const ct = median(hi.map((p) => p[1])), cp = median(hi.map((p) => p[2])), fm = figureOfMerit(ct, cp);
  if (fm == null) return null;
  const D = Number(m[2]), P = Number(m[3]);
  return { id: `${m[1].toLowerCase()}_${m[2]}x${m[3]}`, fam: m[1].toLowerCase(), D, P, ct, cp, fm, rpmMax };
}

export type DiameterSummary = { lo: number; hi: number; n: number; p25: number; median: number; p75: number };
export function summarizeByDiameter(props: PropStatic[], bins: [number, number][]): DiameterSummary[] {
  const out: DiameterSummary[] = [];
  for (const [lo, hi] of bins) {
    const f = props.filter((p) => p.D >= lo && p.D < hi).map((p) => p.fm).sort((a, b) => a - b);
    if (!f.length) continue;
    out.push({ lo, hi, n: f.length, p25: f[Math.floor(f.length / 4)], median: median(f), p75: f[Math.floor((3 * f.length) / 4)] });
  }
  return out;
}
