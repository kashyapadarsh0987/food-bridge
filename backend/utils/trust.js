const mongoose = require("mongoose");
const User = require("../models/User");
const Donation = require("../models/Donation");
const Rating = require("../models/Rating");
const { RESCUED_STATUSES } = require("./impact");

// Meal milestones, highest first. Only the highest one reached is shown.
const MEAL_MILESTONES = [500, 100, 50, 10];

// Badge keys are translated in the frontend.
const badgesFor = ({ role, isVerified, avg, count, meals, rescued }) => {
  const badges = [];
  if (role === "receiver" && isVerified) badges.push("verified");
  if (role === "donor" && rescued >= 3 && (count === 0 || avg >= 4)) badges.push("trusted_donor");
  if (count >= 3 && avg >= 4.5) badges.push("top_rated");
  const milestone = MEAL_MILESTONES.find((m) => meals >= m);
  if (milestone) badges.push(`meals_${milestone}`);
  return badges;
};

const toObjectIds = (ids) =>
  [...new Set(ids.map(String))].filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(id));

// Rating average, meals saved and badges for a list of user ids. Returns { [id]: summary }.
const trustFor = async (ids) => {
  const oids = toObjectIds(ids);
  if (!oids.length) return {};
  const [users, ratings, asDonor, asReceiver] = await Promise.all([
    User.find({ _id: { $in: oids } }).select("role isVerified").lean(),
    Rating.aggregate([
      { $match: { to: { $in: oids } } },
      { $group: { _id: "$to", avg: { $avg: "$stars" }, count: { $sum: 1 } } },
    ]),
    Donation.aggregate([
      { $match: { donor: { $in: oids }, status: { $in: RESCUED_STATUSES } } },
      { $group: { _id: "$donor", meals: { $sum: { $ifNull: ["$estimatedMeals", 0] } }, rescued: { $sum: 1 } } },
    ]),
    Donation.aggregate([
      { $match: { claimedBy: { $in: oids }, status: { $in: RESCUED_STATUSES } } },
      { $group: { _id: "$claimedBy", meals: { $sum: { $ifNull: ["$estimatedMeals", 0] } }, rescued: { $sum: 1 } } },
    ]),
  ]);
  const byId = (rows) => new Map(rows.map((r) => [String(r._id), r]));
  const r = byId(ratings);
  const d = byId(asDonor);
  const n = byId(asReceiver);

  const out = {};
  for (const u of users) {
    const id = String(u._id);
    const rating = r.get(id);
    const work = (u.role === "receiver" ? n : d).get(id);
    const summary = {
      role: u.role,
      isVerified: !!u.isVerified,
      avg: rating ? Math.round(rating.avg * 10) / 10 : null,
      count: rating ? rating.count : 0,
      meals: work ? Math.round(work.meals) : 0,
      rescued: work ? work.rescued : 0,
    };
    out[id] = { ...summary, badges: badgesFor(summary) };
  }
  return out;
};

module.exports = { trustFor, badgesFor };
