"use client";
import { useState } from "react";

/** "Report incorrect information" on every page (design doc §2.6). */
export function ReportIssue({ targetId }: { targetId: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await fetch("/api/v1/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ targetId, message }) });
    if (res.ok) setState("sent");
    else {
      setError((await res.json().catch(() => ({}))).error ?? "Could not send");
      setState("error");
    }
  }

  if (state === "sent") return <p className="text-sm text-emerald-700">Thanks. An editor will review your report.</p>;
  if (!open) return <button type="button" className="text-sm text-slate-500 underline hover:text-slate-800" onClick={() => setOpen(true)}>Report incorrect information</button>;
  return (
    <form onSubmit={send} className="space-y-2">
      <label htmlFor={`report-${targetId}`} className="label">What is wrong or out of date?</label>
      <textarea id={`report-${targetId}`} className="input min-h-20" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required minLength={5} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={state === "sending"}>Send report</button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {state === "error" && <p className="text-sm text-rose-700">{error}</p>}
    </form>
  );
}
