const express = require("express");
const User = require("../models/User");
const Donation = require("../models/Donation");
const { protect, authorize } = require("../middleware/auth");
const { notifyReceiverVerified } = require("../services/email");

const router = express.Router();
router.get("/unverified", protect, authorize("admin"), async (req, res) => {
  try {
    const users = await User.find({ role: "receiver", isVerified: false }).select("-password");
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
router.patch("/verify/:id", protect, authorize("admin"), async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isVerified: true },
      { returnDocument: "after" }
    ).select("-password");

    if (!user) return res.status(404).json({ message: "User not found" });

    notifyReceiverVerified({ user });

    res.json({ message: "User verified successfully", user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Everyone on the platform, newest first, with how many donations each donor posted.
router.get("/users", protect, authorize("admin"), async (req, res) => {
  try {
    const filter = {};
    if (["donor", "receiver", "admin"].includes(req.query.role)) filter.role = req.query.role;
    const [users, counts] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).limit(1000).lean(),
      Donation.aggregate([{ $group: { _id: "$donor", donations: { $sum: 1 } } }]),
    ]);
    const byDonor = new Map(counts.map((c) => [String(c._id), c.donations]));
    res.json(users.map((u) => ({ ...u, donations: byDonor.get(String(u._id)) || 0 })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;