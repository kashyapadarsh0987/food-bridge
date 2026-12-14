const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Rating = require("../models/Rating");
const { protect } = require("../middleware/auth");
const { trustFor } = require("../utils/trust");

const router = express.Router();

// Ratings and badges for several people at once: ?ids=a,b,c (up to 100).
router.get("/trust", protect, async (req, res) => {
  try {
    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 100);
    res.json(await trustFor(ids));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Public profile card: name, role, rating, badges and recent reviews. No email or phone.
router.get("/:id/profile", protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "User not found" });
    const user = await User.findById(req.params.id).select("name role isVerified createdAt").lean();
    if (!user || user.role === "admin") return res.status(404).json({ message: "User not found" });
    const [trust, reviews] = await Promise.all([
      trustFor([user._id]),
      Rating.find({ to: user._id }).sort({ createdAt: -1 }).limit(10).populate("from", "name").lean(),
    ]);
    res.json({
      _id: user._id,
      name: user.name,
      role: user.role,
      isVerified: user.isVerified,
      memberSince: user.createdAt,
      trust: trust[String(user._id)] || null,
      reviews: reviews.map((r) => ({
        _id: r._id,
        stars: r.stars,
        comment: r.comment,
        fromName: r.from?.name || "",
        fromRole: r.fromRole,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
