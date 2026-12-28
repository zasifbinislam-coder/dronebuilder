"use client";
import Form from "next/form";
import { useRef } from "react";

/** A filter form that applies itself: at once for menus and ticks, after a short pause while typing. Still a plain GET form without JavaScript. */
export default function FilterForm({ action, className, children }: { action: string; className?: string; children: React.ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Form action={action} replace scroll={false} className={className} onChange={(e) => {
      const form = e.currentTarget, el = e.target as unknown as HTMLInputElement;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { if (form.isConnected && form.checkValidity()) form.requestSubmit(); }, el.tagName === "SELECT" || el.type === "checkbox" ? 0 : 450);
    }}>{children}</Form>
  );
}
