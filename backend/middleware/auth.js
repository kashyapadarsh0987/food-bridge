const jwt = require("jsonwebtoken");
const User = require("../models/User");

const SUSPENDED_MESSAGE = "This account is suspended. Please contact the FoodBridge team.";

// Checks the login token, then that the account still exists and isn't suspended.
// The role comes from the database, so a change made by an admin takes effect at once.
const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }
  let decoded;
  try {
    const token = authHeader.split(" ")[1];
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ message: "Not authorized, token invalid" });
  }
  try {
    const account = await User.findById(decoded.id).select("role suspended").lean();
    if (!account) return res.status(401).json({ message: "Not authorized, account not found" });
    if (account.suspended) return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });
    req.user = { ...decoded, role: account.role };
    next();
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Forbidden: insufficient role" });
  }
  next();
};

module.exports = { protect, authorize, SUSPENDED_MESSAGE };
