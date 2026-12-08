/**
 * Moves a value saved under a pre-rename localStorage key ("inkwell…") to its new key, once per
 * page load. Never overwrites a value already stored under the new key. Storage errors are ignored.
 */
const done = new Set<string>();

export function renameLocalKey(oldKey: string, newKey: string) {
  if (done.has(oldKey)) return;
  done.add(oldKey);
  try {
    const old = localStorage.getItem(oldKey);
    if (old === null) return;
    if (localStorage.getItem(newKey) === null) localStorage.setItem(newKey, old);
    localStorage.removeItem(oldKey);
  } catch { /* storage blocked or full: keep reading whatever is there */ }
}
