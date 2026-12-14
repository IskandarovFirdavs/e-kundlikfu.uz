// Global settings of the frontend.
// The API address comes from the VITE_API_BASE_URL environment variable (see .env.example).

const PRODUCTION_API = "https://api.e-kundalikfu.uz";

function isLocalHost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

function resolveApiBaseUrl() {
  const fromEnv = (import.meta.env.VITE_API_BASE_URL || "").trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  // Local development: requests go through the Vite proxy (see vite.config.js).
  if (isLocalHost()) return "";
  return PRODUCTION_API;
}

export const API_BASE_URL = resolveApiBaseUrl();

// All practice times are Tashkent local time.
export const TIME_ZONE = "Asia/Tashkent";
export const TIME_ZONE_OFFSET = "+05:00";

// Daily report photo rules (the server checks them again).
export const MAX_PHOTO_MB = 10;
export const PHOTO_MAX_SIDE = 1920;

// Allowed distance from the practice place when sending a daily report.
export const REPORT_RADIUS_METERS = 500;

// How often a generating PDF is checked again.
export const PDF_POLL_MS = 4000;
