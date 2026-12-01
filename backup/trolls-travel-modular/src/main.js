/**
 * Application entry point.
 * Wires modules together. Replace the old back.js script tag with:
 *
 *   <script type="module" src="./src/main.js"></script>
 *
 * Still requires:
 * - Leaflet CSS/JS
 * - Supabase JS (if online)
 * - online-config.js (optional)
 * - ivanovo-urban-okrug.js (playable boundary)
 */

import { getState, saveState, reloadFromStorage, STORAGE_KEY } from "./state/store.js";
import { initOnline, getCurrentUser, signUp, signIn, signOut } from "./auth/supabaseClient.js";
import { isOnlineConfigured } from "./config/online.js";
import {
  initializeMap,
  setPlayableAreaGeometry,
  locatePlayer,
  startRoute,
  finishRoute,
  cancelRoute,
  redrawCapturedTerritories,
  refreshOnlineLayer,
  updateMapStats,
} from "./map/map.js";
import {
  showToast,
  updateWallet,
  showScreen,
  enterGame,
  showAuthLanding,
  bindNavigation,
} from "./ui/screens.js";
import { initializeTroll, rebuildTroll, bindAppearanceControls } from "./character/troll.js";
import { itemsByType, catalogItem } from "./shop/catalog.js";
import { COINS_PER_CAPTURED_AREA_M2 } from "./config/constants.js";
import { setState } from "./state/store.js";

async function boot() {
  bindNavigation();
  updateWallet();

  // Playable boundary (original global)
  if (typeof window !== "undefined" && window.IVANOVO_URBAN_OKRUG_GEOJSON) {
    setPlayableAreaGeometry(window.IVANOVO_URBAN_OKRUG_GEOJSON);
  }

  // Online
  if (isOnlineConfigured()) {
    const result = await initOnline();
    if (result.ok) {
      showToast("Онлайн подключён");
    }
  }

  // Map (lazy on first open is also fine)
  try {
    initializeMap();
    redrawCapturedTerritories();
    updateMapStats();
  } catch (e) {
    console.warn("Map init deferred", e);
  }

  // Character preview
  initializeTroll();
  bindAppearanceControls();
  renderShop();

  // Multi-tab sync
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || event.newValue === null) return;
    const coinsChanged = reloadFromStorage();
    updateWallet();
    redrawCapturedTerritories();
    updateMapStats();
    if (coinsChanged) showToast("Прогресс синхронизирован с другой вкладкой.");
  });

  // Auth buttons
  document.getElementById("registerAccountButton")?.addEventListener("click", onRegister);
  document.getElementById("loginAccountButton")?.addEventListener("click", onLogin);
  document.getElementById("logoutAccountButton")?.addEventListener("click", onLogout);
  document.getElementById("continueGuestButton")?.addEventListener("click", () => {
    enterGame();
    showToast("Играешь как гость");
  });

  // If already has local progress, allow enter
  const user = getCurrentUser();
  if (user || getState().captureCount > 0 || getState().coins > 50) {
    // soft enter — original flow is more nuanced
  }

  console.info("[TrollsTravel modular] ready");
}

async function onRegister() {
  const email = document.getElementById("authEmail")?.value?.trim();
  const password = document.getElementById("authPassword")?.value;
  if (!email || !password || password.length < 12) {
    showToast("Почта и пароль (мин. 12 символов) обязательны.", true);
    return;
  }
  try {
    await signUp(email, password);
    enterGame();
    showToast("Аккаунт создан");
  } catch (e) {
    showToast(e.message || "Ошибка регистрации", true);
  }
}

async function onLogin() {
  const email = document.getElementById("authEmail")?.value?.trim();
  const password = document.getElementById("authPassword")?.value;
  try {
    await signIn(email, password);
    enterGame();
    showToast("Вход выполнен");
    await refreshOnlineLayer();
  } catch (e) {
    showToast(e.message || "Ошибка входа", true);
  }
}

async function onLogout() {
  await signOut();
  showAuthLanding();
  showToast("Вышел из аккаунта");
}

function renderShop() {
  const container = document.getElementById("shopList") || document.getElementById("shopGrid");
  if (!container) return;

  const game = getState();
  const categories = [
    { type: "helmet", title: "Шлемы" },
    { type: "armor", title: "Броня" },
    { type: "weapon", title: "Оружие" },
  ];

  container.innerHTML = categories
    .map((cat) => {
      const items = itemsByType(cat.type);
      return `
        <div class="shop-category">
          <h3>${cat.title}</h3>
          <div class="shop-items">
            ${items
              .map((item) => {
                const owned = game.owned.includes(item.id);
                const equipped = game.equipped[cat.type] === item.id;
                return `
                  <button class="shop-item" data-cosmetic="${item.id}"
                    ${owned && equipped ? "disabled" : ""}>
                    <span class="shop-icon">${item.icon}</span>
                    <span class="shop-name">${item.name}</span>
                    <span class="shop-price">${
                      owned ? (equipped ? "Надето" : "Куплено") : `${item.price}◉`
                    }</span>
                  </button>`;
              })
              .join("")}
          </div>
        </div>`;
    })
    .join("");

  container.querySelectorAll("[data-cosmetic]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.cosmetic;
      const item = catalogItem(id);
      if (!item) return;
      const game = getState();

      if (game.owned.includes(id)) {
        const equipped = { ...game.equipped, [item.type]: id };
        setState({ equipped });
        saveState();
        rebuildTroll();
        renderShop();
        showToast(`Экипировано: ${item.name}`);
        return;
      }

      if (game.coins < item.price) {
        showToast("Недостаточно монет.", true);
        return;
      }

      setState({
        coins: game.coins - item.price,
        owned: [...game.owned, id],
        equipped: { ...game.equipped, [item.type]: id },
      });
      saveState();
      updateWallet();
      rebuildTroll();
      renderShop();
      showToast(`Куплено: ${item.name}`);
    });
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
