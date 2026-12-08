"use client";

import { useSyncExternalStore } from "react";
import { renameLocalKey } from "./local-storage-rename";

/** Saved stories live in this browser only: localStorage "playsphereworld_saved" = array of post ids (newest first). */
const KEY = "playsphereworld_saved";
const LEGACY_KEY = "inkwell_saved";
const EVENT = "playsphereworld:saved";
const MAX = 200;
const EMPTY: string[] = [];

let cacheRaw: string | null = null;
let cacheVal: string[] = EMPTY;

function snapshot(): string[] {
  renameLocalKey(LEGACY_KEY, KEY);
  let raw = "[]";
  try { raw = localStorage.getItem(KEY) ?? "[]"; } catch { /* storage blocked */ }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    try {
      const v: unknown = JSON.parse(raw);
      cacheVal = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : EMPTY;
    } catch { cacheVal = EMPTY; }
  }
  return cacheVal;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb); // other tabs
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

function write(ids: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX))); } catch { /* storage full / blocked */ }
  window.dispatchEvent(new Event(EVENT));
}

export const useSavedIds = () => useSyncExternalStore(subscribe, snapshot, () => EMPTY);
export const useIsSaved = (id: string) => useSavedIds().includes(id);

/** Toggles a post and returns the new saved state. */
export function toggleSaved(id: string): boolean {
  const ids = snapshot();
  const has = ids.includes(id);
  write(has ? ids.filter((x) => x !== id) : [id, ...ids]);
  return !has;
}

export function removeSaved(ids: string[]) {
  write(snapshot().filter((x) => !ids.includes(x)));
}
