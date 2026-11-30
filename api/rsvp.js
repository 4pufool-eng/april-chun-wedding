/**
 * Vercel serverless function: /api/rsvp
 *
 * The browser sends RSVPs here. This function checks them, then forwards them to
 * Google Apps Script together with a secret that only the server knows.
 * The browser never sees APPS_SCRIPT_URL or RSVP_SHARED_SECRET.
 *
 *   POST /api/rsvp            → save an RSVP
 *   GET  /api/rsvp?email=...  → has this email already replied? (returns yes/no + date only)
 */
import { validateRsvp } from '../shared/rsvp-rules.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_FILL_MS = 3000;          // forms submitted faster than this are almost certainly bots
const RATE = { windowMs: 10 * 60 * 1000, max: 8 }; // per IP, per server instance (best effort)
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE.max;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin GETs and some browsers omit it
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

async function callAppsScript(body) {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.RSVP_SHARED_SECRET;
  if (!url || !secret) throw Object.assign(new Error('Server is missing APPS_SCRIPT_URL or RSVP_SHARED_SECRET'), { code: 'not_configured' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    // Apps Script answers with a redirect to googleusercontent.com; fetch follows it.
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, secret }),
      redirect: 'follow',
      signal: controller.signal,
    });
    const text = await res.text();
    try { return JSON.parse(text); } catch {
      throw Object.assign(new Error(`Apps Script did not return JSON (HTTP ${res.status}). Check the deployment access is "Anyone".`), { code: 'bad_upstream' });
    }
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: 'forbidden' });

  try {
    if (req.method === 'GET') {
      const email = String(req.query.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ ok: false, error: 'invalid_email' });
      const out = await callAppsScript({ action: 'lookup', email });
      return res.status(200).json({ ok: true, exists: !!out.exists, submittedAt: out.submittedAt || null });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ ok: false, error: 'method_not_allowed' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (JSON.stringify(body).length > 10000) return res.status(413).json({ ok: false, error: 'too_large' });

    // Spam protection: honeypot + minimum fill time. Bots get a fake "ok" and nothing is saved.
    if (body.website) return res.status(200).json({ ok: true, status: 'created' });
    if (!Number.isFinite(body.startedAt) || Date.now() - body.startedAt < MIN_FILL_MS) {
      return res.status(400).json({ ok: false, error: 'too_fast' });
    }
    if (rateLimited(ip)) return res.status(429).json({ ok: false, error: 'rate_limited' });
    if (!UUID_RE.test(String(body.submissionId || ''))) return res.status(400).json({ ok: false, error: 'invalid_submission_id' });

    const { errors, data } = validateRsvp(body.data);
    if (Object.keys(errors).length) return res.status(422).json({ ok: false, error: 'validation', errors });

    const out = await callAppsScript({ action: 'submit', submissionId: body.submissionId, data });
    if (!out.ok) {
      console.error('Apps Script rejected the RSVP:', out.error);
      return res.status(502).json({ ok: false, error: 'save_failed' });
    }
    // Only now — after Google Sheets confirmed the save — does the guest see the thank-you screen.
    return res.status(200).json({ ok: true, status: out.status, submittedAt: out.submittedAt });
  } catch (err) {
    console.error('RSVP error:', err.code || '', err.message);
    const status = err.code === 'not_configured' ? 500 : 502;
    return res.status(status).json({ ok: false, error: err.code || 'server' });
  }
}
