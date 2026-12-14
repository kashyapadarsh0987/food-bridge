const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["donor", "receiver", "admin"], required: true },
    phone: { type: String },
    isVerified: { type: Boolean, default: false },
    // Set by an admin. A suspended account can't log in or use the app until it is restored.
    suspended: { type: Boolean, default: false },
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);