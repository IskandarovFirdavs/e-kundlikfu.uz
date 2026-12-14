import { describe, it, expect } from "vitest";
import { parsePoint, toEWKT, toLatLng, distanceMeters, formatDistance } from "../utils/location.js";
import { formatDate, formatTime, formatDateTime, practiceDateTime, todayInTashkent, toTimeInput, formatDuration } from "../utils/time.js";
import { practiceProgress, sortPracticeDays, pickFocusDay, msUntilNextStatusChange, dayStatusMeta } from "../utils/practice.js";
import { canSign, canApprove, canReject, canRegenerate, headSignature, countByStatus, finalReportBlockers } from "../utils/finalReport.js";
import { getErrorMessage, getFieldErrors, translateServerMessage } from "../utils/errors.js";
import { getHomePath } from "../utils/roles.js";
import { ApiError } from "../services/api.js";
import { translate } from "../context/LanguageContext.jsx";

describe("location", () => {
  it("reads EWKT with longitude first", () => {
    expect(parsePoint("SRID=4326;POINT (69.2401 41.2995)")).toEqual({ lat: 41.2995, lng: 69.2401 });
    expect(toLatLng("POINT(69.1 41.2)")).toEqual([41.2, 69.1]);
    expect(parsePoint({ type: "Point", coordinates: [69, 41] })).toEqual({ lat: 41, lng: 69 });
    expect(parsePoint("garbage")).toBeNull();
    expect(parsePoint(null)).toBeNull();
  });
  it("writes EWKT with longitude first", () => {
    expect(toEWKT(41.2995, 69.2401)).toBe("SRID=4326;POINT (69.2401 41.2995)");
    expect(parsePoint(toEWKT(41.123456789, 69.987654321))).toEqual({ lat: 41.123457, lng: 69.987654 });
  });
  it("measures distance", () => {
    const d = distanceMeters({ lat: 41.3, lng: 69.24 }, { lat: 41.3045, lng: 69.24 });
    expect(d).toBeGreaterThan(490);
    expect(d).toBeLessThan(510);
    expect(formatDistance(350.4)).toBe("350 m");
    expect(formatDistance(1530)).toBe("1.5 km");
    expect(formatDistance(null)).toBe("—");
  });
});

describe("time (Tashkent)", () => {
  it("formats dates and times", () => {
    expect(formatDate("2027-06-15")).toBe("15.06.2027");
    expect(formatTime("09:05:00")).toBe("09:05");
    expect(toTimeInput("9:05:00")).toBe("09:05");
    expect(formatDuration(3723000)).toBe("01:02:03");
  });
  it("uses +05:00 whatever the computer time zone is", () => {
    expect(practiceDateTime("2027-06-15", "09:00:00").toISOString()).toBe("2027-06-15T04:00:00.000Z");
    expect(formatDateTime("2027-06-15T04:30:00Z")).toBe("15.06.2027 09:30");
    expect(todayInTashkent(new Date("2027-06-15T20:00:00Z"))).toBe("2027-06-16");
  });
});

describe("practice days", () => {
  const days = [
    { id: 2, date: "2027-06-16", start_time: "09:00:00", end_time: "12:00:00", status: "no_permission" },
    { id: 1, date: "2027-06-15", start_time: "09:00:00", end_time: "12:00:00", status: "success", reports: { id: 9 } },
    { id: 3, date: "2027-06-14", start_time: "09:00:00", end_time: "12:00:00", status: "rejected" },
  ];
  it("sorts and counts", () => {
    expect(sortPracticeDays(days).map((d) => d.id)).toEqual([3, 1, 2]);
    expect(practiceProgress(days)).toEqual({ total: 3, done: 1, missed: 1, open: 0, upcoming: 1 });
    expect(dayStatusMeta("rejected").labelKey).toBe("dayStatus.rejected");
    expect(dayStatusMeta("weird").labelKey).toBe("dayStatus.no_permission");
  });
  it("picks the open day, else the next one", () => {
    const now = new Date("2027-06-15T10:00:00Z");
    expect(pickFocusDay(days, now).id).toBe(2);
    expect(pickFocusDay([...days, { id: 4, date: "2027-06-17", start_time: "09:00", end_time: "10:00", status: "pending" }], now).id).toBe(4);
    expect(pickFocusDay([days[2]], now)).toBeNull();
  });
  it("knows when the status changes next", () => {
    const now = new Date("2027-06-16T03:59:00Z"); // 08:59 Tashkent
    expect(msUntilNextStatusChange(days, now)).toBe(60000);
  });
});

