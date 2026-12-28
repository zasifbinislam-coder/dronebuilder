import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { anonClient } from "@/lib/supabase";
import { getBuildBySlug } from "@/lib/builds";
import { toQuery } from "@/lib/share";
import BuildFacts from "@/components/BuildFacts";
import PageHead from "@/components/PageHead";
import MiniDrone from "@/components/MiniDrone";

// Rendered on the server with the anon key, so Google can index it and row-level security
// still decides: only builds with is_public = true come back. The author is not shown.
export const dynamic = "force-dynamic";

async function load(slug: string) { const db = anonClient(); return db ? getBuildBySlug(db, slug) : null; }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const b = await load((await params).slug);
  return b ? { title: `${b.name}: drone build` } : { title: "Build not found" };
}

export default async function SharedBuild({ params }: { params: Promise<{ slug: string }> }) {
  const b = await load((await params).slug);
  if (!b) notFound();
  const q = toQuery(b.input);
  return (
    <main id="main" className="page">
      <PageHead title={b.name} lead="A shared drone build. Every figure is an estimate.">
      <div className="share">
        <div className="big-mini"><MiniDrone input={b.input} label={`${b.name} top view`} /></div>
        <div><BuildFacts input={b.input} /><p><Link className="primary linklike" href={q ? `/?${q}` : "/"}>Open in the builder</Link></p></div>
      </div>
      </PageHead>
    </main>
  );
}
