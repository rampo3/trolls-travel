/**
 * Cosmetic catalog — single place to add/edit items.
 * Prices and ownership are still client-side for now.
 */

export const cosmetics = [
  // Helmets
  { id: "helmet-none", type: "helmet", name: "Без шлема", description: "Естественный вид путешественника.", icon: "♟", price: 0 },
  { id: "helmet-normal", type: "helmet", name: "Обычный шлем", description: "Простой кожаный шлем для первых вылазок.", icon: "🪖", price: 40 },
  { id: "helmet-iron", type: "helmet", name: "Рыцарский железный шлем", description: "Стальная полусфера с защитой носа.", icon: "⛑", price: 100 },
  { id: "helmet-viking", type: "helmet", name: "Шлем викингов", description: "Кованый шлем с парой загнутых рогов.", icon: "🪓", price: 150 },
  { id: "helmet-crown", type: "helmet", name: "Корона", description: "Золотая корона для повелителя округа.", icon: "♛", price: 250 },
  { id: "helmet-oni", type: "helmet", name: "Маска они", description: "Красная демоническая маска с клыками.", icon: "👹", price: 275 },

  // Armor
  { id: "armor-none", type: "armor", name: "Без брони", description: "Свободный вид для тролля-путешественника.", icon: "—", price: 0 },
  { id: "armor-leather", type: "armor", name: "Кожаный доспех", description: "Лёгкая защита из дублёной кожи.", icon: "🛡", price: 60 },
  { id: "armor-chain", type: "armor", name: "Кольчуга", description: "Плетёные кольца на ткани.", icon: "⛓", price: 120 },
  { id: "armor-plate", type: "armor", name: "Латный нагрудник", description: "Тяжёлая металлическая защита.", icon: "🦺", price: 200 },

  // Weapons
  { id: "weapon-none", type: "weapon", name: "Без оружия", description: "Руки свободны для исследования.", icon: "—", price: 0 },
  { id: "weapon-club", type: "weapon", name: "Дубина", description: "Простое, но надёжное оружие.", icon: "🏏", price: 50 },
  { id: "weapon-axe", type: "weapon", name: "Топор", description: "Универсальный инструмент и оружие.", icon: "🪓", price: 90 },
  { id: "weapon-sword", type: "weapon", name: "Меч", description: "Классическое оружие искателя приключений.", icon: "⚔", price: 160 },
];

export const skinColors = {
  "skin-default": "#6bbf6b",
  "skin-stone": "#8a8f7a",
  "skin-ember": "#c45c4a",
  "skin-frost": "#7eb8c9",
};

export const hairColors = {
  "hair-default": "#2c2a28",
  "hair-fire": "#d35400",
  "hair-ice": "#aed6f1",
  "hair-gold": "#f4d03f",
};

export function catalogItem(id) {
  return cosmetics.find((item) => item.id === id) || null;
}

export function itemsByType(type) {
  return cosmetics.filter((item) => item.type === type);
}
