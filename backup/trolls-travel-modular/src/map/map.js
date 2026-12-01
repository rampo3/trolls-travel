/**
 * Map, GPS tracking, route capture.
 * Depends on Leaflet (window.L) and playable boundary geometry.
 *
 * This module owns:
 * - map instance
 * - user location marker
 * - route polyline
 * - start / finish / cancel route
 * - redraw of local + online territories
 */

import { getState, setState, saveState } from "../state/store.js";
import {
  validateCapture,
  canCloseRoute,
  isPlausibleMovement,
  simplifyRoute,
  polygonAreaM2,
} from "../geometry/territory.js";
import {
  COINS_PER_CAPTURED_AREA_M2,
  MIN_CAPTURE_AREA_M2,
} from "../config/constants.js";
import { haversineDistanceM } from "../utils/helpers.js";
import {
  publishTerritory as apiPublish,
  fetchOnlineTerritories,
  getCurrentUser,
} from "../auth/supabaseClient.js";

let map = null;
let userMarker = null;
let routeLine = null;
let watchId = null;
let tracking = false;
let finishInProgress = false;
let routePoints = [];
let routeDistance = 0;
let lastRoutePointAt = 0;
let lastLat = null;
let lastLon = null;
let capturedTerritoriesLayer = null;
let onlineTerritoriesLayer = null;
let playableBoundaryLayer = null;

/** Injected from outside (ivanovo boundary GeoJSON). */
let playableAreaGeometry = null;

export function setPlayableAreaGeometry(geojson) {
  playableAreaGeometry = geojson;
}

export function getMap() {
  return map;
}

export function isTracking() {
  return tracking;
}

function setGpsStatus(message, kind = "") {
  const el = document.getElementById("gpsStatus");
  if (el) el.textContent = message;
  const dot = document.getElementById("gpsDot");
  if (dot) {
    dot.classList.toggle("ok", kind === "ok");
    dot.classList.toggle("error", kind === "error");
  }
}

function setRouteButtons() {
  const startBtn = document.getElementById("startRouteButton");
  const finishBtn = document.getElementById("finishRouteButton");
  const cancelBtn = document.getElementById("cancelRouteButton");
  const badge = document.getElementById("routeBadge");

  if (startBtn) startBtn.disabled = tracking || finishInProgress;
  if (finishBtn) finishBtn.disabled = !tracking || finishInProgress;
  if (cancelBtn) cancelBtn.disabled = !tracking && !finishInProgress;
  if (badge) {
    badge.textContent = tracking ? "В ПУТИ" : "ГОТОВ";
    badge.classList.toggle("active", tracking);
  }
}

export function initializeMap(options = {}) {
  if (map || !window.L) return map;

  const center = options.center || [56.9972, 40.9714];
  const zoom = options.zoom || 15;

  map = L.map("mapCanvas", {
    zoomControl: false,
    attributionControl: false,
    preferCanvas: true,
  }).setView(center, zoom);

  onlineTerritoriesLayer = L.layerGroup().addTo(map);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  L.control.attribution({ prefix: false, position: "bottomleft" }).addTo(map);
  L.control.zoom({ position: "bottomright" }).addTo(map);

  capturedTerritoriesLayer = L.layerGroup().addTo(map);

  routeLine = L.polyline([], {
    color: "#765ff0",
    weight: 5,
    opacity: 0.9,
    lineCap: "round",
    lineJoin: "round",
    smoothFactor: 0,
  }).addTo(map);

  if (playableAreaGeometry) {
    L.geoJSON(playableAreaGeometry, {
      style: {
        color: "#ffffff",
        weight: 9,
        opacity: 0.9,
        fill: false,
      },
    }).addTo(map);

    playableBoundaryLayer = L.geoJSON(playableAreaGeometry, {
      style: {
        color: "#000000",
        weight: 5,
        opacity: 1,
        fillColor: "#000000",
        fillOpacity: 0.025,
      },
    }).addTo(map);

    playableBoundaryLayer.bindPopup(
      "Граница городского округа Иваново · данные OpenStreetMap"
    );
    map.fitBounds(playableBoundaryLayer.getBounds(), { padding: [20, 20] });
  }

  document.getElementById("locateButton")?.addEventListener("click", locatePlayer);
  document.getElementById("startRouteButton")?.addEventListener("click", startRoute);
  document.getElementById("finishRouteButton")?.addEventListener("click", () => finishRoute());
  document.getElementById("cancelRouteButton")?.addEventListener("click", cancelRoute);

  map.whenReady(() => setTimeout(() => map.invalidateSize(), 80));
  setRouteButtons();
  updateMapStats();
  return map;
}

