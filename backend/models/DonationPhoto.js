const mongoose = require("mongoose");

// Stores one compressed photo per donation inside MongoDB, so photos work on
// hosts without a persistent disk (like Render's free tier) and need no extra service.
const donationPhotoSchema = new mongoose.Schema(
  {
    donation: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", required: true, unique: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DonationPhoto", donationPhotoSchema);
