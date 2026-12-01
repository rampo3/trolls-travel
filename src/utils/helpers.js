/**
 * Small pure helpers used across modules.
 */

import { NICKNAME_MIN, NICKNAME_MAX, TERRITORY_COLORS } from "../config/constants.js";

export function normalizeNickname(value) {
  if (typeof value !== "string") return "";
  const nickname = value.trim();
  const length = Array.from(nickname).length;
  if (length < NICKNAME_MIN || length > NICKNAME_MAX) return "";
  return nickname;
}

export function isValidTerritoryColor(value) {
  if (typeof value !== "string") return false;
  return TERRITORY_COLORS.some((c) => c.value === value);
}

export function formatCoins(coins) {
  return Number(coins).toLocaleString("ru-RU");
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function haversineDistanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Simple deterministic key for a captured zone (order-insensitive-ish). */
export function capturedZoneKey(zone) {
  if (!zone || !Array.isArray(zone.points) || zone.points.length < 3) return null;
  const rounded = zone.points
    .map(([lat, lon]) => `${lat.toFixed(5)},${lon.toFixed(5)}`)
    .join("|");
  return `${zone.area}|${rounded}`;
}