describe("final report rules", () => {
  const teacher = { role: "teacher" };
  const head = { role: "head_of_department" };
  const student = { role: "student" };
  it("follows the workflow", () => {
    expect(canSign({ status: "pending", pdf_status: "ready" }, teacher)).toBe(true);
    expect(canSign({ status: "pending", pdf_status: "generating" }, teacher)).toBe(false);
    expect(canSign({ status: "pending", pdf_status: "ready" }, head)).toBe(false);
    expect(canApprove({ status: "signed", pdf_status: "ready" }, head)).toBe(true);
    expect(canApprove({ status: "pending", pdf_status: "ready" }, head)).toBe(false);
    expect(canReject({ status: "pending" }, head)).toBe(true);
    expect(canReject({ status: "approved" }, head)).toBe(false);
    expect(canRegenerate({ status: "rejected" }, student)).toBe(true);
    expect(canRegenerate({ status: "pending", pdf_status: "failed" }, student)).toBe(true);
    expect(canRegenerate({ status: "pending", pdf_status: "ready" }, student)).toBe(false);
  });
  it("finds the latest head signature and counts", () => {
    const report = {
      signatures: [
        { role: "teacher", signed_at: "2027-01-01T00:00:00Z" },
        { role: "head_of_department", signed_at: "2027-01-02T00:00:00Z", id: "old" },
        { role: "head_of_department", signed_at: "2027-01-05T00:00:00Z", id: "new" },
      ],
    };
    expect(headSignature(report).id).toBe("new");
    expect(countByStatus([{ status: "pending" }, { status: "signed" }, { status: "pending" }])).toEqual({
      all: 3,
      pending: 2,
      signed: 1,
      approved: 0,
      rejected: 0,
    });
  });
  it("lists blockers", () => {
    expect(finalReportBlockers({ attached_teacher: null, practice_days: [] }).map((b) => b.key)).toEqual(["noTeacher", "noDays"]);
    expect(
      finalReportBlockers({ attached_teacher: { id: 1 }, practice_days: [{ status: "pending" }, { status: "success", reports: {} }] }),
    ).toEqual([{ key: "openDays", count: 1 }]);
  });
});

describe("errors", () => {
  const t = (key, vars) => translate("en", key, vars);
  it("translates known server messages", () => {
    expect(translateServerMessage("Incorrect username or password", t)).not.toBe("Incorrect username or password");
    expect(translateServerMessage("Practice is not finished yet: 3 practice day(s) are still open.", t)).toContain("3");
    expect(translateServerMessage("Something new", t)).toBe("Something new");
  });
  it("makes one message for any error", () => {
    expect(getErrorMessage(new ApiError("x", { status: 0 }), t)).toBe(t("errors.network"));
    expect(getErrorMessage(new ApiError("x", { status: 500 }), t)).toBe(t("errors.server"));
    expect(getErrorMessage(new ApiError("x", { status: 429, retryAfter: 600 }), t)).toContain("10");
    expect(getErrorMessage(new ApiError("x", { status: 409, data: {} }), t)).toBe(t("errors.conflict"));
    const fieldError = new ApiError("x", { status: 400, data: { conclusion: ["Ensure this field has at least 20 characters."] } });
    expect(getFieldErrors(fieldError, t).conclusion).toContain("20");
  });
});

describe("i18n and roles", () => {
  it("interpolates and falls back to Uzbek", () => {
    expect(translate("en", "errors.tooMany", { n: 5 })).toContain("5");
    expect(translate("ru", "no.such.key")).toBe("no.such.key");
  });
  it("sends every role to its home page", () => {
    expect(getHomePath("student")).toBe("/student/dashboard");
    expect(getHomePath("teacher")).toBe("/students");
    expect(getHomePath("admin")).toBe("/admin/dashboard");
    expect(getHomePath("rector")).toBe("/faculties");
  });
});
