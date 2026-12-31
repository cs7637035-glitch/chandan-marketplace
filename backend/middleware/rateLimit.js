function createRateLimit({ limit, windowMs, maxKeys = 10000 }) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    let bucket = buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      if (!bucket && buckets.size >= maxKeys) {
        for (const [id, entry] of buckets) if (entry.reset <= now) buckets.delete(id);
        if (buckets.size >= maxKeys) return res.status(503).json({ message: "Try again later." });
      }
      bucket = { count: 0, reset: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > limit) {
      res.set("Retry-After", String(Math.ceil((bucket.reset - now) / 1000)));
      return res.status(429).json({ message: "Too many attempts. Try again later." });
    }
    next();
  };
}
module.exports = { createRateLimit };
