import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeInput } from "./share";
import type { BuildInput } from "./types";

export interface SavedBuild { id: string; name: string; slug: string; is_public: boolean; updated_at: string; input: BuildInput }

const COLS = "id,name,slug,is_public,mode,value,state,updated_at";
const clean = (name: string) => name.trim().slice(0, 80) || "Untitled build";

export function rowToBuild(r: any): SavedBuild {
  // state is untrusted: validate before the engine ever sees it
  return { id: r.id, name: String(r.name), slug: String(r.slug), is_public: !!r.is_public, updated_at: String(r.updated_at), input: sanitizeInput(r.state) };
}

export async function listBuilds(db: SupabaseClient): Promise<SavedBuild[]> {
  const { data, error } = await db.from("builds").select(COLS).order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(rowToBuild);
}

export async function saveBuild(db: SupabaseClient, name: string, input: BuildInput): Promise<SavedBuild> {
  // user_id is filled in by the database from the session; the client never sends it
  const { data, error } = await db.from("builds").insert({ name: clean(name), mode: input.mode, value: input.val, state: input }).select(COLS).single();
  if (error) throw error;
  return rowToBuild(data);
}

export async function renameBuild(db: SupabaseClient, id: string, name: string) {
  const { error } = await db.from("builds").update({ name: clean(name) }).eq("id", id);
  if (error) throw error;
}
export async function setPublic(db: SupabaseClient, id: string, is_public: boolean) {
  const { error } = await db.from("builds").update({ is_public }).eq("id", id);
  if (error) throw error;
}
export async function deleteBuild(db: SupabaseClient, id: string) {
  const { error } = await db.from("builds").delete().eq("id", id);
  if (error) throw error;
}
export const duplicateBuild = (db: SupabaseClient, b: SavedBuild) => saveBuild(db, `${b.name} (copy)`.slice(0, 80), b.input);

/** Row-level security decides what comes back: your own builds, or public ones. */
export async function getBuildBySlug(db: SupabaseClient, slug: string): Promise<SavedBuild | null> {
  if (!/^[a-z0-9]{6,32}$/.test(slug)) return null;
  const { data, error } = await db.from("builds").select(COLS).eq("slug", slug).maybeSingle();
  if (error || !data) return null;
  return rowToBuild(data);
}

// ---- signed-out visitors: keep the build in the browser, attach it after sign-in
export const PENDING_KEY = "drone.pending-build";
export const LAST_KEY = "drone.last-build";
