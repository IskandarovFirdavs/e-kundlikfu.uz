import { useEffect, useRef } from "react";

// Calls `callback` every `delay` ms while `active` is true (paused when the tab is hidden).
export default function usePolling(callback, delay, active) {
  const saved = useRef(callback);
  useEffect(() => {
    saved.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!active || !delay) return undefined;
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState !== "hidden") {
        saved.current();
      }
    }, delay);
    return () => clearInterval(id);
  }, [delay, active]);
}
