"use client";
import Link from "next/link";
import { useUser } from "./useUser";
import { getSupabase, hasSupabase } from "@/lib/supabase";

export default function NavAccount() {
  const user = useUser();
  if (!hasSupabase || user === undefined) return null;
  if (!user) return <Link href="/login">Sign in</Link>;
  return (<><Link href="/builds">My builds</Link>
    <button type="button" className="linkbtn" onClick={async () => { await getSupabase()?.auth.signOut(); window.location.href = "/"; }}>Sign out</button></>);
}
