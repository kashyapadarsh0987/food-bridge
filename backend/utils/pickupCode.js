const crypto = require("crypto");

// Random 4-digit code like "0427".
const newPickupCode = () => String(crypto.randomInt(0, 10000)).padStart(4, "0");

// Wrong tries allowed before the donor has to make a new code.
const MAX_PICKUP_ATTEMPTS = 5;

const codesMatch = (a, b) => {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = { newPickupCode, MAX_PICKUP_ATTEMPTS, codesMatch };
