const express = require("express");
const mongoose = require("mongoose");
const Donation = require("../models/Donation");
const Rating = require("../models/Rating");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

const DONE = ["delivered", "completed"];

// Who I rate for this donation, or null if I'm not part of it.
const counterpart = (donation, me) => {
  if (String(donation.donor) === me) return { to: donation.claimedBy, fromRole: "donor" };
  if (donation.claimedBy && String(donation.claimedBy) === me) return { to: donation.donor, fromRole: "receiver" };
  return null;
};

// Delivered donations I took part in and haven't rated yet (newest first, last 90 days).
router.get("/pending", protect, authorize("donor", "receiver"), async (req, res) => {
  try {
    const me = req.user.id;
    const field = req.user.role === "donor" ? "donor" : "claimedBy";
    const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
    const donations = await Donation.find({ [field]: me, status: { $in: DONE }, claimedBy: { $ne: null }, updatedAt: { $gt: since } })
      .select("foodType quantity deliveredAt donor claimedBy")
      .populate("donor", "name")
      .populate("claimedBy", "name")
      .sort({ deliveredAt: -1 })
      .limit(20)
      .lean();
    const rated = await Rating.find({ from: me, donation: { $in: donations.map((d) => d._id) } }).select("donation").lean();
    const done = new Set(rated.map((r) => String(r.donation)));
    res.json(
      donations
        .filter((d) => !done.has(String(d._id)))
        .map((d) => ({
          donationId: d._id,
          foodType: d.foodType,
          quantity: d.quantity,
          deliveredAt: d.deliveredAt,
          other: req.user.role === "donor" ? d.claimedBy : d.donor,
        }))
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// My rating for a donation and the rating I received for it.
router.get("/donation/:donationId", protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.donationId)) return res.status(404).json({ message: "Donation not found" });
    const donation = await Donation.findById(req.params.donationId).select("donor claimedBy status").lean();
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    if (!counterpart(donation, req.user.id)) return res.status(403).json({ message: "Not your donation" });
    const ratings = await Rating.find({ donation: donation._id }).select("from stars comment createdAt").lean();
    const mine = ratings.find((r) => String(r.from) === req.user.id) || null;
    const theirs = ratings.find((r) => String(r.from) !== req.user.id) || null;
    res.json({ canRate: DONE.includes(donation.status) && !mine, mine, theirs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/:donationId", protect, authorize("donor", "receiver"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.donationId)) return res.status(404).json({ message: "Donation not found" });
    const donation = await Donation.findById(req.params.donationId).select("donor claimedBy status").lean();
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    const side = counterpart(donation, req.user.id);
    if (!side || !side.to) return res.status(403).json({ message: "Only the donor and the NGO can rate this pickup" });
    if (!DONE.includes(donation.status)) return res.status(400).json({ message: "You can rate once the food is delivered" });

    const stars = Math.round(Number(req.body?.stars));
    if (!(stars >= 1 && stars <= 5)) return res.status(400).json({ message: "Choose 1 to 5 stars" });
    const comment = String(req.body?.comment || "").trim().slice(0, 500);

    const exists = await Rating.findOne({ donation: donation._id, from: req.user.id });
    if (exists) return res.status(400).json({ message: "You already rated this pickup" });
    const rating = await Rating.create({ donation: donation._id, from: req.user.id, to: side.to, fromRole: side.fromRole, stars, comment });
    res.status(201).json(rating);
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ message: "You already rated this pickup" });
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
