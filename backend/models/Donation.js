const mongoose = require("mongoose");

// Donation lifecycle:
//   available -> requested (an NGO asked for it) -> claimed (donor approved one NGO)
//   -> picked_up (NGO confirmed pickup) -> delivered (NGO confirmed the food was served)
// "completed" is an older value kept so existing records stay valid; it is treated as delivered.
const DONATION_STATUSES = ["available", "requested", "claimed", "picked_up", "delivered", "completed"];

const donationSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    foodType: { type: String, required: true },
    quantity: { type: String, required: true },
    description: { type: String },
    pickupAddress: { type: String, required: true },
    expiryTime: { type: Date, required: true },
    status: {
      type: String,
      enum: DONATION_STATUSES,
      default: "available",
    },
    claimedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    estimatedMeals: { type: Number, default: null },
    safetyTip: { type: String, default: null },
    urgency: { type: String, enum: ["Urgent", "Moderate", "Low"], default: "Moderate" },
    urgencyReason: { type: String, default: null },

    // Optional approximate weight, used for the "kg of food rescued" impact number.
    weightKg: { type: Number, default: null },
    // Optional pickup pin for the map (WGS84 latitude/longitude).
    location: {
      lat: { type: Number },
      lng: { type: Number },
      // True when the pin was placed from a town-level address, not an exact spot.
      approx: { type: Boolean },
    },
    // The photo itself lives in the DonationPhoto collection so donation lists stay small.
    hasPhoto: { type: Boolean, default: false },

    // 4-digit code the donor shows at pickup; the NGO must enter it to confirm the pickup.
    // Never sent to anyone but the donor (select: false keeps it out of normal queries).
    pickupCode: { type: String, default: null, select: false },
    pickupCodeAttempts: { type: Number, default: 0, select: false },

    // Tracking timestamps.
    requestedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Donation = mongoose.model("Donation", donationSchema);
Donation.STATUSES = DONATION_STATUSES;
module.exports = Donation;