export function locatePlayer() {
  if (!navigator.geolocation) {
    setGpsStatus("Геолокация недоступна в этом браузере.", "error");
    return;
  }

  setGpsStatus("Определяю местоположение…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      updateUserMarker(latitude, longitude);
      map?.setView([latitude, longitude], Math.max(map.getZoom(), 16));
      setGpsStatus(
        `Точность ~${Math.round(accuracy)} м`,
        accuracy <= 30 ? "ok" : ""
      );
    },
    (err) => {
      setGpsStatus(
        err.code === 1
          ? "Нет разрешения на геолокацию."
          : "Не удалось определить местоположение.",
        "error"
      );
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
  );
}

function updateUserMarker(lat, lon) {
  if (!map) return;
  if (!userMarker) {
    userMarker = L.circleMarker([lat, lon], {
      radius: 8,
      color: "#ffffff",
      weight: 2,
      fillColor: "#35ddb0",
      fillOpacity: 1,
    }).addTo(map);
  } else {
    userMarker.setLatLng([lat, lon]);
  }
}

export function startRoute() {
  if (tracking || !navigator.geolocation) return;

  routePoints = [];
  routeDistance = 0;
  lastRoutePointAt = 0;
  lastLat = null;
  lastLon = null;
  routeLine?.setLatLngs([]);
  tracking = true;
  setRouteButtons();
  setGpsStatus("Маршрут начат. Иди и замкни контур у старта.", "ok");

  watchId = navigator.geolocation.watchPosition(
    onPosition,
    (err) => {
      setGpsStatus("Ошибка GPS во время маршрута.", "error");
      console.warn(err);
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
  );
}

function onPosition(pos) {
  if (!tracking) return;
  const { latitude, longitude, accuracy } = pos.coords;
  const now = pos.timestamp || Date.now();

  if (lastLat != null && lastLon != null) {
    if (!isPlausibleMovement(lastLat, lastLon, lastRoutePointAt, latitude, longitude, now)) {
      setGpsStatus("Слишком быстрое перемещение — точка пропущена.", "error");
      return;
    }
    routeDistance += haversineDistanceM(lastLat, lastLon, latitude, longitude);
  }

  lastLat = latitude;
  lastLon = longitude;
  lastRoutePointAt = now;

  routePoints.push([latitude, longitude]);
  routeLine?.setLatLngs(routePoints);
  updateUserMarker(latitude, longitude);

  const distLabel = document.getElementById("distanceValue");
  if (distLabel) distLabel.textContent = `${Math.round(routeDistance)} м`;

  setGpsStatus(
    `Точек: ${routePoints.length} · ~${Math.round(accuracy)} м`,
    accuracy <= 25 ? "ok" : ""
  );
}

export function stopGpsWatch() {
  if (watchId != null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId);
  }
  watchId = null;
}

