// api/datasets.js
export default function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const hasAuthSecret = Boolean(process.env.AUTH_SECRET);
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

  if (!hasAuthSecret) {
    return res.status(500).json({ error: "AUTH_SECRET env var is not configured" });
  }

  return res.status(200).json({
    ok: true,
    route: "/api/datasets",
    env: {
      authConfigured: hasAuthSecret,
      databaseConfigured: hasDatabaseUrl,
    },
    datasets: [],
  });
}
