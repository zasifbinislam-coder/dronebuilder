import propData from "@/data/prop-static.json";
import { xi } from "@/lib/engine";
import { DIAMETER_BINS, summarizeByDiameter, type PropStatic } from "@/lib/propData";

export const metadata = { title: "How it works" };

const data = propData as unknown as { citation: string; source: string; items: PropStatic[] };
const bins = summarizeByDiameter(data.items, DIAMETER_BINS);

export default function How() {
  return (
    <main id="main" className="page prose">
      <h1>How it works</h1>
      <p className="lead">One number (usually the prop size) goes through a chain of rules. Everything below says what is a rule from published sources and what is an estimate.</p>

      <h2>The chain</h2>
      <ol>
        <li><b>Wheelbase.</b> Prop diameter / sin(180 / arms), plus a margin so neighbouring props do not touch. Quads and small props use typical frame sizes.</li>
        <li><b>Prop pitch and blades.</b> Chosen by use (racing, freestyle, long range, lift), not by size alone.</li>
        <li><b>KV.</b> A tip-speed limit turns prop size and cell count into a KV. You get three options: efficient, balanced, punchy.</li>
        <li><b>Cells.</b> Default cell count by prop size; you can override it.</li>
        <li><b>Weight and thrust.</b> A class weight (or your own), and a thrust-to-weight target per use.</li>
        <li><b>Current.</b> Hover and peak current from thrust and voltage.</li>
        <li><b>ESC, battery, connector, wire, capacitor.</b> A 1.25x margin on peak current, rounded up to a standard size.</li>
        <li><b>Flight controller and firmware.</b> The split is at 10 inches: Betaflight or INAV below, ArduPilot or PX4 above.</li>
        <li><b>Tune.</b> Starting gains and filters per firmware version, as a CLI or parameter block you paste in.</li>
      </ol>

      <h2>Measured, published and estimated</h2>
      <ul>
        <li><b>Published:</b> motor thrust tests (see <a href="/motors">Motors</a>), typical frame sizes, manufacturer ESC and motor pairings, firmware default gains.</li>
        <li><b>Estimated:</b> thrust, hover power and flight time use momentum theory with efficiency fitted to the research data. Real flying is shorter than hovering.</li>
        <li><b>Starting points only:</b> heavy-lift PID values. Run AutoTune and check your own motor&apos;s thrust table before the first flight.</li>
      </ul>

      <h2>Checked against measured propeller data</h2>
      <p>Hover power is the ideal power divided by an efficiency that covers the prop, the motor and the ESC together. The University of Illinois measured the prop part in a lab ({data.items.length} props, static thrust and power). The table compares that measured prop figure of merit with the calculator&apos;s overall efficiency. What is left over is the motor and ESC efficiency the calculator assumes, which should be roughly 0.6 to 0.9.</p>
      <div className="tablewrap">
        <table className="lib" style={{ minWidth: 0 }}>
          <thead><tr><th>Prop size</th><th>Props measured</th><th>Measured prop figure of merit (middle half)</th><th>Calculator overall efficiency</th><th>Implied motor and ESC</th></tr></thead>
          <tbody>
            {bins.map((b) => { const e = xi((b.lo + b.hi) / 2); return (
              <tr key={b.lo}><td>{b.lo} to {b.hi}&quot;</td><td>{b.n}</td><td>{b.p25.toFixed(2)} to {b.p75.toFixed(2)} (median {b.median.toFixed(2)})</td><td>{e.toFixed(2)}</td><td>{(e / b.median).toFixed(2)}</td></tr>); })}
          </tbody>
        </table>
      </div>
      <p className="note">These are zero-airspeed lab values for mostly APC and similar hobby props, so a real build can differ. Source: {data.citation} <a href={data.source} target="_blank" rel="noopener noreferrer">propDB</a>.</p>

      <h2>What is not a measurement of your parts</h2>
      <p>Every size, KV and current figure is an estimate from published pairings and builder rules. A value you set yourself is marked with a pin and a yellow tag; everything else shows a short &quot;why&quot; on hover.</p>
    </main>
  );
}
