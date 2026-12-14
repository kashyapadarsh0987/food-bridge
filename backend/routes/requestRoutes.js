const express = require("express");
const Request = require("../models/Request");
const Donation = require("../models/Donation");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/auth");
const { notifyDonorOfRequest, notifyReceiverOfApproval } = require("../services/email");
const { newPickupCode, MAX_PICKUP_ATTEMPTS, codesMatch } = require("../utils/pickupCode");

const router = express.Router();

const OPEN_STATUSES = ["available", "requested"];

// Receiver: list my own requests, newest first, with the donation and donor details.
router.get("/mine", protect, authorize("receiver"), async (req, res) => {
  try {
    const requests = await Request.find({ receiver: req.user.id })
      .populate({ path: "donation", populate: { path: "donor", select: "name email phone" } })
      .sort({ createdAt: -1 });
    // Skip requests whose donation was deleted.
    res.json(requests.filter((r) => r.donation));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/:donationId", protect, authorize("receiver"), async (req, res) => {
  try {
    const receiver = await User.findById(req.user.id);
    if (!receiver.isVerified) {
      return res.status(403).json({ message: "Your account is not verified yet. Please wait for admin approval." });
    }

    const donation = await Donation.findById(req.params.donationId).populate("donor", "name email suspended");
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    if (!OPEN_STATUSES.includes(donation.status) || donation.donor?.suspended) {
      return res.status(400).json({ message: "This donation is no longer available for requests" });
    }
    const existing = await Request.findOne({ donation: donation._id, receiver: req.user.id });
    if (existing) return res.status(400).json({ message: "You already requested this donation" });

    const request = await Request.create({ donation: donation._id, receiver: req.user.id });

    // First request moves the donation from Available to Requested.
    await Donation.updateOne(
      { _id: donation._id, status: "available" },
      { status: "requested", requestedAt: new Date() }
    );

    notifyDonorOfRequest({ donor: donation.donor, receiver, donation });

    res.status(201).json(request);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Donor: list requests for one of my donations. Pending only by default, ?status=all for every request.
router.get("/donation/:donationId", protect, authorize("donor"), async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.donationId);
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    if (donation.donor.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not your donation" });
    }

    const filter = { donation: donation._id };
    if (req.query.status !== "all") filter.status = "pending";

    const requests = await Request.find(filter).populate("receiver", "name email phone suspended").lean();

    // Pending requests from suspended NGOs are left out so the donor can't approve them.
    res.json(
      requests
        .filter((r) => r.receiver && !(r.receiver.suspended && r.status === "pending"))
        .map((r) => ({ ...r, receiver: { _id: r.receiver._id, name: r.receiver.name, email: r.receiver.email, phone: r.receiver.phone } }))
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.patch("/:requestId/approve", protect, authorize("donor"), async (req, res) => {
  try {
    const request = await Request.findById(req.params.requestId).populate("donation");
    if (!request) return res.status(404).json({ message: "Request not found" });

    const donation = request.donation;
    if (!donation) return res.status(404).json({ message: "Donation not found" });
    if (donation.donor.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not your donation" });
    }
    if (request.status !== "pending") {
      return res.status(400).json({ message: "This request is no longer pending" });
    }
    const requester = await User.findById(request.receiver).select("suspended").lean();
    if (!requester || requester.suspended) {
      return res.status(400).json({ message: "This NGO can't take donations right now" });
    }

    // Atomic: only one approval can win, even if two happen at the same moment.
    const claimed = await Donation.findOneAndUpdate(
      { _id: donation._id, status: { $in: OPEN_STATUSES } },
      {
        status: "claimed",
        claimedBy: request.receiver,
        approvedAt: new Date(),
        // The donor shows this code at pickup; the NGO enters it to confirm.
        pickupCode: newPickupCode(),
        pickupCodeAttempts: 0,
      },
      { returnDocument: "after" }
    );
    if (!claimed) {
      return res.status(400).json({ message: "Donation already claimed" });
    }

    request.status = "approved";
    await request.save();

    await Request.updateMany(
      { donation: donation._id, _id: { $ne: request._id } },
      { status: "rejected" }
    );

    const [receiver, donor] = await Promise.all([
      User.findById(request.receiver).select("name email"),
      User.findById(req.user.id).select("name phone"),
    ]);
    notifyReceiverOfApproval({ receiver, donor, donation: claimed });

    res.json({ message: "Request approved, donation claimed" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Shared checks for the receiver's tracking steps.
const loadOwnApprovedRequest = async (req, res) => {
  const request = await Request.findById(req.params.requestId);
  if (!request) {
    res.status(404).json({ message: "Request not found" });
    return null;
  }
  if (request.receiver.toString() !== req.user.id) {
    res.status(403).json({ message: "Not your request" });
    return null;
  }
  if (request.status !== "approved") {
    res.status(400).json({ message: "Only approved requests can be updated" });
    return null;
  }
  return request;
};

// Receiver: confirm I have picked up the food. Needs the donor's 4-digit pickup code.
router.patch("/:requestId/pickup", protect, authorize("receiver"), async (req, res) => {
  try {
    const request = await loadOwnApprovedRequest(req, res);
    if (!request) return;
    const code = String(req.body?.code || "").replace(/\s/g, "");
    if (!/^\d{4}$/.test(code)) {
      return res.status(400).json({ message: "Enter the 4-digit pickup code from the donor", code: "CODE_REQUIRED" });
    }

    const current = await Donation.findOne({ _id: request.donation, status: "claimed", claimedBy: req.user.id }).select(
      "+pickupCode +pickupCodeAttempts"
    );
    if (!current) return res.status(400).json({ message: "This donation can't be marked as picked up right now" });

    // Older approvals have no code yet: make one so the donor can see it.
    if (!current.pickupCode) {
      await Donation.updateOne({ _id: current._id, pickupCode: null }, { pickupCode: newPickupCode(), pickupCodeAttempts: 0 });
      return res
        .status(400)
        .json({ message: "Ask the donor to open FoodBridge and read you the pickup code", code: "CODE_WRONG", triesLeft: MAX_PICKUP_ATTEMPTS });
    }
    if (current.pickupCodeAttempts >= MAX_PICKUP_ATTEMPTS) {
      return res
        .status(429)
        .json({ message: "Too many wrong codes. Ask the donor to make a new pickup code.", code: "CODE_LOCKED", triesLeft: 0 });
    }
    if (!codesMatch(code, current.pickupCode)) {
      const updated = await Donation.findOneAndUpdate(
        { _id: current._id },
        { $inc: { pickupCodeAttempts: 1 } },
        { returnDocument: "after" }
      ).select("+pickupCodeAttempts");
      const triesLeft = Math.max(0, MAX_PICKUP_ATTEMPTS - (updated?.pickupCodeAttempts || MAX_PICKUP_ATTEMPTS));
      return res.status(400).json({
        message: triesLeft ? "That code doesn't match. Check it with the donor." : "Too many wrong codes. Ask the donor to make a new pickup code.",
        code: triesLeft ? "CODE_WRONG" : "CODE_LOCKED",
        triesLeft,
      });
    }

    const donation = await Donation.findOneAndUpdate(
      { _id: current._id, status: "claimed", claimedBy: req.user.id, pickupCode: current.pickupCode },
      { status: "picked_up", pickedUpAt: new Date(), pickupCode: null, pickupCodeAttempts: 0 },
      { returnDocument: "after" }
    );
    if (!donation) return res.status(400).json({ message: "This donation can't be marked as picked up right now" });
    res.json({ message: "Pickup confirmed", donation });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Receiver: confirm the food was delivered to the people it was meant for.
router.patch("/:requestId/deliver", protect, authorize("receiver"), async (req, res) => {
  try {
    const request = await loadOwnApprovedRequest(req, res);
    if (!request) return;
    const donation = await Donation.findOneAndUpdate(
      { _id: request.donation, status: "picked_up", claimedBy: req.user.id },
      { status: "delivered", deliveredAt: new Date() },
      { returnDocument: "after" }
    );
    if (!donation) return res.status(400).json({ message: "Confirm the pickup before marking it delivered" });
    res.json({ message: "Marked as delivered", donation });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
