import type { BuildResult } from "./types";

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Plain-text parts list for a build. Pure, so it is unit-tested. */
export function partsList(name: string, R: BuildResult & Record<string, any>): string {
  const L: string[] = [];
  L.push(`${name}`, "=".repeat(Math.max(name.length, 8)), "");
  L.push(`Frame:        ${R.N} arms, wheelbase about ${Math.round(R.W)} mm`);
  L.push(`Props:        ${R.D}" x ${R.N}, ${R.bl} blades, pitch ${R.pitch}`);
  L.push(`Motors:       ${R.N} x ${R.stat}, ${R.kv} KV (peak ${r1(R.Imax)} A each)`);
  L.push(`ESC:          ${R.esc} A continuous, rated for ${R.S}S or more`);
  L.push(`Battery:      ${R.bat}, ${R.C}C or more`);
  L.push(`Connector:    ${R.conn}`);
  L.push(`Wire:         ${R.awgB} AWG battery lead, ${R.awgM} AWG motor / arm`);
  L.push(`Capacitor:    ${R.capV} V low-ESR, ${R.capU} uF`);
  L.push(`Power:        ${R.pdb}; BEC ${R.bec}`);
  L.push(`Flight ctrl:  ${R.fc}`);
  L.push(`Firmware:     ${R.fwName}`);
  L.push("", `Estimated weight ${Math.round(R.AUW)} g, thrust-to-weight ${r1(R.TWR)}:1,`);
  L.push(`hover ${Math.round(R.Ph)} W / ${r1(R.Ih)} A, about ${r1(R.ft)} min hovering.`);
  L.push("", "All figures are estimates from published pairings and builder rules, not measurements of your parts.");
  return L.join("\n") + "\n";
}

export function download(filename: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const safeName = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "build";
