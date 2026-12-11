// Donation tracking stages, in order.
export const STAGES = [
  { key: "available", label: "Available" },
  { key: "requested", label: "Requested" },
  { key: "claimed", label: "Approved" },
  { key: "picked_up", label: "Picked up" },
  { key: "delivered", label: "Delivered" },
];

// "completed" is an older status; treat it as delivered.
export const normaliseStatus = (status) => (status === "completed" ? "delivered" : status || "available");

export const stageIndex = (status) => {
  const i = STAGES.findIndex((s) => s.key === normaliseStatus(status));
  return i === -1 ? 0 : i;
};

// NGOs can still ask for donations that are available or already requested by someone else.
export const isOpen = (d) => ["available", "requested"].includes(d?.status);
export const isInProgress = (d) => ["claimed", "picked_up"].includes(d?.status);
export const isDone = (d) => ["delivered", "completed"].includes(d?.status);

export const stageTime = (d, key) =>
  ({
    available: d?.createdAt,
    requested: d?.requestedAt,
    claimed: d?.approvedAt,
    picked_up: d?.pickedUpAt,
    delivered: d?.deliveredAt,
  })[key];
