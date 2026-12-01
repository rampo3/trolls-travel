/**
 * Screen navigation, wallet, toast.
 */

import { getState } from "../state/store.js";
import { formatCoins } from "../utils/helpers.js";
import { invalidateMapSize } from "../map/map.js";

let gameAccessGranted = false;
let toastTimer = null;

export function showToast(message, isError = false) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle("error", Boolean(isError));
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3600);
}

export function updateWallet() {
  const el = document.getElementById("walletValue");
  if (!el) return;
  const isTest =
    new URLSearchParams(location.search).get("test") === "1" &&
    (location.protocol === "file:" ||
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname));
  el.textContent = isTest ? "∞" : formatCoins(getState().coins);
}

export function showScreen(name) {
  if (name !== "auth" && !gameAccessGranted) return;

  document.querySelectorAll(".screen").forEach((screen) => {
    screen.classList.toggle("active", screen.id === `${name}Screen`);
  });

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.screen === name);
  });

  if (name === "map") {
    setTimeout(() => invalidateMapSize(), 80);
  }
}

export function enterGame() {
  gameAccessGranted = true;
  document.body.classList.remove("auth-landing");
  showScreen("home");
  updateWallet();
}

export function showAuthLanding() {
  gameAccessGranted = false;
  document.body.classList.add("auth-landing");
  showScreen("auth");
}

export function bindNavigation() {
  document.querySelectorAll("[data-screen]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      const name = button.dataset.screen;
      if (name) showScreen(name);
    });
  });
}

export function isGameAccessGranted() {
  return gameAccessGranted;
}
