import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";
import { buildDashboardQuery, describeDashboardError, normalizeDashboard } from "../utils/dashboard.js";

// Loads GET /practice/dashboard/ once per date range. No polling: call refresh() by hand.
// The data holds student names, so it lives only in memory (never in localStorage).
export default function useDashboard({ dateFrom, dateTo }) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api
      .getDashboard(buildDashboardQuery({ dateFrom, dateTo }), { signal: controller.signal })
      .then((raw) => {
        if (active) setState({ data: normalizeDashboard(raw), loading: false, error: null });
      })
      .catch((error) => {
        if (!active || error?.name === "AbortError") return;
        setState((prev) => ({ data: prev.data, loading: false, error: describeDashboardError(error) }));
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [dateFrom, dateTo, tick]);

  // "loading" is true from the first render and after every change of range or refresh().
  const [lastKey, setLastKey] = useState(`${dateFrom}|${dateTo}|0`);
  const key = `${dateFrom}|${dateTo}|${tick}`;
  if (key !== lastKey) {
    setLastKey(key);
    setState((prev) => ({ ...prev, loading: true, error: null }));
  }

  return { ...state, refresh };
}
