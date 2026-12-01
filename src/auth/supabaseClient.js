/**
 * Thin Supabase client wrapper.
 * Keeps auth + territories API in one place.
 */

import { getOnlineConfig, isOnlineConfigured } from "../config/online.js";
import {
  MIN_CAPTURE_AREA_M2,
  MAX_AREA_M2,
  MAX_PUBLISH_POINTS,
} from "../config/constants.js";

let client = null;
let currentUser = null;

export function getClient() {
  return client;
}

export function getCurrentUser() {
  return currentUser;
}

export async function initOnline() {
  if (!isOnlineConfigured()) {
    return { ok: false, reason: "Онлайн не настроен." };
  }

  if (client) return { ok: true, client };

  // Expect supabase-js to be loaded globally or imported.
  // For modular build: import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
  if (typeof window === "undefined" || !window.supabase?.createClient) {
    return { ok: false, reason: "Supabase SDK не загружен." };
  }

  const { projectUrl, publishableKey } = getOnlineConfig();
  client = window.supabase.createClient(projectUrl, publishableKey);

  const { data } = await client.auth.getSession();
  currentUser = data?.session?.user ?? null;

  client.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ?? null;
  });

  return { ok: true, client };
}

export async function signUp(email, password) {
  if (!client) throw new Error("Клиент не инициализирован");
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) throw error;
  currentUser = data.user;
  return data;
}

export async function signIn(email, password) {
  if (!client) throw new Error("Клиент не инициализирован");
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  currentUser = data.user;
  return data;
}

export async function signOut() {
  if (!client) return;
  await client.auth.signOut();
  currentUser = null;
}

export async function updateUserMetadata(metadata) {
  if (!client) throw new Error("Клиент не инициализирован");
  const { data, error } = await client.auth.updateUser({ data: metadata });
  if (error) throw error;
  currentUser = data.user;
  return data.user;
}

/**
 * Publish a territory. Client-side pre-checks mirror RLS as closely as possible.
 */
export async function publishTerritory({ playerTag, areaM2, points }) {
  if (!client || !currentUser) {
    throw new Error("Нужна авторизация для публикации.");
  }

  if (!Array.isArray(points) || points.length < 3 || points.length > MAX_PUBLISH_POINTS) {
    throw new Error("Некорректное число точек контура.");
  }

  if (areaM2 < MIN_CAPTURE_AREA_M2 || areaM2 > MAX_AREA_M2) {
    throw new Error("Площадь вне допустимого диапазона.");
  }

  const lats = points.map((p) => p[0]);
  const lons = points.map((p) => p[1]);

  const row = {
    user_id: currentUser.id,
    player_tag: String(playerTag).slice(0, 32),
    area_m2: Math.round(areaM2),
    points,
    geometry_json: null,
    min_lat: Math.min(...lats),
    max_lat: Math.max(...lats),
    min_lon: Math.min(...lons),
    max_lon: Math.max(...lons),
  };

  const { data, error } = await client.from("territories").insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function fetchOnlineTerritories() {
  if (!client) return [];
  const { data, error } = await client
    .from("territories")
    .select("id, player_tag, area_m2, points, min_lat, max_lat, min_lon, max_lon, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return data || [];
}

export async function deleteMyTerritories() {
  if (!client || !currentUser) throw new Error("Нужна авторизация.");
  const { error } = await client
    .from("territories")
    .delete()
    .eq("user_id", currentUser.id);
  if (error) throw error;
}
