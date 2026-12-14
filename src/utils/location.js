// The API sends points as EWKT: "SRID=4326;POINT (69.2401 41.2995)" -> LONGITUDE first, then latitude.

export function parsePoint(value) {
  if (!value) return null;
  if (typeof value === "object") {
    const coords = value.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    }
    return null;
  }
  const text = String(value).trim();
  const match = text.match(/POINT\s*\(\s*(-?\d+(?:\.\d+)?(?:e-?\d+)?)\s+(-?\d+(?:\.\d+)?(?:e-?\d+)?)\s*\)/i);
  if (match) {
    const lng = Number(match[1]);
    const lat = Number(match[2]);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  if (text.startsWith("{")) {
    try {
      return parsePoint(JSON.parse(text));
    } catch {
      return null;
    }
  }
  return null;
}

// [lat, lng] for Leaflet
export function toLatLng(value) {
  const point = parsePoint(value);
  return point ? [point.lat, point.lng] : null;
}

export function toEWKT(lat, lng) {
  const round = (n) => Number(Number(n).toFixed(6));
  return `SRID=4326;POINT (${round(lng)} ${round(lat)})`;
}

export function distanceMeters(a, b) {
  if (!a || !b) return null;
  const R = 6371000;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters) {
  if (meters === null || meters === undefined || !Number.isFinite(meters)) return "—";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
