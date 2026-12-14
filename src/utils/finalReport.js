// Rules of the final report workflow (the server checks them again; 409 = someone changed the status).

export const FINAL_STATUS = {
  pending: { color: "#f59e0b", labelKey: "finalStatus.pending" },
  signed: { color: "#3b82f6", labelKey: "finalStatus.signed" },
  approved: { color: "#10b981", labelKey: "finalStatus.approved" },
  rejected: { color: "#ef4444", labelKey: "finalStatus.rejected" },
};

export const PDF_STATUS = {
  generating: { color: "#6366f1", labelKey: "pdfStatus.generating" },
  ready: { color: "#10b981", labelKey: "pdfStatus.ready" },
  failed: { color: "#ef4444", labelKey: "pdfStatus.failed" },
};

export const ACTIVE_FINAL_STATUSES = ["pending", "signed", "approved"];

export const isGenerating = (report) => report?.pdf_status === "generating";

export const canSign = (report, user) =>
  user?.role === "teacher" && report?.status === "pending" && report?.pdf_status === "ready";

export const canApprove = (report, user) =>
  user?.role === "head_of_department" && report?.status === "signed" && report?.pdf_status === "ready";

export const canReject = (report, user) =>
  user?.role === "head_of_department" && (report?.status === "pending" || report?.status === "signed");

export const canRegenerate = (report, user) =>
  user?.role === "student" &&
  (report?.status === "rejected" || (report?.status === "pending" && report?.pdf_status === "failed"));

export function headSignature(report) {
  const list = (report?.signatures || []).filter((s) => s.role === "head_of_department");
  if (!list.length) return null;
  return [...list].sort((a, b) => String(b.signed_at).localeCompare(String(a.signed_at)))[0];
}

export function teacherSignature(report) {
  const list = (report?.signatures || []).filter((s) => s.role === "teacher");
  if (!list.length) return null;
  return [...list].sort((a, b) => String(b.signed_at).localeCompare(String(a.signed_at)))[0];
}

export function countByStatus(reports) {
  const counts = { all: 0, pending: 0, signed: 0, approved: 0, rejected: 0 };
  (reports || []).forEach((r) => {
    counts.all += 1;
    if (counts[r.status] !== undefined) counts[r.status] += 1;
  });
  return counts;
}

// What the student still has to do before a final report can be created.
export function finalReportBlockers(user) {
  const days = user?.practice_days || [];
  const blockers = [];
  if (!user?.attached_teacher) blockers.push({ key: "noTeacher" });
  if (!days.length) blockers.push({ key: "noDays" });
  const open = days.filter((d) => d.status === "pending" || d.status === "no_permission").length;
  if (open) blockers.push({ key: "openDays", count: open });
  const withReport = days.filter((d) => d.reports).length;
  if (days.length && !withReport) blockers.push({ key: "noReports" });
  return blockers;
}
