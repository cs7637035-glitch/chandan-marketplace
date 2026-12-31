const stages = ["pending", "processing", "shipped", "delivered"];

function calculateOrderStatus(items) {
    const statuses = items.map(item => item.status);
    if (!statuses.length) return "pending";
    if (statuses.every(status => status === "cancelled")) return "cancelled";
    if (statuses.every(status => status === "delivered")) return "delivered";
    if (statuses.some(status => status === "cancelled")) return "partially_cancelled";
    if (statuses.some(status => status === "shipped")) return "shipped";
    if (statuses.some(status => status === "processing" || status === "delivered")) return "processing";
    return "pending";
}

function canAdvanceStatus(current, next) {
    const from = stages.indexOf(current);
    const to = stages.indexOf(next);
    return from >= 0 && to > from;
}

module.exports = { calculateOrderStatus, canAdvanceStatus };