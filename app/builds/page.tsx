"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/components/useUser";
import { getSupabase } from "@/lib/supabase";
import { PENDING_KEY, deleteBuild, duplicateBuild, listBuilds, renameBuild, saveBuild, setPublic, type SavedBuild } from "@/lib/builds";
import { sanitizeInput, toQuery } from "@/lib/share";

export default function MyBuilds() {
  const user = useUser(); const router = useRouter(); const db = getSupabase();
  const [rows, setRows] = useState<SavedBuild[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!db) return;
    try {
      // a build made while signed out is attached to the account now
      const pending = localStorage.getItem(PENDING_KEY);
      if (pending) {
        localStorage.removeItem(PENDING_KEY);   // removed first so a second run of this effect cannot save it twice
        let p: { name?: string; input?: unknown } | null = null;
        try { p = JSON.parse(pending); } catch {}   // unreadable: drop it, or every visit would fail on it
        if (p) {
          try { await saveBuild(db, p.name || "My build", sanitizeInput(p.input)); }
          catch (e) { localStorage.setItem(PENDING_KEY, pending); throw e; }   // keep it for the next visit if saving failed
        }
      }
      setRows(await listBuilds(db));
    } catch (e: any) { setErr(e?.message ?? "Could not load your builds."); }
  }, [db]);

  useEffect(() => { if (user === null) router.replace("/login"); else if (user) load(); }, [user, router, load]);

  const act = (fn: () => Promise<unknown>) => async () => { try { setErr(null); await fn(); await load(); } catch (e: any) { setErr(e?.message ?? "Failed."); } };
  if (!user || !db) return <main id="main" className="page"><p className="lead">Loading…</p></main>;

  const link = (b: SavedBuild) => `${window.location.origin}/b/${b.slug}`;
  const togglePick = (slug: string) => setPick((p) => p.includes(slug) ? p.filter((x) => x !== slug) : [...p, slug].slice(-2));

  return (
    <main id="main" className="page">
      <h1>My builds</h1>
      {err && <div className="warn" role="alert">{err}</div>}
      {rows && rows.length === 0 && <p className="lead">Nothing saved yet. Make a build and press Save.</p>}
      {pick.length === 2 && <p><Link className="primary linklike" href={`/compare?a=${pick[0]}&b=${pick[1]}`}>Compare the 2 selected</Link></p>}
      <ul className="builds">
        {rows?.map((b) => (
          <li key={b.id}>
            <label className="pickbox"><input type="checkbox" checked={pick.includes(b.slug)} onChange={() => togglePick(b.slug)} aria-label={`Select ${b.name} to compare`} /></label>
            <div className="bn">
              <Link href={`/?${toQuery(b.input)}`}><b>{b.name}</b></Link>
              <small>{new Date(b.updated_at).toLocaleDateString()} · {b.is_public ? "public link on" : "private"}</small>
            </div>
            <div className="ba">
              <button type="button" onClick={act(async () => { const n = prompt("New name", b.name); if (n) await renameBuild(db, b.id, n); })}>Rename</button>
              <button type="button" onClick={act(() => duplicateBuild(db, b))}>Duplicate</button>
              <button type="button" aria-pressed={b.is_public} onClick={act(() => setPublic(db, b.id, !b.is_public))}>{b.is_public ? "Make private" : "Share"}</button>
              {b.is_public && <button type="button" onClick={() => navigator.clipboard?.writeText(link(b))}>Copy link</button>}
              <button type="button" onClick={act(async () => { if (confirm(`Delete "${b.name}"?`)) await deleteBuild(db, b.id); })}>Delete</button>
            </div>
          </li>))}
      </ul>
    </main>
  );
}
