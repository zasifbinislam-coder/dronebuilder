import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

const sans = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = { title: "Drone builder (name not decided)", description: "Enter one size, get a full drone build: frame, motors, power, flight controller and tune." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en" className={sans.variable}><body><a className="skip" href="#main">Skip to content</a><Nav />{children}</body></html>);
}
