export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return new Response(
        JSON.stringify({ app: "Davwiz Hub", status: "ok", timestamp: Date.now() }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response("Not found", { status: 404 });
  }
};
export interface Env {
  DB: D1Database;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ app: "Davwiz Hub", status: "ok", timestamp: Date.now() });
      }

      if (url.pathname === "/api/bookings" && request.method === "GET") {
        const { results } = await env.DB
          .prepare("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 50")
          .all();
        return json({ bookings: results });
      }

      if (url.pathname === "/api/bookings" && request.method === "POST") {
        const body = await request.json<{
          clientName?: string;
          packageType?: string;
          preferredDate?: string;
          depositAmount?: string;
          notes?: string;
        }>();

        const clientName = (body.clientName || "").trim();
        const packageType = (body.packageType || "").trim();
        const preferredDate = (body.preferredDate || "").trim();
        const depositAmount = (body.depositAmount || "").trim();
        const notes = (body.notes || "").trim();

        if (!clientName || !packageType || !preferredDate || !depositAmount) {
          return json(
            { error: "clientName, packageType, preferredDate, and depositAmount are required" },
            400
          );
        }

        const id = crypto.randomUUID();
        const createdAt = Date.now();

        await env.DB
          .prepare(
            `INSERT INTO bookings
             (id, client_name, package_type, preferred_date, deposit_amount, notes, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
          )
          .bind(id, clientName, packageType, preferredDate, depositAmount, notes, createdAt)
          .run();

        return json({ id, status: "saved" }, 201);
      }

      return json({ error: "Not found" }, 404);
    } catch (err) {
      console.error("Davwiz Hub Worker error:", err);
      return json({ error: "Internal server error" }, 500);
    }
  }
};
