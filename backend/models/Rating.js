const mongoose = require("mongoose");

// After a delivery, the donor rates the NGO and the NGO rates the donor (once each).
const ratingSchema = new mongoose.Schema(
  {
    donation: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fromRole: { type: String, enum: ["donor", "receiver"], required: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true }
);

ratingSchema.index({ donation: 1, from: 1 }, { unique: true });

module.exports = mongoose.model("Rating", ratingSchema);
