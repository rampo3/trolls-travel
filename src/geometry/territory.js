/**
 * Geometry helpers for routes and territory capture.
 * Pure functions where possible — easier to test and reason about.
 */

import {
  MIN_CAPTURE_AREA_M2,
  MAX_AREA_M2,
  MAX_PUBLISH_POINTS,
  TERRITORY_SIMPLIFY_TOLERANCE_M,
  ROUTE_CLOSE_DISTANCE_M,
  MAX_ROUTE_SPEED_MPS,
} from "../config/constants.js";
import { haversineDistanceM } from "../utils/helpers.js";

/**
 * Approximate polygon area in m² using spherical excess (good enough for city scale).
 * points: [[lat, lon], ...]
 */
export function polygonAreaM2(points) {
  if (!Array.isArray(points) || points.length < 3) return 0;

  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  let sum = 0;
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const [lat1, lon1] = points[i];
    const [lat2, lon2] = points[(i + 1) % n];
    sum += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }

  return Math.abs((sum * R * R) / 2);
}

/**
 * Very simple Douglas-Peucker-style simplification in meters.
 * Keeps the polygon closed.
 */
export function simplifyRoute(points, toleranceM = TERRITORY_SIMPLIFY_TOLERANCE_M) {
  if (!Array.isArray(points) || points.length <= 3) return points ? [...points] : [];

  // Work on a copy without the closing point if present
  let pts = points.map((p) => [p[0], p[1]]);
  if (
    pts.length > 1 &&
    pts[0][0] === pts[pts.length - 1][0] &&
    pts[0][1] === pts[pts.length - 1][1]
  ) {
    pts = pts.slice(0, -1);
  }

  if (pts.length <= 3) return pts;

  function perpendicularDistance(point, start, end) {
    // Approximate local meters
    const latScale = 111320;
    const lonScale = 111320 * Math.cos((start[0] * Math.PI) / 180);
    const x = (point[1] - start[1]) * lonScale;
    const y = (point[0] - start[0]) * latScale;
    const dx = (end[1] - start[1]) * lonScale;
    const dy = (end[0] - start[0]) * latScale;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(x, y);
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / len2));
    const projX = t * dx;
    const projY = t * dy;
    return Math.hypot(x - projX, y - projY);
  }

  function douglasPeucker(points, tol) {
    if (points.length <= 2) return points;
    let maxDist = 0;
    let index = 0;
    const end = points.length - 1;
    for (let i = 1; i < end; i++) {
      const d = perpendicularDistance(points[i], points[0], points[end]);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > tol) {
      const left = douglasPeucker(points.slice(0, index + 1), tol);
      const right = douglasPeucker(points.slice(index), tol);
      return left.slice(0, -1).concat(right);
    }
    return [points[0], points[end]];
  }

  const simplified = douglasPeucker(pts, toleranceM);
  // Ensure we still have a usable polygon
  return simplified.length >= 3 ? simplified : pts.slice(0, 50);
}

/**
 * Validates a candidate capture before accepting it locally or publishing.
 * Returns { ok: boolean, reason?: string, area?: number, points?: number[][] }
 */
export function validateCapture(points) {
  if (!Array.isArray(points) || points.length < 3) {
    return { ok: false, reason: "Слишком мало точек для контура." };
  }

  const simplified = simplifyRoute(points);
  if (simplified.length < 3) {
    return { ok: false, reason: "Контур выродился после упрощения." };
  }

  if (simplified.length > MAX_PUBLISH_POINTS) {
    return {
      ok: false,
      reason: `Слишком много точек (${simplified.length}). Упростите маршрут.`,
    };
  }

  const area = polygonAreaM2(simplified);

  if (area < MIN_CAPTURE_AREA_M2) {
    return {
      ok: false,
      reason: `Площадь ${Math.round(area)} м² меньше минимума ${MIN_CAPTURE_AREA_M2} м².`,
    };
  }

  if (area > MAX_AREA_M2) {
    return { ok: false, reason: "Площадь превышает допустимый максимум." };
  }

  return { ok: true, area: Math.round(area), points: simplified };
}

/**
 * Checks whether the route can be closed (player near start).
 */
export function canCloseRoute(routePoints, currentLat, currentLon) {
  if (!routePoints || routePoints.length < 3) return false;
  const [startLat, startLon] = routePoints[0];
  const dist = haversineDistanceM(startLat, startLon, currentLat, currentLon);
  return dist <= ROUTE_CLOSE_DISTANCE_M;
}

/**
 * Basic anti-cheat: reject jumps that imply impossible speed.
 */
export function isPlausibleMovement(prevLat, prevLon, prevTime, lat, lon, time) {
  if (!prevTime || !time || time <= prevTime) return true;
  const dist = haversineDistanceM(prevLat, prevLon, lat, lon);
  const dt = (time - prevTime) / 1000;
  if (dt <= 0) return false;
  const speed = dist / dt;
  return speed <= MAX_ROUTE_SPEED_MPS * 1.5; // small tolerance
}
