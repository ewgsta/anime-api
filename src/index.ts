import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { logger } from 'hono/logger';
import { cache } from 'hono/cache';

type Bindings = {
  DB: D1Database;
};

const app = new Hono<{ Bindings: Bindings }>();

const RATE_LIMIT_CONFIG = {
  MAX_REQUESTS: 60,
  WINDOW_MS: 60 * 1000,
  BAN_DURATION_MS: 30 * 60 * 1000
};

const ipTracker = new Map<string, { count: number, start: number }>();
const banList = new Map<string, number>();

const generateSecureToken = (episodeId: string, source: string) => {
  const data = JSON.stringify({
    id: episodeId,
    src: source,
    ts: Date.now(),
    salt: Math.random().toString(36).substring(7)
  });
  return btoa(data);
};

const decodeToken = (token: string) => {
  try {
    return JSON.parse(atob(token));
  } catch (e) {
    return null;
  }
};

app.use('*', logger());
app.use('*', cors());
app.use('*', secureHeaders());

app.use('*', async (c, next) => {
  const ip = c.req.header('cf-connecting-ip') || 'unknown';
  const now = Date.now();

  if (banList.get(ip) && now < (banList.get(ip) || 0)) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  const record = ipTracker.get(ip) || { count: 0, start: now };
  if (now - record.start > RATE_LIMIT_CONFIG.WINDOW_MS) {
    record.count = 1;
    record.start = now;
  } else {
    record.count++;
  }
  ipTracker.set(ip, record);

  if (record.count > RATE_LIMIT_CONFIG.MAX_REQUESTS) {
    banList.set(ip, now + RATE_LIMIT_CONFIG.BAN_DURATION_MS);
    return c.json({ error: 'Too Many Requests' }, 429);
  }

  await next();
});

app.get('*', async (c, next) => {
  if (c.req.path.startsWith('/watch')) return await next();
  return await cache({ cacheName: 'anime-api', cacheControl: 'max-age=3600' })(c, next);
});

app.get('/', (c) => c.json({ status: 'active' }));

app.get('/animes', async (c) => {
  const page = parseInt(c.req.query('page') || '1');
  const limit = parseInt(c.req.query('limit') || '20');
  const offset = (page - 1) * limit;

  try {
    const { results } = await c.env.DB.prepare(
      'SELECT id, name, slug, first_image, season_number FROM animes LIMIT ? OFFSET ?'
    ).bind(limit, offset).all();
    return c.json({ data: results, page, limit });
  } catch (e) {
    return c.json({ error: 'Database Error' }, 500);
  }
});

app.get('/animes/:slug', async (c) => {
  const slug = c.req.param('slug');
  const anime = await c.env.DB.prepare('SELECT * FROM animes WHERE slug = ?').bind(slug).first();
  if (!anime) return c.json({ error: 'Not found' }, 404);

  const anime_id = (anime as any).id;
  const [categories, episodes, related] = await Promise.all([
    c.env.DB.prepare('SELECT c.name FROM categories c JOIN anime_categories ac ON c.id = ac.category_id WHERE ac.anime_id = ?').bind(anime_id).all(),
    c.env.DB.prepare('SELECT id, episode_number, type FROM episodes WHERE anime_id = ? ORDER BY episode_number ASC').bind(anime_id).all(),
    c.env.DB.prepare('SELECT a.name, a.slug, a.first_image FROM animes a JOIN related_animes ra ON a.id = ra.related_id WHERE ra.anime_id = ?').bind(anime_id).all()
  ]);

  const maskedEpisodes = episodes.results.map((ep: any) => ({
    episode_number: ep.episode_number,
    type: ep.type,
    sources: [
      { label: 'Primary (CDN)', watch_url: `/watch/${generateSecureToken(ep.id, 'backblaze')}` },
      { label: 'Mirror 1', watch_url: `/watch/${generateSecureToken(ep.id, 'w1')}` },
      { label: 'Mirror 2', watch_url: `/watch/${generateSecureToken(ep.id, 'w2')}` }
    ]
  }));

  return c.json({
    data: { ...anime, categories: categories.results.map(r => r.name), episodes: maskedEpisodes, related_animes: related.results }
  });
});

app.get('/watch/:token', async (c) => {
  const token = c.req.param('token');
  const data = decodeToken(token);
  if (!data) return c.json({ error: 'Invalid Token' }, 400);

  const ep = await c.env.DB.prepare('SELECT * FROM episodes WHERE id = ?').bind(data.id).first();
  if (!ep) return c.json({ error: 'Not found' }, 404);

  let targetUrl = '';
  switch (data.src) {
    case 'backblaze': targetUrl = (ep as any).backblaze_link; break;
    case 'w1': targetUrl = (ep as any).watch_link_1; break;
    case 'w2': targetUrl = (ep as any).watch_link_2; break;
  }

  if (!targetUrl) return c.json({ error: 'Source not available' }, 404);

  const response = await fetch(targetUrl, {
    headers: {
      'Range': c.req.header('Range') || '',
      'User-Agent': c.req.header('User-Agent') || ''
    }
  });

  const newResponse = new Response(response.body, response);
  newResponse.headers.set('Access-Control-Allow-Origin', '*');
  newResponse.headers.delete('Link');
  
  return newResponse;
});

app.get('/search', async (c) => {
  const q = c.req.query('q');
  if (!q) return c.json({ error: 'Query required' }, 400);
  const { results } = await c.env.DB.prepare('SELECT id, name, slug, first_image FROM animes WHERE name LIKE ? LIMIT 20').bind(`%${q}%`).all();
  return c.json({ data: results });
});

app.get('/categories', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM categories').all();
  return c.json({ data: results });
});

app.get('/categories/:id/animes', async (c) => {
  const id = c.req.param('id');
  const { results } = await c.env.DB.prepare(
    'SELECT a.id, a.name, a.slug, a.first_image FROM animes a JOIN anime_categories ac ON a.id = ac.anime_id WHERE ac.category_id = ?'
  ).bind(id).all();
  return c.json({ data: results });
});

export default app;
