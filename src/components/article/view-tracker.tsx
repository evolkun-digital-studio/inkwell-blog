"use client";

import { useEffect } from "react";

/** Records one view per browser session for a story. Renders nothing. */
export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const key = `playsphereworld:viewed:${postId}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* private mode: count anyway */ }
    fetch(`/api/posts/${postId}/view`, { method: "POST", keepalive: true }).catch(() => {});
  }, [postId]);
  return null;
}
