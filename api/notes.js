// 롤링페이퍼 메시지 API — Vercel Serverless Function + Upstash Redis (REST)
// GET    /api/notes            → 모든 메시지
// POST   /api/notes            → 새로 쓰기 / 내 메시지 고치기 (token 필요)
// DELETE /api/notes?id=...     → 내 메시지 지우기(x-edit-token) 또는 관리자 삭제(x-admin-key)
const crypto = require('crypto');

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const KEY = 'rollingpaper:jang20:notes';
const MAX_NOTES = 300;

const COLORS = ['butter', 'peach', 'pink', 'mint', 'sky', 'lilac'];
const STICKERS = ['none', 'trophy', 'heart', 'star', 'flower', 'gift', 'medal'];
const FONTS = ['pen', 'neat'];

async function redis(...cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || `redis ${r.status}`);
  return j.result;
}

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const pub = ({ tokenHash, ...n }) => n;

async function readAll() {
  const flat = (await redis('HGETALL', KEY)) || [];
  const out = [];
  for (let i = 0; i < flat.length; i += 2) {
    try { out.push(JSON.parse(flat[i + 1])); } catch {}
  }
  return out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(500).json({ error: '데이터베이스가 연결되지 않았어요.' });

  try {
    if (req.method === 'GET') {
      const notes = await readAll();
      return res.status(200).json({ notes: notes.map(pub) });
    }

    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const from = String(b.from || '').trim().slice(0, 30);
      const text = String(b.text || '').trim().slice(0, 600);
      const token = String(b.token || '');
      if (!from || !text) return res.status(400).json({ error: '이름과 메시지를 모두 적어주세요.' });
      if (token.length < 32) return res.status(400).json({ error: '잘못된 요청이에요.' });

      const now = Date.now();
      let id = typeof b.id === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(b.id) ? b.id : null;
      let prev = null;
      if (id) {
        const raw = await redis('HGET', KEY, id);
        prev = raw ? JSON.parse(raw) : null;
        if (prev && !safeEq(prev.tokenHash, sha(token)))
          return res.status(403).json({ error: '다른 사람의 메시지는 고칠 수 없어요.' });
      }
      if (!prev) {
        const count = await redis('HLEN', KEY);
        if (count >= MAX_NOTES) return res.status(507).json({ error: '롤링페이퍼가 가득 찼어요.' });
        id = crypto.randomBytes(9).toString('base64url');
      }
      const note = {
        id, from, text,
        color: COLORS.includes(b.color) ? b.color : 'butter',
        sticker: STICKERS.includes(b.sticker) ? b.sticker : 'none',
        font: FONTS.includes(b.font) ? b.font : 'pen',
        createdAt: prev ? prev.createdAt : now,
        updatedAt: now,
        tokenHash: sha(token),
      };
      await redis('HSET', KEY, id, JSON.stringify(note));
      return res.status(200).json({ note: pub(note) });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      const raw = await redis('HGET', KEY, id);
      if (!raw) return res.status(200).json({ ok: true });
      const note = JSON.parse(raw);
      const admin = ADMIN_KEY && safeEq(req.headers['x-admin-key'] || '', ADMIN_KEY);
      const owner = safeEq(note.tokenHash, sha(req.headers['x-edit-token'] || ''));
      if (!admin && !owner) return res.status(403).json({ error: '지울 권한이 없어요.' });
      await redis('HDEL', KEY, id);
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '서버 오류가 났어요. 잠시 후 다시 시도해 주세요.' });
  }
};
