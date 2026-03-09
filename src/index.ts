import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { logger } from "hono/logger";
import { cache } from "hono/cache";

type Bindings = {
  DB: D1Database;
};

const app = new Hono<{ Bindings: Bindings }>();

const RATE_LIMIT_CONFIG = {
  MAX_REQUESTS: 100,
  WINDOW_MS: 60 * 1000,
  BAN_DURATION_MS: 60 * 60 * 1000,
};

const ipTracker = new Map<string, { count: number; start: number }>();
const banList = new Map<string, number>();

app.use("*", logger());
app.use("*", cors());
app.use("*", secureHeaders());

app.use("*", async (c, next) => {
  const ip = c.req.header("cf-connecting-ip") || "unknown";
  const now = Date.now();

  const banExpiry = banList.get(ip);
  if (banExpiry) {
    if (now < banExpiry) {
      return c.json(
        {
          error: "Forbidden",
          message:
            "Your IP is temporarily banned due to excessive requests. Try again later.",
          banned_until: new Date(banExpiry).toISOString(),
        },
        403,
      );
    } else {
      banList.delete(ip);
    }
  }

  const record = ipTracker.get(ip);
  if (!record) {
    ipTracker.set(ip, { count: 1, start: now });
  } else {
    if (now - record.start > RATE_LIMIT_CONFIG.WINDOW_MS) {
      record.count = 1;
      record.start = now;
    } else {
      record.count++;
      if (record.count > RATE_LIMIT_CONFIG.MAX_REQUESTS) {
        banList.set(ip, now + RATE_LIMIT_CONFIG.BAN_DURATION_MS);
        return c.json(
          {
            error: "Too Many Requests",
            message: "Spam detected. Your IP has been banned for 1 hour.",
          },
          429,
        );
      }
    }
  }

  await next();
});

app.get(
  "*",
  cache({
    cacheName: "anime-api-cache",
    cacheControl: "max-age=3600",
  }),
);

app.get("/", (c) => c.json({ status: "ölmedi ayakta", version: "1.0.0" }));

app.get("/animes", async (c) => {
  const page = Math.max(1, parseInt(c.req.query("page") || "1"));
  const limit = Math.min(
    50,
    Math.max(1, parseInt(c.req.query("limit") || "20")),
  );
  const offset = (page - 1) * limit;

  try {
    const { results } = await c.env.DB.prepare(
      "SELECT id, name, first_image, season_number, slug, is_new FROM animes LIMIT ? OFFSET ?",
    )
      .bind(limit, offset)
      .all();

    return c.json({ data: results, page, limit });
  } catch (err) {
    return c.json({ error: "Database error" }, 500);
  }
});

app.get("/search", async (c) => {
  const q = c.req.query("q");
  if (!q || q.length < 2)
    return c.json({ error: "Search query must be at least 2 characters" }, 400);

  const { results } = await c.env.DB.prepare(
    "SELECT id, name, first_image, slug FROM animes WHERE name LIKE ? OR description LIKE ? LIMIT 30",
  )
    .bind(`%${q}%`, `%${q}%`)
    .all();

  return c.json({ data: results });
});

app.get("/animes/:slug", async (c) => {
  const slug = c.req.param("slug");

  const anime = await c.env.DB.prepare("SELECT * FROM animes WHERE slug = ?")
    .bind(slug)
    .first();

  if (!anime) return c.json({ error: "Anime not found" }, 404);

  const anime_id = (anime as any).id;

  const [categories, episodes, other_names, related] = await Promise.all([
    c.env.DB.prepare(
      "SELECT c.id, c.name FROM categories c JOIN anime_categories ac ON c.id = ac.category_id WHERE ac.anime_id = ?",
    )
      .bind(anime_id)
      .all(),
    c.env.DB.prepare(
      "SELECT * FROM episodes WHERE anime_id = ? ORDER BY episode_number ASC",
    )
      .bind(anime_id)
      .all(),
    c.env.DB.prepare("SELECT name FROM other_names WHERE anime_id = ?")
      .bind(anime_id)
      .all(),
    c.env.DB.prepare(
      "SELECT a.id, a.name, a.slug, a.first_image FROM animes a JOIN related_animes ra ON a.id = ra.related_id WHERE ra.anime_id = ?",
    )
      .bind(anime_id)
      .all(),
  ]);

  return c.json({
    data: {
      ...anime,
      categories: categories.results,
      episodes: episodes.results,
      other_names: other_names.results.map((r) => r.name),
      related_animes: related.results,
    },
  });
});

app.get("/categories", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM categories ORDER BY name ASC",
  ).all();
  return c.json({ data: results });
});

app.get("/categories/:id/animes", async (c) => {
  const id = c.req.param("id");
  const { results } = await c.env.DB.prepare(
    "SELECT a.id, a.name, a.first_image, a.slug FROM animes a JOIN anime_categories ac ON a.id = ac.anime_id WHERE ac.category_id = ?",
  )
    .bind(id)
    .all();

  if (!results || results.length === 0)
    return c.json({ data: [], message: "No animes found for this category" });

  return c.json({ data: results });
});

app.onError((err, c) => {
  console.error(`${err}`);
  return c.json({ error: "Internal Server Error" }, 500);
});

export default app;
