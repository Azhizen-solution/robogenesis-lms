import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { handleApiRequest } from './supabase/handler.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);

const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : true;

app.use(cors({ origin: corsOrigins }));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    service: 'robogenesis-lms-render',
    database: 'supabase-postgres',
    storage: 'supabase-storage',
    health: '/api/health'
  });
});

app.use(['/api', '/uploads'], express.raw({ type: '*/*', limit: '25mb' }), async (req, res, next) => {
  try {
    const fullUrl = `${req.protocol}://${req.get('host') || 'localhost'}${req.originalUrl}`;
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      const lower = k.toLowerCase();
      if (lower === 'host' || lower === 'connection' || lower === 'content-length') continue;
      if (Array.isArray(v)) v.forEach((val) => headers.append(k, val));
      else if (v !== undefined) headers.set(k, String(v));
    }

    const method = req.method.toUpperCase();
    const hasBody = !['GET', 'HEAD'].includes(method) && Buffer.isBuffer(req.body) && req.body.length > 0;
    const webReq = new Request(fullUrl, {
      method,
      headers,
      body: hasBody ? req.body : undefined
    });

    const webRes = await handleApiRequest(webReq);
    res.status(webRes.status);
    webRes.headers.forEach((val, key) => {
      const lower = key.toLowerCase();
      if (lower.startsWith('access-control-') || lower === 'transfer-encoding' || lower === 'content-length') return;
      res.setHeader(key, val);
    });

    const buf = Buffer.from(await webRes.arrayBuffer());
    return res.send(buf);
  } catch (err) {
    return next(err);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Robogenesis LMS Render API listening on port ${PORT} (Supabase PostgreSQL + Storage)`);
});
