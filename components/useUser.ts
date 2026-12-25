"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

/** undefined = still checking, null = signed out (or Supabase not configured). */
export function useUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const db = getSupabase();
    if (!db) { setUser(null); return; }
    db.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return user;
}
