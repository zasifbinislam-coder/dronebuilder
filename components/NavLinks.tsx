"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Builder"], ["/presets", "Presets"], ["/motors", "Motors"], ["/catalog", "Catalog"], ["/how-it-works", "How it works"]];
export default function NavLinks() {
  const path = usePathname();
  return <>{LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>)}</>;
}
