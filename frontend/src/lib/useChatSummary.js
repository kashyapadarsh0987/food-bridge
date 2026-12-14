import { useCallback, useEffect, useState } from "react";
import api from "../api";

// Unread chat messages for the signed-in donor or NGO, refreshed every 30 seconds.
export default function useChatSummary(enabled = true) {
  const [summary, setSummary] = useState({ total: 0, byRequest: {} });

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const { data } = await api.get("/chat/summary");
      setSummary(data || { total: 0, byRequest: {} });
    } catch {
      // Not critical: unread counts just won't show.
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30000);
    return () => clearInterval(id);
  }, [enabled, refresh]);

  return { ...summary, refresh };
}
