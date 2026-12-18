"use client";
/**
 * Browser storage for the profile and tracker. Until Supabase Auth is wired,
 * a student's data lives only on their device; nothing is sent to the server
 * except in the request that needs it.
 */
import { useCallback, useSyncExternalStore } from "react";
import { emptyProfile, type StudentProfile } from "@sw/eligibility";

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function read<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value: T = fallback;
  try {
    value = raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    /* corrupted entry: fall back */
  }
  cache.set(key, { raw, value });
  return value;
}

function write<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
  listeners.forEach((l) => l());
}

function useStored<T>(key: string, fallback: T): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const value = useSyncExternalStore(subscribe, () => read(key, fallback), () => fallback);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, fallback);
      write(key, typeof next === "function" ? (next as (p: T) => T)(prev) : next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set, hydrated];
}

const EMPTY = emptyProfile();

export function useProfile() {
  return useStored<StudentProfile>("sw.profile.v1", EMPTY);
}

export function hasProfileData(p: StudentProfile): boolean {
  return Boolean(p.targetLevel || p.academicRecords.length || p.examResults.length || p.residenceCountry);
}

export type TrackerStatus = "SAVED" | "PREPARING" | "APPLIED" | "AWARDED" | "NOT_SELECTED";

export interface TrackedItem {
  id: string;
  slug: string;
  kind: "SCHOLARSHIP" | "LOAN" | "PROGRAM";
  title: string;
  closesAt?: { at: string; zone: string } | null;
  status: TrackerStatus;
  checklist: Array<{ label: string; done: boolean }>;
  savedAt: string;
}

const NO_ITEMS: TrackedItem[] = [];

export function useTracker() {
  return useStored<TrackedItem[]>("sw.tracker.v1", NO_ITEMS);
}

export function defaultChecklist(kind: TrackedItem["kind"]): TrackedItem["checklist"] {
  const common = ["Marksheets / transcripts", "ID proof"];
  const extra =
    kind === "LOAN"
      ? ["Admission letter", "Fee structure", "Co-borrower income proof", "Collateral documents (if needed)"]
      : kind === "PROGRAM"
        ? ["Entrance exam scorecard", "Statement of purpose", "Recommendation letters"]
        : ["Income certificate (if need-based)", "Domicile / category certificate (if asked)", "Bank account details"];
  return [...common, ...extra].map((label) => ({ label, done: false }));
}
