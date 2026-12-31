const nodemailer = require("nodemailer");
const Email = require("../models/EmailNotification");
const User = require("../models/User");
let timer, transport, running = false;

function enabled() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM &&
    Number(process.env.SMTP_PORT) > 0 && (!process.env.SMTP_USER || process.env.SMTP_PASSWORD));
}
async function enqueue(userId, eventKey, subject, text, session) {
  if (!enabled()) return;
  const query = User.findById(userId).select("email").lean();
  if (session) query.session(session);
  const user = await query;
  if (!user?.email) return;
  await Email.updateOne({ eventKey }, { $setOnInsert: {
    eventKey, to: user.email, subject, text, status: "pending", attempts: 0, nextAttempt: new Date()
  } }, { upsert: true, ...(session ? { session } : {}) });
}
async function notifySafely(userId, eventKey, subject, text) {
  try {
    const Notification = require("../models/Notification");
    await Notification.updateOne({ user: userId, eventKey },
      { $setOnInsert: { user: userId, eventKey, title: subject, message: text } }, { upsert: true });
  } catch { console.error("In-app notification could not be saved."); }
  try { await enqueue(userId, eventKey, subject, text); }
  catch { console.error("Email notification could not be queued."); }
}
async function tick() {
  if (running || !enabled()) return;
  running = true;
  try {
    if (!transport) transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === "true",
      ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } } : {}),
      connectionTimeout: 10000, socketTimeout: 20000
    });
    // Reclaim a lease after a worker crash.
    await Email.updateMany({ status: "sending", nextAttempt: { $lte: new Date() } },
      { $set: { status: "pending" } });
    for (let i = 0; i < 20; i++) {
      const job = await Email.findOneAndUpdate(
        { status: "pending", nextAttempt: { $lte: new Date() }, attempts: { $lt: 5 } },
        { $set: { status: "sending", nextAttempt: new Date(Date.now() + 120000) }, $inc: { attempts: 1 } },
        { returnDocument: "after" }
      );
      if (!job) break;
      try {
        await transport.sendMail({ from: process.env.SMTP_FROM, to: job.to, subject: job.subject, text: job.text });
        await Email.updateOne({ _id: job._id }, { $set: { status: "sent", sentAt: new Date() } });
      } catch {
        await Email.updateOne({ _id: job._id }, { $set: {
          status: job.attempts >= 5 ? "failed" : "pending",
          nextAttempt: new Date(Date.now() + Math.min(3600000, 30000 * 2 ** job.attempts))
        } });
      }
    }
  } catch { console.error("Email queue processing failed."); }
  finally { running = false; }
}
function start() {
  if (!enabled()) return;
  timer = setInterval(tick, 30000);
  timer.unref();
  tick();
}
function stop() { if (timer) clearInterval(timer); if (transport) transport.close(); }
module.exports = { enqueue, notifySafely, start, stop };
