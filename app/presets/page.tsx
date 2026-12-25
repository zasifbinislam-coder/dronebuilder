import Link from "next/link";
import MiniDrone from "@/components/MiniDrone";
import { PRESETS, presetHref } from "@/lib/presets";

export const metadata = { title: "Presets: real-world drone builds" };

export default function PresetsPage() {
  return (
    <main id="main" className="page">
      <h1>Presets</h1>
      <p className="lead">Six common builds. Each drawing is fitted to its tile, so sizes are not comparable between tiles. Open one to edit it in the builder.</p>
      <ul className="presets">
        {PRESETS.map((p) => (
          <li key={p.id}>
            <Link href={presetHref(p)} className="preset">
              <MiniDrone input={p.input} label={`${p.name} top view`} />
              <div><h2>{p.name}</h2><p>{p.blurb}</p></div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
