"use client";
import { useEffect, useId, useRef, useState } from "react";
import { pickPatch } from "@/lib/motorPick";
import type { SpecRow } from "@/lib/motorSpecs";
import type { BuildInput } from "@/lib/types";

const cellText = (s: SpecRow["s"]) => (s ? (s[0] === s[1] ? `${s[0]}S` : `${s[0]}-${s[1]}S`) : null);
const detail = (r: SpecRow) => [`${r.kv} KV`, r.st, cellText(r.s), r.g != null ? `${r.g} g` : null].filter(Boolean).join(" · ");

/** Search the maker-published motor specs and set the build's KV and motor weight from the chosen motor. */
export default function MotorPicker({ currentS, set }: { currentS: number; set: (p: Partial<BuildInput>) => void }) {
  const id = useId(), listId = `${id}-list`;
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SpecRow[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [done, setDone] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const ctl = new AbortController();
    setState("loading");
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/motor-specs?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal });
        if (!r.ok) throw new Error(String(r.status));
        setItems(((await r.json()) as { items: SpecRow[] }).items);
        setState("idle"); setActive(-1);
      } catch (e) { if ((e as Error).name !== "AbortError") setState("error"); }
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q, open]);

  useEffect(() => {
    const out = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", out);
    return () => document.removeEventListener("mousedown", out);
  }, []);

  const choose = (r: SpecRow) => {
    const { patch, message } = pickPatch(r, currentS);
    set(patch); setDone(`${r.m} ${r.n}: ${message}`); setQ(`${r.m} ${r.n}`); setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" && open && active >= 0 && items[active]) { e.preventDefault(); choose(items[active]); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="field wide picker" ref={box}>
      <label htmlFor={id}>Search a motor <span className="hint">(maker datasheet values, not measured)</span></label>
      <input id={id} type="search" role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        autoComplete="off" maxLength={60} placeholder="e.g. xing 2207, gr1404, 1750kv" value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
      {open && (
        <ul id={listId} role="listbox" className="picker-list" aria-label="Matching motors">
          {items.map((r, i) => (
            <li key={`${r.m}|${r.n}|${r.kv}|${i}`} id={`${id}-o${i}`} role="option" aria-selected={i === active} className={i === active ? "on" : undefined}
              onMouseDown={(e) => { e.preventDefault(); choose(r); }} onMouseEnter={() => setActive(i)}>
              <b>{r.n}</b> <small>{r.m}</small><span>{detail(r)}</span>
            </li>))}
          {state === "idle" && items.length === 0 && <li className="none" role="presentation">No motor with a published KV matches.</li>}
          {state === "error" && <li className="none" role="presentation">Could not load motors. Try again.</li>}
        </ul>)}
      <p className="note" role="status" style={{ margin: "4px 0 0" }}>{done}</p>
    </div>
  );
}
