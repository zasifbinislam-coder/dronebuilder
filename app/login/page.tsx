"use client";
import { useEffect, useState } from "react";
import PageHead from "@/components/PageHead";
import LastBuild from "@/components/LastBuild";
import { getSupabase, hasSupabase } from "@/lib/supabase";

type View = "in" | "up" | "reset" | "newpw";
const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";

export default function Login() {
  const [view, setView] = useState<View>("in");
  const [email, setEmail] = useState(""), [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const db = getSupabase();

  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setView("newpw"); });
    return () => sub?.data.subscription.unsubscribe();
  }, [db]);

  if (!hasSupabase || !db) return (<main id="main" className="page"><PageHead title="Sign in" /><div className="wrap prose"><p>Accounts are not set up on this copy of the site yet. You can still use everything; saving builds needs an account.</p></div></main>);

  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const origin = window.location.origin;
      if (view === "in") {
        const { error } = await db.auth.signInWithPassword({ email, password: pw });
        if (error) throw error; window.location.href = "/builds";
      } else if (view === "up") {
        const { data, error } = await db.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${origin}/builds` } });
        if (error) throw error;
        if (data.session) window.location.href = "/builds"; else setMsg({ ok: true, t: "Check your email and click the confirmation link." });
      } else if (view === "reset") {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/login` });
        if (error) throw error; setMsg({ ok: true, t: "If that address has an account, a reset link is on its way." });
      } else {
        const { error } = await db.auth.updateUser({ password: pw });
        if (error) throw error; window.location.href = "/builds";
      }
    } catch (err: any) { setMsg({ ok: false, t: err?.message ?? "Something went wrong." }); }
    finally { setBusy(false); }
  };
  const title = { in: "Sign in", up: "Create account", reset: "Reset password", newpw: "Choose a new password" }[view];
  return (
    <main id="main" className="page"><PageHead title={title} lead="An account keeps your builds. If you pressed Save, that build is stored as soon as you are in."><div className="signin"><div>
      <form onSubmit={go} className="form">
        {view !== "newpw" && (<div><label htmlFor="em">Email</label><input id="em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>)}
        {view !== "reset" && (<div><label htmlFor="pw">{view === "newpw" ? "New password" : "Password"}</label>
          <input id="pw" type="password" required minLength={8} autoComplete={view === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} /></div>)}
        <button className="primary" type="submit" disabled={busy}>{title}</button>
        {msg && <div className={msg.ok ? "okmsg" : "warn"} role="status">{msg.t}</div>}
      </form>
      {GOOGLE && view !== "newpw" && (
        <button type="button" className="secondary" style={{ marginTop: 12 }}
          onClick={() => db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/builds` } })}>Continue with Google</button>)}
      <p className="note">
        {view !== "in" && <><button type="button" className="linkbtn" onClick={() => setView("in")}>Sign in</button>{" · "}</>}
        {view !== "up" && <><button type="button" className="linkbtn" onClick={() => setView("up")}>Create account</button>{" · "}</>}
        {view !== "reset" && <button type="button" className="linkbtn" onClick={() => setView("reset")}>Forgot password</button>}
      </p>
      </div><LastBuild /></div></PageHead>
    </main>
  );
}
