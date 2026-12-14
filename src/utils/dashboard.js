import { ROLES } from "../constants/roles.js";
import { translateServerMessage } from "./errors.js";

// Roles that can open the dashboard: everybody except the student.
export const DASHBOARD_ROLES = [
  ROLES.ADMIN,
  ROLES.SUPER_USER,
  ROLES.RECTOR,
  ROLES.VICE_RECTOR,
  ROLES.DEAN,
  ROLES.DEPUTY_DEAN,
  ROLES.HEAD_OF_DEPARTMENT,
  ROLES.TEACHER,
];

export const LOW_RATE_THRESHOLD = 70;
export const DASHBOARD_PATH = "/dashboard";

export const canViewDashboard = (role) => DASHBOARD_ROLES.includes(role);

// "YYYY-MM-DD" and a real calendar day (2026-02-30 is not valid).
export function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// URL query string -> {dateFrom, dateTo}. Wrong values are dropped (the server would answer 400).
export function readDateRange(searchParams) {
  const from = searchParams?.get?.("date_from") || "";
  const to = searchParams?.get?.("date_to") || "";
  return { dateFrom: isValidDate(from) ? from : "", dateTo: isValidDate(to) ? to : "" };
}

// Params for api.getDashboard(): empty dates are left out.
export function buildDashboardQuery({ dateFrom, dateTo } = {}) {
  const query = {};
  if (dateFrom) query.date_from = dateFrom;
  if (dateTo) query.date_to = dateTo;
  return query;
}

// The same range as a "?date_from=...&date_to=..." string ("" when there is no range).
export function dashboardSearch(range) {
  const text = new URLSearchParams(buildDashboardQuery(range)).toString();
  return text ? `?${text}` : "";
}

// Returns "" or a translation key suffix of the problem (checked before the request).
export function validateRange({ dateFrom, dateTo } = {}) {
  if (dateFrom && dateTo && dateTo < dateFrom) return "dateOrder";
  return "";
}

// null means "no day is finished yet": show a dash, never 0%.
export function formatRate(rate) {
  if (rate === null || rate === undefined || Number.isNaN(Number(rate))) return "—";
  return `${Math.round(Number(rate) * 10) / 10}%`;
}

export const isLowRate = (rate) =>
  rate !== null && rate !== undefined && Number(rate) < LOW_RATE_THRESHOLD;

// The "waiting for me" card exists only when the API sends a number (0 is a number).
export const hasWaitingCard = (finalReports) =>
  typeof finalReports?.waiting_for_me === "number";

// Link of the "waiting for me" card: the existing list reads ?filter=<final report status>.
export function waitingLink(role) {
  if (role === ROLES.TEACHER) return "/final-reports?filter=pending";
  if (role === ROLES.HEAD_OF_DEPARTMENT) return "/final-reports?filter=signed";
  return null;
}

const TITLE_KEYS = {
  university: "dashboard.title.university",
  faculty: "dashboard.title.faculty",
  department: "dashboard.title.department",
  teacher: "dashboard.title.teacher",
};
export const levelTitleKey = (level) => TITLE_KEYS[level] || TITLE_KEYS.teacher;

const COLUMN_KEYS = {
  faculty: "dashboard.columns.faculty",
  department: "dashboard.columns.department",
  group: "dashboard.columns.group",
};
export const breakdownColumnKey = (by) => COLUMN_KEYS[by] || COLUMN_KEYS.group;

// Client side sort. null values go last in both directions.
export function sortBreakdown(items, key = "name", direction = "asc") {
  const sign = direction === "desc" ? -1 : 1;
  return [...(items || [])].sort((a, b) => {
    const x = a?.[key];
    const y = b?.[key];
    if (x === null || x === undefined) return y === null || y === undefined ? 0 : 1;
    if (y === null || y === undefined) return -1;
    if (typeof x === "string") return sign * x.localeCompare(y, undefined, { numeric: true });
    return sign * (x - y);
  });
}

