const express = require("express");
const mongoose = require("mongoose");
const Request = require("../models/Request");
const Message = require("../models/Message");
const Donation = require("../models/Donation");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

const MAX_LENGTH = 1000;

// Loads a request and works out whether I'm its donor or its NGO. Sends an error and returns null otherwise.
const loadChat = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.requestId)) {
    res.status(404).json({ message: "Chat not found" });
    return null;
  }
  const request = await Request.findById(req.params.requestId)
    .populate("receiver", "name")
    .populate({ path: "donation", select: "donor foodType quantity status", populate: { path: "donor", select: "name" } });
  if (!request || !request.donation) {
    res.status(404).json({ message: "Chat not found" });
    return null;
  }
  const me = req.user.id;
  let side = null;
  if (String(request.receiver?._id) === me) side = "receiver";
  else if (String(request.donation.donor?._id) === me) side = "donor";
  if (!side) {
    res.status(403).json({ message: "You're not part of this chat" });
    return null;
  }
  return { request, side };
};

const chatInfo = (request, side) => ({
  requestId: request._id,
  requestStatus: request.status,
  donation: { _id: request.donation._id, foodType: request.donation.foodType, quantity: request.donation.quantity, status: request.donation.status },
  me: side,
  other:
    side === "donor"
      ? { _id: request.receiver?._id, name: request.receiver?.name, role: "receiver" }
      : { _id: request.donation.donor?._id, name: request.donation.donor?.name, role: "donor" },
  // Once the donor picks another NGO, this chat can be read but not written to.
  closed: request.status === "rejected",
});

// Unread messages for every chat I'm part of: { total, byRequest: { [requestId]: n } }.
router.get("/summary", protect, authorize("donor", "receiver"), async (req, res) => {
  try {
    const me = req.user.id;
    let requests;
    if (req.user.role === "receiver") {
      requests = await Request.find({ receiver: me }).select("receiverReadAt").lean();
    } else {
      const mine = await Donation.find({ donor: me }).select("_id").lean();
      requests = await Request.find({ donation: { $in: mine.map((d) => d._id) } }).select("donorReadAt").lean();
    }
    if (!requests.length) return res.json({ total: 0, byRequest: {} });
    const readAt = new Map(
      requests.map((r) => [String(r._id), (req.user.role === "receiver" ? r.receiverReadAt : r.donorReadAt) || new Date(0)])
    );
    const messages = await Message.find({
      request: { $in: requests.map((r) => r._id) },
      sender: { $ne: me },
      createdAt: { $gt: new Date(Date.now() - 60 * 24 * 3600 * 1000) },
    })
      .select("request createdAt")
      .lean();
    const byRequest = {};
    let total = 0;
    for (const m of messages) {
      const id = String(m.request);
      if (m.createdAt > readAt.get(id)) {
        byRequest[id] = (byRequest[id] || 0) + 1;
        total += 1;
      }
    }
    res.json({ total, byRequest });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Messages in one chat, oldest first. ?after=<ISO date> returns only newer ones. Marks the chat as read.
router.get("/:requestId", protect, async (req, res) => {
  try {
    const chat = await loadChat(req, res);
    if (!chat) return;
    const { request, side } = chat;
    const filter = { request: request._id };
    const after = req.query.after ? new Date(req.query.after) : null;
    if (after && !Number.isNaN(after.getTime())) filter.createdAt = { $gt: after };
    const messages = (await Message.find(filter).sort({ createdAt: -1 }).limit(200).lean()).reverse();
    await Request.updateOne({ _id: request._id }, { [side === "donor" ? "donorReadAt" : "receiverReadAt"]: new Date() });
    res.json({
      ...chatInfo(request, side),
      messages: messages.map((m) => ({ _id: m._id, text: m.text, createdAt: m.createdAt, mine: String(m.sender) === req.user.id })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/:requestId", protect, async (req, res) => {
  try {
    const chat = await loadChat(req, res);
    if (!chat) return;
    const { request, side } = chat;
    if (request.status === "rejected") {
      return res.status(400).json({ message: "This chat is closed because the donor chose another organisation" });
    }
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ message: "Write a message first" });
    if (text.length > MAX_LENGTH) return res.status(400).json({ message: `Messages can be up to ${MAX_LENGTH} characters` });

    const message = await Message.create({ request: request._id, donation: request.donation._id, sender: req.user.id, text });
    await Request.updateOne({ _id: request._id }, { [side === "donor" ? "donorReadAt" : "receiverReadAt"]: new Date() });
    res.status(201).json({ _id: message._id, text: message.text, createdAt: message.createdAt, mine: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
