// Admin accounts are set by the ADMIN_EMAILS environment variable (comma-separated).
// Anyone who registers normally with one of these emails becomes an admin the next
// time they log in. Nobody can pick "admin" on the public sign-up form.
const adminEmails = () =>
  (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const isAdminEmail = (email) => !!email && adminEmails().includes(String(email).trim().toLowerCase());

module.exports = { adminEmails, isAdminEmail };
