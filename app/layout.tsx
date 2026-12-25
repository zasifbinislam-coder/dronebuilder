import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

export const metadata: Metadata = { title: "Drone builder (name not decided)", description: "Enter one size, get a full drone build: frame, motors, power, flight controller and tune." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body><a className="skip" href="#main">Skip to content</a><Nav />{children}</body></html>);
}
