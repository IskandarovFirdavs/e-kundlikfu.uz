import { useEffect, useRef } from "react";

// Reloads data when the user comes back to the tab (statuses change with time).
export default function useRefreshOnFocus(callback, minGapMs = 15000) {
  const saved = useRef(callback);
  const last = useRef(0);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);

  useEffect(() => {
    last.current = Date.now();
    const run = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - last.current < minGapMs) return;
      last.current = Date.now();
      saved.current();
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [minGapMs]);
}
