// Draws the donor's impact certificate on a canvas and saves it as a PDF.
import { jpegToPdf } from "./pdf";
import { getLang, t } from "../i18n/core";
import { formatDate } from "./format";

const PAGE_W = 842; // A4 landscape, in PDF points
const PAGE_H = 595;
const SCALE = 3; // canvas pixels per point, for a sharp print

const GREEN = "#047857";
const BRAND = "#059669";
const INK = "#0f172a";
const MUTED = "#475569";

const fontStack = () => (getLang() === "hi" ? '"Noto Sans Devanagari", "Inter", sans-serif' : '"Inter", "Noto Sans Devanagari", system-ui, sans-serif');
const serifStack = () => (getLang() === "hi" ? '"Noto Sans Devanagari", serif' : 'Georgia, "Times New Roman", serif');

const nf = (n, d = 0) => Number(n || 0).toLocaleString(getLang() === "hi" ? "en-IN" : undefined, { maximumFractionDigits: d });

const wrap = (ctx, text, maxWidth) => {
  const words = String(text).split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export async function drawCertificate(canvas, report) {
  if (document.fonts?.load) {
    try {
      await Promise.all([
        document.fonts.load('700 40px "Inter"'),
        document.fonts.load('700 40px "Noto Sans Devanagari"'),
        document.fonts.load('400 16px "Noto Sans Devanagari"'),
      ]);
    } catch {
      // Fall back to system fonts.
    }
  }
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  const F = fontStack();
  const cx = PAGE_W / 2;

  // Background and frame.
  const bg = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  bg.addColorStop(0, "#f7fdf9");
  bg.addColorStop(1, "#fffdf6");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, PAGE_W - 44, PAGE_H - 44);
  ctx.strokeStyle = "#a7f3d0";
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, PAGE_W - 64, PAGE_H - 64);
  // Corner leaves.
  ctx.fillStyle = "#d1fae5";
  for (const [x, y] of [[32, 32], [PAGE_W - 32, 32], [32, PAGE_H - 32], [PAGE_W - 32, PAGE_H - 32]]) {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Logo.
  ctx.save();
  ctx.translate(cx - 64, 58);
  ctx.fillStyle = BRAND;
  roundRect(ctx, 0, 0, 30, 30, 8);
  ctx.fill();
  ctx.translate(3, 3);
  ctx.scale(1, 1);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (typeof Path2D !== "undefined") {
    ctx.stroke(new Path2D("M5 19c0-8 6-13 15-13-.6 9.5-5.7 14-12 14-1.1 0-2.1-.3-3-.9"));
    ctx.stroke(new Path2D("M5 21c3-4.5 6.5-7.5 11-9.5"));
  }
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = `700 20px ${F}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("FoodBridge", cx - 26, 74);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // Title.
  ctx.fillStyle = GREEN;
  ctx.font = `600 11px ${F}`;
  const kicker = t("CERTIFICATE OF IMPACT");
  if ("letterSpacing" in ctx && getLang() !== "hi") ctx.letterSpacing = "3px";
  ctx.fillText(kicker, cx, 122);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  ctx.fillStyle = INK;
  ctx.font = `700 34px ${serifStack()}`;
  ctx.fillText(t("Thank you for rescuing food"), cx, 162);

  ctx.fillStyle = MUTED;
  ctx.font = `400 13px ${F}`;
  ctx.fillText(t("Proudly presented to"), cx, 198);

  ctx.fillStyle = INK;
  ctx.font = `700 32px ${F}`;
  const name = report.name || t("FoodBridge donor");
  ctx.fillText(name, cx, 238);
  const nameW = Math.min(Math.max(ctx.measureText(name).width + 40, 220), 520);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - nameW / 2, 252);
  ctx.lineTo(cx + nameW / 2, 252);
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.font = `400 13px ${F}`;
  const para = t("for sharing surplus food through FoodBridge, so it reached people who needed it instead of going to waste.");
  wrap(ctx, para, 540).forEach((line, i) => ctx.fillText(line, cx, 278 + i * 19));

  // Stat boxes.
  const stats = [
    { value: nf(report.mealsRescued), label: t("Meals saved") },
    { value: t("{n} kg", { n: nf(report.kgRescued, 1) }), label: t("Food rescued") },
    { value: t("{n} kg", { n: nf(report.co2Kg) }), label: t("CO₂ avoided") },
  ];
  const boxW = 190;
  const gap = 22;
  const startX = cx - (boxW * 3 + gap * 2) / 2;
  stats.forEach((s, i) => {
    const x = startX + i * (boxW + gap);
    const y = 330;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y, boxW, 92, 14);
    ctx.fill();
    ctx.strokeStyle = "#bbf7d0";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = GREEN;
    ctx.font = `800 30px ${F}`;
    ctx.fillText(s.value, x + boxW / 2, y + 48);
    ctx.fillStyle = MUTED;
    ctx.font = `500 12px ${F}`;
    ctx.fillText(s.label, x + boxW / 2, y + 72);
  });

  // Details line.
  const bits = [t("{n} donations rescued", { n: nf(report.donationsRescued) }), t("{n} NGOs helped", { n: nf(report.ngosHelped) })];
  if (report.firstRescue && report.lastRescue) {
    const a = formatDate(report.firstRescue);
    const b = formatDate(report.lastRescue);
    bits.push(a === b ? a : `${a} – ${b}`);
  }
  ctx.fillStyle = INK;
  ctx.font = `500 12px ${F}`;
  ctx.fillText(bits.join("   ·   "), cx, 452);

  // Footer: date and signature.
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(110, 506);
  ctx.lineTo(290, 506);
  ctx.moveTo(PAGE_W - 290, 506);
  ctx.lineTo(PAGE_W - 110, 506);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `600 12px ${F}`;
  ctx.fillText(formatDate(report.generatedAt || new Date()), 200, 498);
  ctx.fillText(t("The FoodBridge team"), PAGE_W - 200, 498);
  ctx.fillStyle = MUTED;
  ctx.font = `400 10px ${F}`;
  ctx.fillText(t("Date issued"), 200, 522);
  ctx.fillText(t("Signed"), PAGE_W - 200, 522);

  // Seal.
  ctx.beginPath();
  ctx.arc(cx, 512, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#ecfdf5";
  ctx.fill();
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = GREEN;
  ctx.font = `800 10px ${F}`;
  ctx.fillText(t("ZERO"), cx, 509);
  ctx.fillText(t("WASTE"), cx, 521);

  ctx.fillStyle = "#94a3b8";
  ctx.font = `400 8.5px ${F}`;
  ctx.fillText(
    t("Meals and weights are estimates from donation details. CO₂ avoided uses about 2.5 kg CO₂e for every kg of food not wasted."),
    cx,
    PAGE_H - 44
  );
  return canvas;
}

const safeName = (s) => String(s || "donor").replace(/[^\wऀ-ॿ-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "donor";

export async function buildImpactPdf(report) {
  const canvas = document.createElement("canvas");
  await drawCertificate(canvas, report);
  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't draw the certificate"))), "image/jpeg", 0.92)
  );
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const pdf = jpegToPdf(jpeg, { pxWidth: canvas.width, pxHeight: canvas.height, pageWidth: PAGE_W, pageHeight: PAGE_H, title: "FoodBridge impact certificate" });
  return { pdf, fileName: `FoodBridge-impact-${safeName(report.name)}.pdf` };
}

export async function downloadImpactPdf(report) {
  const { pdf, fileName } = await buildImpactPdf(report);
  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
