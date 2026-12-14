import { TIME_ZONE, TIME_ZONE_OFFSET } from "../config.js";

const pad = (n) => String(n).padStart(2, "0");

// "09:00" or "09:00:00" -> "09:00:00"
function normalizeTime(time) {
  if (!time) return "00:00:00";
  const parts = String(time).split(":");
  return [parts[0] || "00", parts[1] || "00", (parts[2] || "00").slice(0, 2)].map((p) => pad(Number(p) || 0)).join(":");
}

// A practice day date + time (Tashkent local time) as a real moment.
export function practiceDateTime(date, time) {
  if (!date) return null;
  const value = new Date(`${date}T${normalizeTime(time)}${TIME_ZONE_OFFSET}`);
  return Number.isNaN(value.getTime()) ? null : value;
}

// "2027-06-15" -> "15.06.2027" (no time zone conversion: it is already a local date)
export function formatDate(date) {
  if (!date) return "—";
  const match = String(date).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : String(date);
}

// "09:00:00" -> "09:00"
export function formatTime(time) {
  if (!time) return "—";
  const match = String(time).match(/^(\d{1,2}):(\d{2})/);
  return match ? `${pad(match[1])}:${match[2]}` : String(time);
}

function tashkentParts(date) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = {};
  formatter.formatToParts(date).forEach(({ type, value }) => {
    parts[type] = value;
  });
  return parts;
}

// ISO datetime -> "15.06.2027 10:30" in Tashkent time, whatever the phone time zone is.
export function formatDateTime(value) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const p = tashkentParts(date);
  return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`;
}

// Today's date in Tashkent as "YYYY-MM-DD".
export function todayInTashkent(now = new Date()) {
  const p = tashkentParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

// milliseconds -> "01:02:03"
export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

// For <input type="time">: "09:00:00" -> "09:00"
export function toTimeInput(time) {
  if (!time) return "";
  const match = String(time).match(/^(\d{1,2}):(\d{2})/);
  return match ? `${pad(match[1])}:${match[2]}` : "";
}
