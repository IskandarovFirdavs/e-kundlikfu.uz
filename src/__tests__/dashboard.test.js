import { describe, it, expect } from "vitest";
import {
  DASHBOARD_ROLES, canViewDashboard, isValidDate, readDateRange, buildDashboardQuery, dashboardSearch,
  validateRange, formatRate, isLowRate, hasWaitingCard, waitingLink, levelTitleKey, breakdownColumnKey,
  sortBreakdown, describeDashboardError, normalizeDashboard,
} from "../utils/dashboard.js";
import { ApiClient, ApiError } from "../services/api.js";
import { ROLES } from "../constants/roles.js";

describe("dashboard role guard", () => {
  it("lets every role except the student in", () => {
    for (const role of Object.values(ROLES)) {
      expect(canViewDashboard(role)).toBe(role !== ROLES.STUDENT);
    }
    expect(DASHBOARD_ROLES).not.toContain(ROLES.STUDENT);
    expect(canViewDashboard(undefined)).toBe(false);
  });
});

describe("dashboard date filter", () => {
  it("builds the query string and leaves empty dates out", () => {
    expect(buildDashboardQuery({ dateFrom: "2026-06-01", dateTo: "2026-06-15" })).toEqual({ date_from: "2026-06-01", date_to: "2026-06-15" });
    expect(buildDashboardQuery({ dateFrom: "2026-06-01", dateTo: "" })).toEqual({ date_from: "2026-06-01" });
    expect(dashboardSearch({ dateFrom: "2026-06-01", dateTo: "2026-06-15" })).toBe("?date_from=2026-06-01&date_to=2026-06-15");
    expect(dashboardSearch({ dateFrom: "", dateTo: "" })).toBe("");
  });
  it("reads only valid dates from the URL", () => {
    expect(readDateRange(new URLSearchParams("date_from=2026-06-01&date_to=oops"))).toEqual({ dateFrom: "2026-06-01", dateTo: "" });
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("2026-02-28")).toBe(true);
  });
  it("rejects date_to before date_from", () => {
    expect(validateRange({ dateFrom: "2026-06-10", dateTo: "2026-06-01" })).toBe("dateOrder");
    expect(validateRange({ dateFrom: "2026-06-01", dateTo: "2026-06-01" })).toBe("");
    expect(validateRange({ dateFrom: "", dateTo: "2026-06-01" })).toBe("");
  });
  it("sends the right URL to the API", async () => {
    const urls = [];
    const client = new ApiClient({
      baseUrl: "http://api", storage: null, channel: null,
      fetchImpl: async (url) => { urls.push(url); return { ok: true, status: 200, headers: { get: () => null }, text: async () => "{}" }; },
    });
    await client.getDashboard(buildDashboardQuery({ dateFrom: "2026-06-01", dateTo: "2026-06-15" }));
    await client.getDashboard(buildDashboardQuery({}));
    expect(urls).toEqual([
      "http://api/practice/dashboard/?date_from=2026-06-01&date_to=2026-06-15",
      "http://api/practice/dashboard/",
    ]);
  });
});

