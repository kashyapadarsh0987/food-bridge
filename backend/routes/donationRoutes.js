const express = require("express");
const Donation = require("../models/Donation");
const DonationPhoto = require("../models/DonationPhoto");
const { protect, authorize } = require("../middleware/auth");
const estimateMeals = require("../utils/estimateMeals");
const classifyUrgency = require("../utils/classifyUrgency");
const geocodeAddress = require("../utils/geocode");

const router = express.Router();

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB after decoding

// Accepts a data URL like "data:image/jpeg;base64,...". Returns { contentType, data } or throws.
const parsePhoto = (photo) => {
  const m = typeof photo === "string" && photo.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
  if (!m) throw new Error("Photo must be a JPG, PNG or WebP image");
  const data = Buffer.from(m[2], "base64");
  if (!data.length) throw new Error("Photo is empty");
  if (data.length > MAX_PHOTO_BYTES) throw new Error("Photo must be smaller than 2 MB");
  return { contentType: m[1], data };
};

const parseLocation = (loc) => {
  if (!loc || typeof loc !== "object") return undefined;
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  return { lat, lng, approx: false };
};

const parseWeight = (w) => {
  const n = Number(w);
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
};

router.get("/", protect, async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate("donor", "name email phone")
      .populate("claimedBy", "name")
      .sort({ createdAt: -1 });
    res.json(donations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public so <img> tags can load it without an auth header. Photos are food pictures only.
router.get("/:id/photo", async (req, res) => {
  try {
    const photo = await DonationPhoto.findOne({ donation: req.params.id });
    if (!photo) return res.status(404).json({ message: "No photo for this donation" });
    res.set("Content-Type", photo.contentType);
    res.set("Cache-Control", "public, max-age=86400");
    res.send(photo.data);
  } catch (err) {
    res.status(400).json({ message: "Invalid donation id" });
  }
});

router.post("/", protect, authorize("donor"), async (req, res) => {
  try {
    const { foodType, quantity, description, pickupAddress, expiryTime } = req.body;

    let photo = null;
    if (req.body.photo) {
      try {
        photo = parsePhoto(req.body.photo);
      } catch (err) {
        return res.status(400).json({ message: err.message });
      }
    }

    const [{ estimatedMeals, safetyTip }, { urgency, reason }, location] = await Promise.all([
      estimateMeals(foodType, quantity),
      classifyUrgency(foodType, expiryTime),
      // No pin from the donor? Place it on the map from the address instead.
      parseLocation(req.body.location) || geocodeAddress(pickupAddress),
    ]);

    const donation = await Donation.create({
      foodType,
      quantity,
      description,
      pickupAddress,
      expiryTime,
      weightKg: parseWeight(req.body.weightKg),
      location: location || undefined,
      donor: req.user.id,
      estimatedMeals,
      safetyTip,
      urgency,
      urgencyReason: reason,
    });

    if (photo) {
      try {
        await DonationPhoto.create({ donation: donation._id, ...photo });
        donation.hasPhoto = true;
        await donation.save();
      } catch (err) {
        console.error("Saving photo failed:", err.message);
      }
    }

    const populated = await donation.populate("donor", "name email");
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
