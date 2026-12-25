import Link from "next/link";
import NavAccount from "./NavAccount";
export default function Nav() {
  return (
    <header className="nav">
      <Link href="/" className="brand">Drone builder <span>(name not decided)</span></Link>
      <nav aria-label="Main">
        <Link href="/">Builder</Link>
        <Link href="/presets">Presets</Link>
        <Link href="/motors">Motors</Link>
        <Link href="/catalog">Catalog</Link>
        <Link href="/how-it-works">How it works</Link>
        <NavAccount />
      </nav>
    </header>
  );
}