export async function finishRoute({ share = false } = {}) {
  if (!tracking || finishInProgress) return;
  finishInProgress = true;
  setRouteButtons();

  try {
    if (routePoints.length < 3) {
      showToastSafe("Слишком короткий маршрут.", true);
      return;
    }

    const [curLat, curLon] = routePoints[routePoints.length - 1];
    if (!canCloseRoute(routePoints, curLat, curLon)) {
      showToastSafe("Подойди ближе к точке старта, чтобы замкнуть контур.", true);
      return;
    }

    // Close the polygon
    const closed = [...routePoints];
    if (
      closed[0][0] !== closed[closed.length - 1][0] ||
      closed[0][1] !== closed[closed.length - 1][1]
    ) {
      closed.push([...closed[0]]);
    }

    const result = validateCapture(closed);
    if (!result.ok) {
      showToastSafe(result.reason || "Контур не подходит.", true);
      return;
    }

    const game = getState();
    const coinsEarned = Math.floor(result.area / COINS_PER_CAPTURED_AREA_M2);

    const zone = { area: result.area, points: result.points };
    const zones = [...(game.capturedZones || []), zone];

    setState({
      capturedZones: zones,
      capturedArea: (game.capturedArea || 0) + result.area,
      captureCount: zones.length,
      coins: (game.coins || 0) + coinsEarned,
    });
    saveState();

    redrawCapturedTerritories(false);
    updateMapStats();

    showToastSafe(
      `Захвачено ${result.area.toLocaleString("ru-RU")} м² · +${coinsEarned} монет`
    );

    if (share && game.shareTerritories) {
      try {
        await apiPublish({
          playerTag: game.playerNickname,
          areaM2: result.area,
          points: result.points,
        });
        showToastSafe("Территория опубликована.");
      } catch (e) {
        showToastSafe(e.message || "Не удалось опубликовать.", true);
      }
    }
  } finally {
    stopGpsWatch();
    tracking = false;
    finishInProgress = false;
    routePoints = [];
    routeLine?.setLatLngs([]);
    setRouteButtons();
  }
}

export function cancelRoute() {
  stopGpsWatch();
  tracking = false;
  finishInProgress = false;
  routePoints = [];
  routeDistance = 0;
  routeLine?.setLatLngs([]);
  setRouteButtons();
  setGpsStatus("Маршрут отменён.");
  updateMapStats();
}

export function redrawCapturedTerritories() {
  if (!map || !capturedTerritoriesLayer || !window.L) return;
  capturedTerritoriesLayer.clearLayers();

  const game = getState();
  const color = game.territoryColor || "#35ddb0";

  for (const zone of game.capturedZones || []) {
    if (!zone.points || zone.points.length < 3) continue;
    L.polygon(zone.points, {
      color,
      weight: 2,
      fillColor: color,
      fillOpacity: 0.35,
    }).addTo(capturedTerritoriesLayer);
  }
}

export function updateMapStats() {
  const game = getState();
  const areaEl = document.getElementById("areaValue");
  const distEl = document.getElementById("distanceValue");
  const captureEl = document.getElementById("captureValue");
  const percentEl = document.getElementById("percentValue");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");

  if (areaEl) areaEl.textContent = `${Math.round(game.capturedArea || 0).toLocaleString("ru-RU")} м²`;
  if (distEl && !tracking) distEl.textContent = "0 м";
  if (captureEl) captureEl.textContent = String(game.captureCount || 0);

  // percent of playable world is approximate; original used PLAYABLE_WORLD_AREA_M2
  const pct = Math.min(100, ((game.capturedArea || 0) / 107_455_488) * 100);
  if (percentEl) percentEl.textContent = `${pct.toFixed(2)}%`;
  if (progressFill) progressFill.style.width = `${Math.min(100, pct * 10)}%`;
  if (progressText) progressText.textContent = `${pct.toFixed(2)}% игровой зоны`;
}

export async function refreshOnlineLayer() {
  if (!onlineTerritoriesLayer || !window.L) return;
  try {
    const rows = await fetchOnlineTerritories();
    onlineTerritoriesLayer.clearLayers();
    for (const row of rows) {
      if (!Array.isArray(row.points) || row.points.length < 3) continue;
      L.polygon(row.points, {
        color: "#888",
        weight: 1,
        fillColor: "#666",
        fillOpacity: 0.25,
      })
        .bindPopup(`${row.player_tag || "Игрок"} · ${row.area_m2} м²`)
        .addTo(onlineTerritoriesLayer);
    }
  } catch (e) {
    console.warn("refreshOnlineLayer", e);
  }
}

function showToastSafe(message, isError = false) {
  const toast = document.getElementById("toast");
  if (!toast) {
    console.log(isError ? "ERR:" : "OK:", message);
    return;
  }
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("visible");
  setTimeout(() => toast.classList.remove("visible"), 3600);
}

export function invalidateMapSize() {
  map?.invalidateSize();
}
