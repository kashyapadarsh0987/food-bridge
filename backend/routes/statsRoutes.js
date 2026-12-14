const express = require("express");
const Donation = require("../models/Donation");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { summarise, RESCUED_STATUSES } = require("../utils/impact");

const router = express.Router();

const FIELDS = "status estimatedMeals weightKg quantity donor claimedBy";
const REPORT_FIELDS = `${FIELDS} foodType createdAt pickedUpAt deliveredAt`;

// Small cache so the public landing page can't hammer the database.
let cache = { at: 0, data: null };
const CACHE_MS = 60 * 1000;

// Public: platform-wide impact for the landing page.
router.get("/impact", async (req, res) => {
  try {
    if (cache.data && Date.now() - cache.at < CACHE_MS) return res.json(cache.data);
    const [donations, verifiedNgos, donors] = await Promise.all([
      Donation.find().select(FIELDS).lean(),
      User.countDocuments({ role: "receiver", isVerified: true }),
      User.countDocuments({ role: "donor" }),
    ]);
    const data = { ...summarise(donations), verifiedNgos, donors };
    cache = { at: Date.now(), data };
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Logged in: impact for my own dashboard.
router.get("/me", protect, async (req, res) => {
  try {
    const { id, role } = req.user;
    if (role === "donor") {
      const donations = await Donation.find({ donor: id }).select(FIELDS).lean();
      return res.json({ role, ...summarise(donations) });
    }
    if (role === "receiver") {
      const donations = await Donation.find({ claimedBy: id }).select(FIELDS).lean();
      const s = summarise(donations);
      return res.json({
        role,
        ...s,
        activePickups: donations.filter((d) => d.status === "claimed").length,
        pickupsDone: donations.filter((d) => RESCUED_STATUSES.includes(d.status)).length,
      });
    }
    const donations = await Donation.find().select(FIELDS).lean();
    return res.json({ role, ...summarise(donations) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Donor: numbers for the downloadable impact certificate.
router.get("/report", protect, async (req, res) => {
  try {
    if (req.user.role !== "donor") return res.status(403).json({ message: "Impact reports are for donors" });
    const [user, donations] = await Promise.all([
      User.findById(req.user.id).select("name createdAt").lean(),
      Donation.find({ donor: req.user.id }).select(REPORT_FIELDS).lean(),
    ]);
    if (!user) return res.status(404).json({ message: "User not found" });
    const rescued = donations.filter((d) => RESCUED_STATUSES.includes(d.status));
    const dates = rescued.map((d) => new Date(d.deliveredAt || d.pickedUpAt || d.createdAt).getTime()).filter(Boolean);
    const ngos = new Set(rescued.map((d) => String(d.claimedBy)).filter((id) => id !== "null"));
    res.json({
      name: user.name,
      memberSince: user.createdAt,
      ...summarise(donations),
      ngosHelped: ngos.size,
      firstRescue: dates.length ? new Date(Math.min(...dates)) : null,
      lastRescue: dates.length ? new Date(Math.max(...dates)) : null,
      generatedAt: new Date(),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
