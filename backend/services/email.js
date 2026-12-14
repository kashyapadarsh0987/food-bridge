// Email alerts. Works with either:
//   - Brevo's HTTP API (BREVO_API_KEY): works on Render's free tier, which blocks SMTP ports.
//   - Any SMTP server (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS): e.g. a Gmail app password,
//     for local development or paid hosting.
// If neither is set, emails are skipped and logged, and the app keeps working.
const nodemailer = require("nodemailer");

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
};

// EMAIL_FROM can be "FoodBridge <you@example.com>" or just "you@example.com".
const parseFrom = () => {
  const raw = process.env.EMAIL_FROM || process.env.SMTP_USER || "";
  const m = raw.match(/^\s*(.*?)\s*<\s*([^>]+)\s*>\s*$/);
  if (m) return { name: m[1] || "FoodBridge", email: m[2] };
  return { name: "FoodBridge", email: raw.trim() };
};

const emailConfigured = () => !!(process.env.BREVO_API_KEY || process.env.SMTP_HOST);

const sendEmail = async ({ to, subject, text, html }) => {
  if (!to) return { skipped: true };
  if (!emailConfigured()) {
    console.log(`[email] skipped, no email service configured: "${subject}"`);
    return { skipped: true };
  }
  const from = parseFrom();
  if (!from.email) {
    console.warn("[email] skipped, EMAIL_FROM is not set");
    return { skipped: true };
  }

  if (process.env.BREVO_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: from,
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Brevo responded ${res.status}: ${body.slice(0, 200)}`);
    }
    return { sent: true };
  }

  await getTransporter().sendMail({ from: `"${from.name}" <${from.email}>`, to, subject, text, html });
  return { sent: true };
};

// Never let an email problem break the API response.
const sendInBackground = (message) => {
  sendEmail(message).catch((err) => console.error("[email] failed:", err.message));
};

const escapeHtml = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const appLink = (path) => {
  const base = (process.env.APP_URL || "").replace(/\/+$/, "");
  return base ? `${base}${path}` : "";
};

const layout = (heading, paragraphs, cta) => {
  const link = cta && cta.href;
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif;color:#0f172a">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <p style="margin:0 0 16px;font-weight:700;color:#059669;font-size:18px">FoodBridge</p>
    <div style="background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px">
      <h1 style="margin:0 0 12px;font-size:20px">${escapeHtml(heading)}</h1>
      ${paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.6;color:#334155">${escapeHtml(p)}</p>`).join("")}
      ${link ? `<p style="margin:20px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:#059669;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">${escapeHtml(cta.label)}</a></p>` : ""}
    </div>
    <p style="margin:16px 0 0;font-size:12px;color:#94a3b8">You're getting this because you use FoodBridge.</p>
  </div></body></html>`;
  const text = [heading, "", ...paragraphs, link ? `\n${cta.label}: ${link}` : ""].join("\n");
  return { html, text };
};

// Donor: someone requested their food.
const notifyDonorOfRequest = ({ donor, receiver, donation }) => {
  if (!donor?.email) return;
  const { html, text } = layout(
    `${receiver?.name || "An NGO"} requested your ${donation.foodType}`,
    [
      `Hi ${donor.name || "there"},`,
      `${receiver?.name || "A verified receiver"} would like to pick up your donation: ${donation.foodType} (${donation.quantity}).`,
      "Open FoodBridge to review the request and approve who collects it.",
    ],
    { label: "Review requests", href: appLink("/donations") }
  );
  sendInBackground({ to: donor.email, subject: `New pickup request for your ${donation.foodType}`, text, html });
};

// NGO/receiver: the donor approved their request.
const notifyReceiverOfApproval = ({ receiver, donor, donation }) => {
  if (!receiver?.email) return;
  const lines = [
    `Hi ${receiver.name || "there"},`,
    `${donor?.name || "The donor"} approved your request for ${donation.foodType} (${donation.quantity}).`,
    `Pickup address: ${donation.pickupAddress}`,
  ];
  if (donor?.phone) lines.push(`Donor phone: ${donor.phone}`);
  lines.push("At pickup, ask the donor for their 4-digit pickup code, then open My requests, tap Confirm pickup and enter the code.");
  const { html, text } = layout("Your pickup request was approved", lines, {
    label: "Open My requests",
    href: appLink("/my-requests"),
  });
  sendInBackground({ to: receiver.email, subject: `Approved: pick up ${donation.foodType}`, text, html });
};

// NGO/receiver: an admin verified their account.
const notifyReceiverVerified = ({ user }) => {
  if (!user?.email) return;
  const { html, text } = layout(
    "Your FoodBridge account is verified",
    [
      `Hi ${user.name || "there"},`,
      "An admin has verified your organisation. You can now request food donations.",
      "Log out and back in if you were already signed in.",
    ],
    { label: "Find food to collect", href: appLink("/donations") }
  );
  sendInBackground({ to: user.email, subject: "You're verified on FoodBridge", text, html });
};

module.exports = {
  sendEmail,
  emailConfigured,
  notifyDonorOfRequest,
  notifyReceiverOfApproval,
  notifyReceiverVerified,
};
