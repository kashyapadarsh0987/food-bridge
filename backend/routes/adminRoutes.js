const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const Rating = require("../models/Rating");
const { protect, authorize } = require("../middleware/auth");
const { notifyReceiverVerified } = require("../services/email");
const { summarise, donationKg, RESCUED_STATUSES } = require("../utils/impact");
const { isAdminEmail } = require("../utils/admins");

const router = express.Router();
const DAY = 86400000;
const OPEN_STATUSES = ["available", "requested"];

// Every route in this file is for admins only.
router.use(protect, authorize("admin"));

router.get("/unverified", async (req, res) => {
  try {
    const users = await User.find({ role: "receiver", isVerified: false }).select("-password");
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch("/verify/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "User not found" });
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

// Platform totals for the admin overview. Recent timestamps are sent raw so the
// browser can group them by day in the admin's own time zone.
router.get("/overview", async (req, res) => {
  try {
    const since = new Date(Date.now() - 30 * DAY);
    const [users, donations, requestCounts, ratingStats] = await Promise.all([
      User.find().select("name role isVerified suspended createdAt").lean(),
      Donation.find()
        .select("status estimatedMeals weightKg quantity donor claimedBy createdAt pickedUpAt deliveredAt expiryTime urgency")
        .lean(),
      Request.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      Rating.aggregate([
        { $group: { _id: null, avg: { $avg: "$stars" }, count: { $sum: 1 }, low: { $sum: { $cond: [{ $lte: ["$stars", 2] }, 1, 0] } } } },
      ]),
    ]);

    const now = Date.now();
    const byStatus = { available: 0, requested: 0, claimed: 0, picked_up: 0, delivered: 0 };
    for (const d of donations) {
      const s = d.status === "completed" ? "delivered" : d.status;
      if (s in byStatus) byStatus[s] += 1;
    }
    const open = donations.filter((d) => OPEN_STATUSES.includes(d.status));
    const names = new Map(users.map((u) => [String(u._id), u.name]));

    // Top donors and NGOs by meals rescued.
    const tally = (key) => {
      const m = new Map();
      for (const d of donations) {
        if (!RESCUED_STATUSES.includes(d.status) || !d[key]) continue;
        const id = String(d[key]);
        const row = m.get(id) || { _id: id, name: names.get(id) || "", rescued: 0, meals: 0, kg: 0 };
        row.rescued += 1;
        row.meals += Number(d.estimatedMeals) || 0;
        row.kg += donationKg(d);
        m.set(id, row);
      }
      return [...m.values()]
        .sort((a, b) => b.meals - a.meals || b.rescued - a.rescued)
        .slice(0, 5)
        .map((r) => ({ ...r, meals: Math.round(r.meals), kg: Math.round(r.kg * 10) / 10 }));
    };

    const reqs = Object.fromEntries(requestCounts.map((r) => [r._id, r.n]));
    const rating = ratingStats[0] || { avg: null, count: 0, low: 0 };

    res.json({
      users: {
        total: users.length,
        donors: users.filter((u) => u.role === "donor").length,
        receivers: users.filter((u) => u.role === "receiver").length,
        verifiedReceivers: users.filter((u) => u.role === "receiver" && u.isVerified).length,
        pendingReceivers: users.filter((u) => u.role === "receiver" && !u.isVerified && !u.suspended).length,
        admins: users.filter((u) => u.role === "admin").length,
        suspended: users.filter((u) => u.suspended).length,
        newThisWeek: users.filter((u) => u.createdAt && now - new Date(u.createdAt) < 7 * DAY).length,
      },
      donations: {
        byStatus,
        open: open.length,
        urgentOpen: open.filter((d) => d.urgency === "Urgent" && new Date(d.expiryTime) > now).length,
        expiredOpen: open.filter((d) => d.expiryTime && new Date(d.expiryTime) <= now).length,
        waitingPickup: byStatus.claimed,
      },
      impact: summarise(donations),
      requests: {
        total: (reqs.pending || 0) + (reqs.approved || 0) + (reqs.rejected || 0),
        pending: reqs.pending || 0,
        approved: reqs.approved || 0,
        rejected: reqs.rejected || 0,
      },
      ratings: {
        count: rating.count,
        avg: rating.avg ? Math.round(rating.avg * 10) / 10 : null,
        low: rating.low,
      },
      topDonors: tally("donor"),
      topNgos: tally("claimedBy"),
      recent: {
        donations: donations.filter((d) => d.createdAt >= since).map((d) => ({ createdAt: d.createdAt })),
        rescued: donations
          .filter((d) => RESCUED_STATUSES.includes(d.status) && (d.pickedUpAt || d.deliveredAt) >= since)
          .map((d) => ({ at: d.pickedUpAt || d.deliveredAt })),
        signups: users.filter((u) => u.createdAt >= since).map((u) => ({ createdAt: u.createdAt, role: u.role })),
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Everyone on the platform, newest first, with donation, pickup and rating counts.
router.get("/users", async (req, res) => {
  try {
    const filter = {};
    if (["donor", "receiver", "admin"].includes(req.query.role)) filter.role = req.query.role;
    const [users, counts, pickups, ratings] = await Promise.all([
      User.find(filter).select("-password").sort({ createdAt: -1 }).limit(1000).lean(),
      Donation.aggregate([{ $group: { _id: "$donor", donations: { $sum: 1 } } }]),
      Donation.aggregate([
        { $match: { claimedBy: { $ne: null } } },
        { $group: { _id: "$claimedBy", pickups: { $sum: 1 } } },
      ]),
      Rating.aggregate([{ $group: { _id: "$to", avg: { $avg: "$stars" }, count: { $sum: 1 } } }]),
    ]);
    const byDonor = new Map(counts.map((c) => [String(c._id), c.donations]));
    const byNgo = new Map(pickups.map((c) => [String(c._id), c.pickups]));
    const byRating = new Map(ratings.map((r) => [String(r._id), r]));
    res.json(
      users.map((u) => {
        const r = byRating.get(String(u._id));
        return {
          ...u,
          donations: byDonor.get(String(u._id)) || 0,
          pickups: byNgo.get(String(u._id)) || 0,
          ratingAvg: r ? Math.round(r.avg * 10) / 10 : null,
          ratingCount: r ? r.count : 0,
          protectedAdmin: u.role === "admin" || isAdminEmail(u.email),
        };
      })
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Suspend or restore a donor or NGO. Admins can't be suspended from here.
router.patch("/users/:id/suspend", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "User not found" });
    const suspend = req.body?.suspended === true;
    if (req.body?.suspended !== true && req.body?.suspended !== false) {
      return res.status(400).json({ message: "Say whether to suspend or restore the account" });
    }
    if (req.params.id === req.user.id) return res.status(400).json({ message: "You can't suspend your own account" });

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin" || isAdminEmail(user.email)) {
      return res.status(400).json({ message: "Admin accounts can't be suspended" });
    }

    user.suspended = suspend;
    user.suspendedAt = suspend ? new Date() : null;
    user.suspendedReason = suspend ? String(req.body?.reason || "").trim().slice(0, 300) : "";
    await user.save();

    const out = user.toObject();
    delete out.password;
    res.json({ message: suspend ? "Account suspended" : "Account restored", user: out });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// All donations with donor, NGO and request counts. No pickup codes.
router.get("/donations", async (req, res) => {
  try {
    const [donations, reqCounts] = await Promise.all([
      Donation.find()
        .populate("donor", "name email phone suspended")
        .populate("claimedBy", "name email phone")
        .sort({ createdAt: -1 })
        .limit(2000)
        .lean(),
      Request.aggregate([
        {
          $group: {
            _id: "$donation",
            total: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          },
        },
      ]),
    ]);
    const counts = new Map(reqCounts.map((c) => [String(c._id), c]));
    res.json(
      donations.map((d) => {
        const c = counts.get(String(d._id));
        return { ...d, requestCount: c ? c.total : 0, pendingRequests: c ? c.pending : 0 };
      })
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// All requests (NGO asks for a donation) with the donation and both sides.
router.get("/requests", async (req, res) => {
  try {
    const filter = {};
    if (["pending", "approved", "rejected"].includes(req.query.status)) filter.status = req.query.status;
    const requests = await Request.find(filter)
      .populate({
        path: "donation",
        select: "foodType quantity status pickupAddress expiryTime donor createdAt approvedAt pickedUpAt deliveredAt estimatedMeals",
        populate: { path: "donor", select: "name email phone" },
      })
      .populate("receiver", "name email phone isVerified suspended")
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();
    res.json(requests.filter((r) => r.donation));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Recent ratings, plus people whose ratings are worth a look.
router.get("/ratings", async (req, res) => {
  try {
    const [ratings, perUser] = await Promise.all([
      Rating.find()
        .populate("from", "name role")
        .populate("to", "name role")
        .populate("donation", "foodType")
        .sort({ createdAt: -1 })
        .limit(300)
        .lean(),
      Rating.aggregate([
        {
          $group: {
            _id: "$to",
            avg: { $avg: "$stars" },
            count: { $sum: 1 },
            low: { $sum: { $cond: [{ $lte: ["$stars", 2] }, 1, 0] } },
            last: { $max: "$createdAt" },
          },
        },
        { $match: { $or: [{ avg: { $lt: 3 } }, { low: { $gte: 2 } }] } },
        { $sort: { avg: 1, low: -1 } },
        { $limit: 50 },
      ]),
    ]);
    const watchUsers = await User.find({ _id: { $in: perUser.map((p) => p._id) } })
      .select("name email role isVerified suspended")
      .lean();
    const byId = new Map(watchUsers.map((u) => [String(u._id), u]));
    res.json({
      ratings: ratings.map((r) => ({
        _id: r._id,
        stars: r.stars,
        comment: r.comment,
        createdAt: r.createdAt,
        fromRole: r.fromRole,
        from: r.from ? { _id: r.from._id, name: r.from.name, role: r.from.role } : null,
        to: r.to ? { _id: r.to._id, name: r.to.name, role: r.to.role } : null,
        foodType: r.donation?.foodType || "",
      })),
      watch: perUser
        .filter((p) => byId.has(String(p._id)))
        .map((p) => ({
          user: byId.get(String(p._id)),
          avg: Math.round(p.avg * 10) / 10,
          count: p.count,
          low: p.low,
          last: p.last,
        })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
