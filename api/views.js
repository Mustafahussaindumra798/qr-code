/**
 * Vercel Serverless Function: /api/views
 * Real-time article view counter.
 * Uses Vercel KV / Upstash Redis REST API when configured via Environment Variables:
 *   - KV_REST_API_URL & KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN)
 * Falls back gracefully to warm-instance memory if Redis/KV is not yet connected.
 */

const memoryStore = new Map();

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisCommand(config, path) {
  const res = await fetch(`${config.url}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}` },
  });
  if (!res.ok) throw new Error(`Redis HTTP ${res.status}`);
  return res.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const redis = getRedisConfig();

  // Batch GET: /api/views?ids=id1,id2,id3
  if (req.method === 'GET') {
    const rawIds = String(req.query?.ids || '').trim();
    const idList = rawIds ? rawIds.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30) : [];
    const counts = {};

    if (!idList.length) {
      return res.status(200).json({ ok: true, persistent: Boolean(redis), counts });
    }

    if (redis) {
      try {
        const keys = idList.map((id) => encodeURIComponent(`qr_blog_views:${id}`)).join('/');
        const data = await redisCommand(redis, `mget/${keys}`);
        const vals = Array.isArray(data?.result) ? data.result : [];
        idList.forEach((id, i) => {
          counts[id] = Number(vals[i]) || 0;
        });
        return res.status(200).json({ ok: true, persistent: true, counts });
      } catch {
        // Fallback below
      }
    }

    idList.forEach((id) => {
      counts[id] = memoryStore.get(id) || 0;
    });
    return res.status(200).json({ ok: true, persistent: false, counts });
  }

  // Increment POST: /api/views?id=12345
  if (req.method === 'POST') {
    const id = String(req.query?.id || '').trim();
    if (!id) {
      return res.status(400).json({ ok: false, error: 'Missing post id.' });
    }

    if (redis) {
      try {
        const data = await redisCommand(redis, `incr/${encodeURIComponent(`qr_blog_views:${id}`)}`);
        return res.status(200).json({ ok: true, persistent: true, id, views: Number(data?.result) || 1 });
      } catch {
        // Fallback below
      }
    }

    const next = (memoryStore.get(id) || 0) + 1;
    memoryStore.set(id, next);
    return res.status(200).json({ ok: true, persistent: false, id, views: next });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed.' });
}
