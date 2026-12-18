"use client";
import { defaultChecklist, useTracker, type TrackedItem } from "@/lib/store";

export function SaveToTracker({ item, compact }: { item: Pick<TrackedItem, "id" | "slug" | "kind" | "title" | "closesAt">; compact?: boolean }) {
  const [items, setItems, hydrated] = useTracker();
  const saved = hydrated && items.some((i) => i.id === item.id);
  const toggle = () =>
    setItems((prev) =>
      prev.some((i) => i.id === item.id)
        ? prev.filter((i) => i.id !== item.id)
        : [...prev, { ...item, status: "SAVED", checklist: defaultChecklist(item.kind), savedAt: new Date().toISOString() }],
    );
  return (
    <button type="button" onClick={toggle} aria-pressed={saved} className={compact ? "btn-ghost px-2 py-1" : "btn-secondary"}>
      {saved ? "★ Saved" : "☆ Save to tracker"}
    </button>
  );
}
