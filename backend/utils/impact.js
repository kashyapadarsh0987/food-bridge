// Helpers for the impact numbers (meals and kilograms of food rescued).

// Statuses that count as "rescued": the NGO has collected the food.
const RESCUED_STATUSES = ["picked_up", "delivered", "completed"];

// Roughly 2.5 kg of CO2-equivalent is avoided for every kg of food that isn't wasted
// (a widely used estimate based on FAO food-waste footprint figures).
const CO2_PER_KG = 2.5;

// Roughly 0.4 kg of food per meal, used only when no weight is known.
const KG_PER_MEAL = 0.4;

// Read a weight out of free text like "10 kg", "500 g", "2.5 kgs" or "5 litres".
const parseKgFromQuantity = (quantity) => {
  if (!quantity) return null;
  const text = String(quantity).toLowerCase();
  const kg = text.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|kilogram|kilograms)\b/);
  if (kg) return parseFloat(kg[1]);
  const g = text.match(/(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams)\b/);
  if (g) return parseFloat(g[1]) / 1000;
  const l = text.match(/(\d+(?:\.\d+)?)\s*(l|ltr|ltrs|litre|litres|liter|liters)\b/);
  if (l) return parseFloat(l[1]);
  return null;
};

const donationKg = (d) => {
  if (Number(d.weightKg) > 0) return Number(d.weightKg);
  const parsed = parseKgFromQuantity(d.quantity);
  if (parsed) return parsed;
  if (Number(d.estimatedMeals) > 0) return Number(d.estimatedMeals) * KG_PER_MEAL;
  return 0;
};

const summarise = (donations) => {
  const rescued = donations.filter((d) => RESCUED_STATUSES.includes(d.status));
  const meals = rescued.reduce((s, d) => s + (Number(d.estimatedMeals) || 0), 0);
  const kg = rescued.reduce((s, d) => s + donationKg(d), 0);
  return {
    totalDonations: donations.length,
    donationsRescued: rescued.length,
    mealsRescued: Math.round(meals),
    kgRescued: Math.round(kg * 10) / 10,
    co2Kg: Math.round(kg * CO2_PER_KG),
  };
};

module.exports = { RESCUED_STATUSES, CO2_PER_KG, parseKgFromQuantity, donationKg, summarise };
