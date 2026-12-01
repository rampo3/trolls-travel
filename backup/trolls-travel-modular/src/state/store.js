/**
 * Central game state + localStorage persistence.
 * Handles economy migration, multi-tab merge, and safe writes.
 */

import {
  STORAGE_KEY_BASE,
  ECONOMY_VERSION,
  DEFAULT_PLAYER_NICKNAME,
  DEFAULT_TERRITORY_COLOR,
} from "../config/constants.js";
import { capturedZoneKey, normalizeNickname, isValidTerritoryColor } from "../utils/helpers.js";

function isLocalTestMode() {
  try {
    const params = new URLSearchParams(location.search);
    return (
      params.get("test") === "1" &&
      (location.protocol === "file:" ||
        ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
    );
  } catch {
    return false;
  }
}

export const STORAGE_KEY = isLocalTestMode()
  ? `${STORAGE_KEY_BASE}:test`
  : STORAGE_KEY_BASE;

export const defaultState = {
  economyVersion: ECONOMY_VERSION,
  coins: 50,
  capturedArea: 0,
  captureCount: 0,
  playerNickname: DEFAULT_PLAYER_NICKNAME,
  territoryColor: DEFAULT_TERRITORY_COLOR,
  shareTerritories: false,
  shareTerritoriesConsentVersion: 0,
  owned: ["helmet-none", "armor-none", "weapon-none"],
  equipped: {
    helmet: "helmet-none",
    armor: "armor-none",
    weapon: "weapon-none",
    skin: "skin-default",
    hair: "hair-default",
  },
  capturedZones: [],
};

function mergeCapturedZones(primary, secondary) {
  const merged = [];
  const seen = new Set();

  for (const zone of [
    ...(Array.isArray(primary) ? primary : []),
    ...(Array.isArray(secondary) ? secondary : []),
  ]) {
    const key = capturedZoneKey(zone);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      area: Number.isFinite(zone.area) ? zone.area : 0,
      points: zone.points.map((p) => [p[0], p[1]]),
    });
  }
  return merged;
}

export function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const saved = parsed && typeof parsed === "object" ? parsed : {};

    const hasCurrentEconomy =
      saved.economyVersion === ECONOMY_VERSION &&
      Number.isSafeInteger(saved.coins) &&
      saved.coins >= 0;

    const legacyCoins = Number.isSafeInteger(saved.earnedCoins)
      ? Math.max(0, saved.earnedCoins)
      : 0;

    const legacyItemIds = {
      // keep empty or map old ids → new if you ever rename items
    };

    const equipped = { ...defaultState.equipped, ...(saved.equipped || {}) };
    const owned = Array.isArray(saved.owned)
      ? saved.owned.map((id) => legacyItemIds[id] || id)
      : [...defaultState.owned];

    return {
      ...defaultState,
      ...saved,
      economyVersion: ECONOMY_VERSION,
      coins: hasCurrentEconomy ? saved.coins : Math.max(defaultState.coins, legacyCoins),
      playerNickname:
        normalizeNickname(saved.playerNickname) || DEFAULT_PLAYER_NICKNAME,
      territoryColor: isValidTerritoryColor(saved.territoryColor)
        ? saved.territoryColor
        : DEFAULT_TERRITORY_COLOR,
      owned: [...new Set([...defaultState.owned, ...owned])],
      equipped,
      capturedZones: Array.isArray(saved.capturedZones) ? saved.capturedZones : [],
    };
  } catch {
    return { ...defaultState, owned: [...defaultState.owned], equipped: { ...defaultState.equipped } };
  }
}

let game = loadState();
let coinsAtLastLocalSave = game.coins;

export function getState() {
  return game;
}

export function setState(partial) {
  game = { ...game, ...partial };
  return game;
}

/**
 * Safe persist with multi-tab merge for coins and territories.
 */
export function saveState() {
  try {
    const latest = loadState();
    const coinsDelta = game.coins - coinsAtLastLocalSave;

    latest.capturedZones = mergeCapturedZones(latest.capturedZones, game.capturedZones);
    latest.owned = [...new Set([...(latest.owned || []), ...game.owned])];
    latest.equipped = { ...latest.equipped, ...game.equipped };
    latest.coins = Math.max(0, latest.coins + coinsDelta);
    latest.capturedArea = Math.max(
      Number.isFinite(latest.capturedArea) ? latest.capturedArea : 0,
      Number.isFinite(game.capturedArea) ? game.capturedArea : 0
    );
    latest.playerNickname = game.playerNickname;
    latest.territoryColor = game.territoryColor;
    latest.shareTerritories = game.shareTerritories;
    latest.shareTerritoriesConsentVersion = game.shareTerritoriesConsentVersion;
    latest.captureCount = latest.capturedZones.length;
    latest.economyVersion = ECONOMY_VERSION;

    game = { ...game, ...latest, capturedZones: latest.capturedZones };
    coinsAtLastLocalSave = game.coins;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}

/** Call after external storage event (other tab). */
export function reloadFromStorage() {
  const previousCoins = game.coins;
  game = loadState();
  coinsAtLastLocalSave = game.coins;
  return previousCoins !== game.coins;
}
