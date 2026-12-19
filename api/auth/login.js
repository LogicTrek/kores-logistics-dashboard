// api/auth/login.js
import crypto from "crypto";

export default function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { email, password } = req.body || {};
  const expectedEmail = process.env.ADMIN_EMAIL;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  const secret = process.env.AUTH_SECRET;

  if (!expectedEmail || !expectedPassword || !secret) {
    return res.status(500).json({ error: "Auth env vars are not configured" });
  }

  if (email !== expectedEmail || password !== expectedPassword) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = crypto
    .createHmac("sha256", secret)
    .update(`${email}:${Date.now()}`)
    .digest("hex");

  return res.status(200).json({
    ok: true,
    user: { email, role: "admin" },
    token,
  });
}