describe("dashboard values", () => {
  it("shows a dash for a null report rate, not 0%", () => {
    expect(formatRate(null)).toBe("—");
    expect(formatRate(undefined)).toBe("—");
    expect(formatRate(0)).toBe("0%");
    expect(formatRate(88.7)).toBe("88.7%");
    expect(formatRate(100)).toBe("100%");
    expect(isLowRate(null)).toBe(false);
    expect(isLowRate(69.9)).toBe(true);
    expect(isLowRate(70)).toBe(false);
  });
  it("hides the waiting card when waiting_for_me is null", () => {
    expect(hasWaitingCard({ waiting_for_me: null })).toBe(false);
    expect(hasWaitingCard({})).toBe(false);
    expect(hasWaitingCard({ waiting_for_me: 0 })).toBe(true);
    expect(hasWaitingCard({ waiting_for_me: 3 })).toBe(true);
    expect(normalizeDashboard({ final_reports: { waiting_for_me: null } }).final_reports.waiting_for_me).toBeNull();
  });
  it("links the waiting card to the final reports list", () => {
    expect(waitingLink(ROLES.TEACHER)).toBe("/final-reports?filter=pending");
    expect(waitingLink(ROLES.HEAD_OF_DEPARTMENT)).toBe("/final-reports?filter=signed");
    expect(waitingLink(ROLES.ADMIN)).toBeNull();
  });
  it("picks titles and column names by level and breakdown", () => {
    expect(levelTitleKey("university")).toBe("dashboard.title.university");
    expect(levelTitleKey("teacher")).toBe("dashboard.title.teacher");
    expect(breakdownColumnKey("faculty")).toBe("dashboard.columns.faculty");
    expect(breakdownColumnKey("group")).toBe("dashboard.columns.group");
  });
  it("sorts the breakdown with null rates last", () => {
    const items = [{ name: "B", report_rate: null }, { name: "A", report_rate: 50 }, { name: "C", report_rate: 90 }];
    expect(sortBreakdown(items, "report_rate", "asc").map((i) => i.name)).toEqual(["A", "C", "B"]);
    expect(sortBreakdown(items, "report_rate", "desc").map((i) => i.name)).toEqual(["C", "A", "B"]);
    expect(sortBreakdown(items, "name").map((i) => i.name)).toEqual(["A", "B", "C"]);
  });
  it("copes with empty data", () => {
    const d = normalizeDashboard(null);
    expect(d.students.total).toBe(0);
    expect(d.practice_days.report_rate).toBeNull();
    expect(d.breakdown.items).toEqual([]);
    expect(d.attention).toEqual([]);
  });
});

describe("dashboard errors", () => {
  it("maps 403, 400 and network errors", () => {
    expect(describeDashboardError(new ApiError("x", { status: 403 })).kind).toBe("forbidden");
    const bad = describeDashboardError(new ApiError("x", { status: 400, data: { date_to: ["date_to must not be before date_from."] } }));
    expect(bad.kind).toBe("badRequest");
    expect(bad.fieldErrors).toEqual({ date_to: ["date_to must not be before date_from."] });
    expect(describeDashboardError(new ApiError("x", { status: 0 })).kind).toBe("network");
    expect(describeDashboardError(new ApiError("x", { status: 500 })).kind).toBe("server");
  });
});

import { shortDate, donutSegments, barHeights, topAttention } from "../utils/dashboard.js";

describe("dashboard chart helpers", () => {
  it("shortens dates without time zone conversion", () => {
    expect(shortDate("2026-06-15")).toBe("15.06");
    expect(shortDate(null)).toBe("");
  });
  it("builds donut parts and skips zeros", () => {
    const parts = donutSegments({ success: 3, rejected: 1, pending: 0 }, ["success", "pending", "rejected"]);
    expect(parts.map((p) => p.key)).toEqual(["success", "rejected"]);
    expect(parts[0].fraction).toBeCloseTo(0.75);
    expect(parts[1].offset).toBeCloseTo(0.75);
    expect(donutSegments({}, ["success"])).toEqual([]);
  });
  it("scales bars and survives all zeros", () => {
    expect(barHeights([0, 5, 10])).toEqual([0, 0.5, 1]);
    expect(barHeights([0, 0])).toEqual([0, 0]);
  });
  it("keeps the 10 students with most missed days", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ student_id: i, missed_days: i }));
    const top = topAttention(list);
    expect(top).toHaveLength(10);
    expect(top[0].missed_days).toBe(11);
    expect(topAttention(null)).toEqual([]);
  });
});

import { detailItems } from "../utils/dashboard.js";

describe("dashboard details", () => {
  it("lists the extra numbers and keeps zeros", () => {
    const items = detailItems(normalizeDashboard({ students: { with_practice_days: 45, without_practice_days: 3, teachers: 6 }, reports: { total: 610 }, final_reports: { pdf_generating: 0 } }));
    expect(items).toEqual([
      ["withPracticeDays", 45], ["withoutPracticeDays", 3], ["teachers", 6], ["reportsTotal", 610], ["pdfGenerating", 0],
    ]);
    expect(detailItems(null).every(([, v]) => v === 0)).toBe(true);
  });
});
