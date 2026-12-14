const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isAdminEmail } = require("../utils/admins");
const { SUSPENDED_MESSAGE } = require("../middleware/auth");

const PUBLIC_ROLES = ["donor", "receiver"];

const router = express.Router();
router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }
    // Admins can't be created from the sign-up form; see ADMIN_EMAILS.
    if (!PUBLIC_ROLES.includes(role)) {
      return res.status(400).json({ message: "Choose donor or receiver" });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: "Email already registered" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const isVerified = role === "receiver" ? false : true;

    const user = await User.create({ name, email, password: hashedPassword, role, phone, isVerified });

    res.status(201).json({ message: "Registered successfully", userId: user._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});


router.post("/login", async (req, res) => {
  try {
    const { email, password, portal } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });

    // Promote accounts listed in ADMIN_EMAILS.
    if (isAdminEmail(user.email) && (user.role !== "admin" || !user.isVerified || user.suspended)) {
      user.role = "admin";
      user.isVerified = true;
      user.suspended = false;
      await user.save();
    }

    if (user.suspended) return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });

    // The admin login page only lets admins in. Nobody becomes an admin from here.
    if (portal === "admin" && user.role !== "admin") {
      return res.status(403).json({ message: "This account doesn't have admin access. Please use the regular login." });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isVerified: user.isVerified },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;