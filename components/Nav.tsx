import Link from "next/link";
import NavLinks from "./NavLinks";
import NavAccount from "./NavAccount";
export default function Nav() {
  return (
    <header className="nav">
      <Link href="/" className="brand">Drone builder <span>(name not decided)</span></Link>
      <nav aria-label="Main">
        <NavLinks />
        <NavAccount />
      </nav>
    </header>
  );
}
