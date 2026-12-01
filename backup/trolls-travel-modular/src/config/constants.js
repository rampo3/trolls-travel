/**
 * Core game constants — single source of truth.
 * No magic numbers scattered across the codebase.
 */

export const STORAGE_KEY_BASE = "trollsTravelMiniAgarioV1";
export const ECONOMY_VERSION = 1;

export const PLAYABLE_WORLD_AREA_M2 = 107_455_488;
export const COINS_PER_CAPTURED_AREA_M2 = 1_000;
export const MIN_CAPTURE_AREA_M2 = 1_000;
export const ROUTE_CLOSE_DISTANCE_M = 50;
export const MAX_ROUTE_SPEED_MPS = 5;
export const TERRITORY_SIMPLIFY_TOLERANCE_M = 8;
export const TERRITORY_SHARING_CONSENT_VERSION = 1;

export const DEFAULT_PLAYER_NICKNAME = "Путешественник";
export const DEFAULT_TERRITORY_COLOR = "#35ddb0";

export const TERRITORY_COLORS = [
  { value: "#35ddb0", name: "Бирюзовый" },
  { value: "#4f8dff", name: "Синий" },
  { value: "#ef6262", name: "Красный" },
  { value: "#b66cff", name: "Фиолетовый" },
  { value: "#f5a623", name: "Оранжевый" },
  { value: "#f1d34e", name: "Жёлтый" },
  { value: "#ff6fb1", name: "Розовый" },
];

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 24;

/** Max points allowed when publishing to Supabase (matches RLS policy). */
export const MAX_PUBLISH_POINTS = 2000;

/** Soft server-side bounds for area (matches RLS). */
export const MAX_AREA_M2 = 5_000_000;
