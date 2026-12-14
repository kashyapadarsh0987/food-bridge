const express = require("express");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const DonationPhoto = require("../models/DonationPhoto");
const { protect, authorize } = require("../middleware/auth");
const estimateMeals = require("../utils/estimateMeals");
const classifyUrgency = require("../utils/classifyUrgency");
const geocodeAddress = require("../utils/geocode");
const { newPickupCode } = require("../utils/pickupCode");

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
    const isDonor = req.user.role === "donor";
    const isAdmin = req.user.role === "admin";
    const all = await Donation.find()
      .select(isDonor ? "+pickupCode" : "")
      .populate("donor", "name email phone suspended")
      .populate("claimedBy", "name")
      .sort({ createdAt: -1 })
      .lean();

    // Open donations from a suspended donor are hidden from everyone but admins.
    const donations = all.filter(
      (d) => isAdmin || !d.donor?.suspended || !["available", "requested"].includes(d.status) || String(d.donor?._id) === req.user.id
    );
    if (!isAdmin) for (const d of donations) if (d.donor) delete d.donor.suspended;

    // Only the donor sees the pickup code and which request was approved (for the chat).
    const mineIds = [];
    for (const d of donations) {
      const mine = isDonor && String(d.donor?._id) === req.user.id;
      if (mine) mineIds.push(d._id);
      if (!mine || d.status !== "claimed") {
        delete d.pickupCode;
      } else if (!d.pickupCode) {
        // Approved before pickup codes existed: give it one now.
        d.pickupCode = newPickupCode();
        await Donation.updateOne({ _id: d._id, pickupCode: null }, { pickupCode: d.pickupCode, pickupCodeAttempts: 0 });
      }
    }
    if (mineIds.length) {
      const approved = await Request.find({ donation: { $in: mineIds }, status: "approved" }).select("donation").lean();
      const byDonation = new Map(approved.map((r) => [String(r.donation), String(r._id)]));
      for (const d of donations) {
        const id = byDonation.get(String(d._id));
        if (id) d.approvedRequestId = id;
      }
    }
    res.json(donations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Donor: make a new pickup code (for example after too many wrong tries).
router.post("/:id/pickup-code", protect, authorize("donor"), async (req, res) => {
  try {
    const pickupCode = newPickupCode();
    const donation = await Donation.findOneAndUpdate(
      { _id: req.params.id, donor: req.user.id, status: "claimed" },
      { pickupCode, pickupCodeAttempts: 0 },
      { returnDocument: "after" }
    );
    if (!donation) return res.status(400).json({ message: "A pickup code is only needed while a pickup is waiting" });
    res.json({ pickupCode });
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
