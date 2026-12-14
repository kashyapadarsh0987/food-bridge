const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema(
  {
    donation: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    // When each side last opened the chat for this request, for unread counts.
    donorReadAt: { type: Date, default: null },
    receiverReadAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Request", requestSchema);