import coeffs from "../data/prop-coeffs.json";

/**
 * Full-throttle thrust and current from static propeller coefficients (UIUC Propeller Database) and a simple motor model.
 *
 * Validated against the published bench tests only for 5 inch FPV props (6 tests, see propThrust.test.ts): about +-20% thrust,
 * current 15-35% high. It over-predicts large carbon props by 50-80%, and 6-10 inch props have no published test to check it
 * against, so the builder shows it only up to PHYSICS_MAX_D.
 * Prop pitch is not used: in the measured data static Ct and Cp do not follow pitch/diameter (R squared about 0.02).
 */
export const PHYSICS_MAX_D = 5.5; // the published tests that can check it are 4.9 and 5.1 inch props, so it is not offered above that
const RHO = 1.225;                 // air density, kg/m3 (ISA sea level)
const VCELL = 3.7;                 // nominal volts per cell; sag and a fresh pack at 4.2 V both move the result
const NO_LOAD_A = 1.0;             // no-load current, A

type Grid = { D: number; ct: number; cp: number }[];
const GRID = (coeffs as unknown as { grid: Grid }).grid;

/** Static Ct and Cp for a prop of diameter D inches: interpolated in log(D) between measured sizes, clamped at the ends. */
export function staticCoeffs(D: number): { ct: number; cp: number } {
  if (D <= GRID[0].D) return { ct: GRID[0].ct, cp: GRID[0].cp };
  const last = GRID[GRID.length - 1];
  if (D >= last.D) return { ct: last.ct, cp: last.cp };
  const i = GRID.findIndex((g) => g.D >= D);
  const a = GRID[i - 1], b = GRID[i], t = Math.log(D / a.D) / Math.log(b.D / a.D);
  return { ct: a.ct + (b.ct - a.ct) * t, cp: a.cp + (b.cp - a.cp) * t };
}

export type FullThrottle = { thrustG: number; amps: number; rpm: number };

/** Solves the motor against the prop load: back-EMF and winding resistance give the current, torque balance gives the RPM. rm is in ohms. */
export function predictFullThrottle(i: { S: number; kv: number; D: number; rm: number }): FullThrottle {
  if (!(i.S > 0 && i.kv > 0 && i.D > 0 && i.rm > 0)) return { thrustG: 0, amps: 0, rpm: 0 };
  const { ct, cp } = staticCoeffs(i.D), D = i.D * 0.0254, V = VCELL * i.S;
  const Kt = 60 / (2 * Math.PI * i.kv);              // N·m per A, and V per rad/s
  const current = (w: number) => (V - w * Kt) / i.rm;
  let lo = 0, hi = (V / Kt);                         // angular speed, rad/s: 0 to no-load
  for (let k = 0; k < 80; k++) {
    const w = (lo + hi) / 2, n = w / (2 * Math.PI);
    const propTorque = (cp * RHO * n * n * D ** 5) / (2 * Math.PI);
    if (Kt * (current(w) - NO_LOAD_A) > propTorque) lo = w; else hi = w;
  }
  const w = (lo + hi) / 2, n = w / (2 * Math.PI);
  return { thrustG: ((ct * RHO * n * n * D ** 4) / 9.81) * 1000, amps: current(w), rpm: n * 60 };
}
