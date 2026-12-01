/**
 * 3D troll character preview.
 *
 * The original implementation is ~700 lines of procedural geometry
 * (spheres, boxes, cones, cloth panels) built with Three.js-style helpers.
 *
 * This module provides the public API. The heavy mesh builders can be
 * copied from the original `back.js` functions:
 *   makeMaterial, addSphere, addBox, addCone, addClothPanel,
 *   addCylinder, addBetween, addTrollHelmet, addTrollWeapon,
 *   addHair, buildTroll, initializeTroll, rebuildTroll, attachTrollDrag
 *
 * For the modular package we expose a thin controller so the rest of the
 * app does not depend on the monolith.
 */

import { getState } from "../state/store.js";
import { catalogItem } from "../shop/catalog.js";

let renderer = null;
let scene = null;
let camera = null;
let trollGroup = null;
let animationId = 0;
let initialized = false;

/**
 * Call once when the character screen is first shown.
 * Expects #trollCanvas container and global THREE if you paste the original builders.
 */
export function initializeTroll() {
  const host = document.getElementById("trollCanvas");
  if (!host || initialized) return;

  // Placeholder until full Three.js builders are ported:
  host.innerHTML = `
    <div style="
      display:flex;align-items:center;justify-content:center;
      height:100%;min-height:220px;color:#9aa;
      font-size:14px;text-align:center;padding:16px;
    ">
      3D-тролль<br>
      <small>Перенеси buildTroll / initializeTroll из оригинального back.js</small>
    </div>
  `;
  initialized = true;
}

export function rebuildTroll() {
  // After equipping new cosmetics — rebuild mesh from getState().equipped
  const equipped = getState().equipped || {};
  console.debug("rebuildTroll", equipped);
  // If you ported the original builders, call buildTroll() here.
}

export function resizeTroll() {
  // handle container resize
}

export function bindAppearanceControls() {
  const controls = [
    ["helmetSelect", "helmet"],
    ["armorSelect", "armor"],
    ["weaponSelect", "weapon"],
    ["skinSelect", "skin"],
    ["hairSelect", "hair"],
  ];

  for (const [selectId, key] of controls) {
    const el = document.getElementById(selectId);
    if (!el) continue;
    el.addEventListener("change", () => {
      const game = getState();
      const equipped = { ...game.equipped, [key]: el.value };
      // caller should setState + saveState + rebuildTroll
      el.dispatchEvent(
        new CustomEvent("appearance-change", { detail: { key, value: el.value } })
      );
      rebuildTroll();
    });
  }
}

export function populateAppearanceSelects() {
  const game = getState();
  const types = ["helmet", "armor", "weapon"];
  for (const type of types) {
    const select = document.getElementById(`${type}Select`);
    if (!select) continue;
    // filled by shop/catalog in UI layer
  }
}
