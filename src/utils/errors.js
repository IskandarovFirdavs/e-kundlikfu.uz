import { ApiError } from "../services/api.js";

// Server messages are in English. Known ones are translated; unknown ones are shown as they are.
const EXACT = {
  "Incorrect username or password": "srv.badCredentials",
  "Too many failed attempts. Try again later.": "srv.tooMany",
  "Wrong password.": "srv.wrongPassword",
  "You have no attached teacher. Ask the administrator.": "srv.noTeacher",
  "You have no daily reports yet.": "srv.noReports",
  "You already have a final report. Regenerate it only after it is rejected.": "srv.alreadyHasFinal",
  "The final report can be regenerated only after it is rejected or failed.": "srv.cannotRegenerate",
  "This final report is not waiting for the teacher's signature.": "srv.notWaitingSignature",
  "The PDF is not ready yet.": "srv.pdfNotReady",
  "Only a final report signed by the teacher can be approved.": "srv.onlySignedApprove",
  "Only a pending or signed final report can be rejected.": "srv.onlyPendingReject",
  "Reporting is only allowed when practice day status is 'pending'.": "srv.reportOnlyPending",
  "This practice day does not belong to you.": "srv.dayNotYours",
  "This practice day already has a report.": "srv.dayHasReport",
  "The file is not a usable photo. Send a JPEG or PNG photo.": "srv.badPhoto",
  "This object still has students. Move or delete the students first.": "srv.hasStudents",
  "A user with that username already exists.": "srv.usernameTaken",
  "A student must have an attached group.": "srv.studentNeedsGroup",
  "A student must have an attached teacher.": "srv.studentNeedsTeacher",
  "This teacher still has students. Attach them to another teacher first.": "srv.teacherHasStudents",
  "This user is still the dean of a faculty. Choose another dean first.": "srv.stillDean",
  "This user is still the deputy dean of a faculty. Choose another one first.": "srv.stillDeputy",
  "This user is still the head of a department. Choose another head first.": "srv.stillHead",
  "This student has no attached teacher.": "srv.studentNoTeacher",
  "End time must be after start time.": "srv.endAfterStart",
  "This practice day already has a report. The student cannot be changed.": "srv.cannotChangeStudent",
  "Reports cannot be updated or deleted.": "srv.reportLocked",
  "You do not have permission to perform this action.": "srv.forbidden",
  "date_to must not be before date_from.": "srv.dateOrder",
  "This field is required.": "srv.required",
  "This field may not be blank.": "srv.required",
  "This field may not be null.": "srv.required",
  "This password is too common.": "srv.passwordCommon",
  "This password is entirely numeric.": "srv.passwordNumeric",
  "The signature is not valid.": "srv.signatureInvalid",
  "No active account found for the given token.": "srv.sessionExpired",
  "Given token not valid for any token type": "srv.sessionExpired",
  "Only students can have an attached teacher. Send \"attached_teacher\": null.": "srv.onlyStudentTeacher",
  "Only students can have an attached group. Send \"group\": null.": "srv.onlyStudentGroup",
};

const PATTERNS = [
  [/^Practice is not finished yet: (\d+) practice day\(s\) are still open\.$/, "srv.notFinished", (m) => ({ n: m[1] })],
  [/^The photo is too large\. The maximum size is (\d+) MB\.$/, "srv.photoTooLarge", (m) => ({ n: m[1] })],
  [/^Ensure this field has at least (\d+) characters\.$/, "srv.minLength", (m) => ({ n: m[1] })],
  [/^Ensure this field has no more than (\d+) characters\.$/, "srv.maxLength", (m) => ({ n: m[1] })],
  [/^This password is too short\. It must contain at least (\d+) characters?\.$/, "srv.passwordShort", (m) => ({ n: m[1] })],
  [/^The password is too similar to the .+\.$/, "srv.passwordSimilar", () => ({})],
  [/^Invalid pk .* - object does not exist\.$/, "srv.invalidChoice", () => ({})],
  [/already exists\.$/, "srv.alreadyExists", () => ({})],
  [/^Enter a valid point/, "srv.badLocation", () => ({})],
  [/^Location must/, "srv.badLocation", () => ({})],
  [/^Longitude must be/, "srv.badLocation", () => ({})],
];

export function translateServerMessage(message, t) {
  if (!message || typeof message !== "string") return "";
  const text = message.trim();
  if (EXACT[text]) return t(EXACT[text]);
  for (const [regex, key, vars] of PATTERNS) {
    const match = text.match(regex);
    if (match) return t(key, vars(match));
  }
  return text;
}

// One readable message for any error (API, network, code).
export function getErrorMessage(error, t) {
  if (!error) return "";
  if (!(error instanceof ApiError)) {
    if (error.name === "AbortError") return "";
    return error.message ? translateServerMessage(error.message, t) : t("errors.unknown");
  }
  if (error.isNetworkError) return t("errors.network");
  if (error.status === 429) {
    const minutes = error.retryAfter ? Math.max(1, Math.ceil(error.retryAfter / 60)) : 15;
    return t("errors.tooMany", { n: minutes });
  }
  if (error.status === 401) return t("errors.sessionExpired");
  if (error.status >= 500) return t("errors.server");

  const general = error.generalMessages;
  const fields = error.fieldErrors;
  const messages = [
    ...general.map((m) => translateServerMessage(m, t)),
    ...Object.entries(fields).map(([field, list]) => {
      const label = t(`fields.${field}`);
      const text = list.map((m) => translateServerMessage(m, t)).join(" ");
      return label && label !== `fields.${field}` ? `${label}: ${text}` : text;
    }),
  ].filter(Boolean);

  if (messages.length) return messages.join(" ");
  if (error.status === 403) return t("errors.forbidden");
  if (error.status === 404) return t("errors.notFound");
  if (error.status === 409) return t("errors.conflict");
  return t("errors.unknown");
}

// {field: "translated message"} for showing errors under form fields.
export function getFieldErrors(error, t) {
  if (!(error instanceof ApiError)) return {};
  const result = {};
  Object.entries(error.fieldErrors).forEach(([field, list]) => {
    result[field] = list.map((m) => translateServerMessage(m, t)).join(" ");
  });
  return result;
}