// ApiError -> what the page shows. 401 is handled by the API client (refresh or logout).
export function describeDashboardError(error) {
  const status = error?.status ?? 0;
  if (status === 403) return { kind: "forbidden", fieldErrors: {} };
  if (status === 400) return { kind: "badRequest", fieldErrors: error.fieldErrors || {} };
  if (status === 0) return { kind: "network", fieldErrors: {} };
  if (status === 401) return { kind: "expired", fieldErrors: {} };
  return { kind: "server", fieldErrors: {} };
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

// Fills missing parts with zeros so the page never crashes on a thin answer.
export function normalizeDashboard(data) {
  const d = data || {};
  const days = d.practice_days || {};
  const by = days.by_status || {};
  const finals = d.final_reports || {};
  const fby = finals.by_status || {};
  const students = d.students || {};
  const today = d.today || {};
  return {
    scope: { level: "teacher", today: "", date_from: null, date_to: null, ...(d.scope || {}) },
    students: {
      total: num(students.total),
      with_practice_days: num(students.with_practice_days),
      without_practice_days: num(students.without_practice_days),
      without_teacher: num(students.without_teacher),
      teachers: num(students.teachers),
    },
    practice_days: {
      total: num(days.total),
      by_status: {
        pending: num(by.pending),
        success: num(by.success),
        no_permission: num(by.no_permission),
        rejected: num(by.rejected),
      },
      report_rate: days.report_rate ?? null,
    },
    today: {
      practice_days: num(today.practice_days),
      in_progress: num(today.in_progress),
      with_report: num(today.with_report),
    },
    reports: { total: num(d.reports?.total), last_7_days: num(d.reports?.last_7_days) },
    final_reports: {
      total: num(finals.total),
      by_status: {
        pending: num(fby.pending),
        signed: num(fby.signed),
        approved: num(fby.approved),
        rejected: num(fby.rejected),
      },
      pdf_failed: num(finals.pdf_failed),
      pdf_generating: num(finals.pdf_generating),
      waiting_for_me: typeof finals.waiting_for_me === "number" ? finals.waiting_for_me : null,
    },
    reports_per_day: Array.isArray(d.reports_per_day) ? d.reports_per_day : [],
    breakdown: {
      by: d.breakdown?.by || "group",
      items: Array.isArray(d.breakdown?.items) ? d.breakdown.items : [],
    },
    attention: Array.isArray(d.attention) ? d.attention : [],
  };
}

// Server field messages are English; known ones are translated by utils/errors.js.
export function translateKey(message, t) {
  return translateServerMessage(message, t) || message;
}

// ---------------------------------------------------------------- chart helpers
export const STATUS_COLORS = {
  no_permission: "#94a3b8",
  pending: "#3b82f6",
  success: "#10b981",
  rejected: "#ef4444",
};
export const FINAL_COLORS = { pending: "#f59e0b", signed: "#3b82f6", approved: "#10b981", rejected: "#ef4444" };

// "2026-06-15" -> "15.06" (plain text change: no time zone conversion)
export function shortDate(date) {
  const m = String(date || "").match(/^\d{4}-(\d{2})-(\d{2})/);
  return m ? `${m[2]}.${m[1]}` : "";
}

// Parts of a donut: fraction of each non-zero value, in the given key order.
export function donutSegments(byStatus, keys) {
  const total = keys.reduce((sum, key) => sum + (Number(byStatus?.[key]) || 0), 0);
  let offset = 0;
  return keys
    .map((key) => ({ key, value: Number(byStatus?.[key]) || 0 }))
    .filter((part) => part.value > 0)
    .map((part) => {
      const fraction = part.value / total;
      const segment = { ...part, fraction, offset };
      offset += fraction;
      return segment;
    });
}

// Bar heights in 0..1. All zeros -> all 0 (no division by zero).
export function barHeights(values) {
  const max = Math.max(0, ...values.map((v) => Number(v) || 0));
  return values.map((v) => (max > 0 ? (Number(v) || 0) / max : 0));
}

// "Needs attention": most missed days first, at most `limit` rows.
export function topAttention(list, limit = 10) {
  return [...(list || [])].sort((a, b) => (b.missed_days || 0) - (a.missed_days || 0)).slice(0, limit);
}

// Extra numbers of the "More numbers" card: [translation key suffix, value]. Zeros are kept.
export function detailItems(data) {
  return [
    ["withPracticeDays", data?.students?.with_practice_days ?? 0],
    ["withoutPracticeDays", data?.students?.without_practice_days ?? 0],
    ["teachers", data?.students?.teachers ?? 0],
    ["reportsTotal", data?.reports?.total ?? 0],
    ["pdfGenerating", data?.final_reports?.pdf_generating ?? 0],
  ];
}
