"use client";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { fetchMotors } from "@/lib/motorsLive";
import { MDB, type MotorTest } from "@/lib/motors";

export interface MotorFeed { motors: MotorTest[]; source: "live" | "bundled"; updatedAt: Date | null }

/**
 * Motor test data. Starts with the copy shipped in the app so the page works offline, then replaces it with the
 * database copy, and refreshes when the tab regains focus or a row changes. A failed or empty fetch keeps the bundled copy.
 */
export function useMotors(): MotorFeed {
  const [feed, setFeed] = useState<MotorFeed>({ motors: MDB, source: "bundled", updatedAt: null });
  useEffect(() => {
    const db = getSupabase();
    if (!db) return;
    let dead = false;
    const load = () => fetchMotors(db).then((m) => { if (!dead && m.length) setFeed({ motors: m, source: "live", updatedAt: new Date() }); }).catch(() => {});
    load();
    const ch = db.channel("motor-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "motor_tests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "motors" }, load)
      .subscribe();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => { dead = true; window.removeEventListener("focus", onFocus); db.removeChannel(ch); };
  }, []);
  return feed;
}
