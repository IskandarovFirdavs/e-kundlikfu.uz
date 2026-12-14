import { practiceDateTime } from "./time.js";

// Practice day statuses, computed by the server from the current time.
// "rejected" here means a MISSED day, not a rejected final report.
export const DAY_STATUS = {
  no_permission: { badge: "#6b7280", text: "#f3f4f6", labelKey: "dayStatus.no_permission" },
  pending: { badge: "#f59e0b", text: "#fef3c7", labelKey: "dayStatus.pending" },
  success: { badge: "#10b981", text: "#d1fae5", labelKey: "dayStatus.success" },
  rejected: { badge: "#ef4444", text: "#ffffff", labelKey: "dayStatus.rejected" },
};

export function dayStatusMeta(status) {
  return DAY_STATUS[status] || DAY_STATUS.no_permission;
}

export function sortPracticeDays(days) {
  return [...(Array.isArray(days) ? days : [])].sort((a, b) => {
    const byDate = String(a.date || "").localeCompare(String(b.date || ""));
    if (byDate !== 0) return byDate;
    return String(a.start_time || "").localeCompare(String(b.start_time || ""));
  });
}

export function practiceProgress(days) {
  const list = Array.isArray(days) ? days : [];
  const count = (status) => list.filter((d) => d.status === status).length;
  return {
    total: list.length,
    done: count("success"),
    missed: count("rejected"),
    open: count("pending"),
    upcoming: count("no_permission"),
  };
}

// The day to show in "Today": the one that is open now, else the next one that has not started.
export function pickFocusDay(days, now = new Date()) {
  const sorted = sortPracticeDays(days);
  const open = sorted.find((d) => d.status === "pending");
  if (open) return open;
  const running = sorted.find((d) => {
    const start = practiceDateTime(d.date, d.start_time);
    const end = practiceDateTime(d.date, d.end_time);
    return start && end && start <= now && now <= end;
  });
  if (running) return running;
  return (
    sorted.find((d) => {
      const start = practiceDateTime(d.date, d.start_time);
      return start && start > now;
    }) || null
  );
}

// Milliseconds until the next start/end time of the given days (the status changes then).
export function msUntilNextStatusChange(days, now = new Date()) {
  let best = null;
  (Array.isArray(days) ? days : []).forEach((d) => {
    [practiceDateTime(d.date, d.start_time), practiceDateTime(d.date, d.end_time)].forEach((moment) => {
      if (!moment) return;
      const diff = moment.getTime() - now.getTime();
      if (diff > 0 && (best === null || diff < best)) best = diff;
    });
  });
  return best;
}

export function fullName(person) {
  if (!person) return "—";
  if (person.full_name) return person.full_name;
  const name = `${person.last_name || ""} ${person.first_name || ""}`.trim();
  return name || person.username || "—";
}
