/**
 * Talks to our own server endpoint (/api/rsvp on Vercel).
 * The browser never talks to Google directly, so no secret is ever exposed.
 */
const DEMO = import.meta.env.VITE_DEMO_MODE === 'true';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function submitRsvp(payload) {
  if (DEMO) {
    await wait(1200);
    return { ok: true, status: payload.data.email === 'aisha@example.com' ? 'updated' : 'created' };
  }
  let res;
  try {
    res = await fetch('/api/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  const body = await res.json().catch(() => ({}));
  if (res.ok && body.ok) return body;
  return { ok: false, error: body.error || 'server', errors: body.errors };
}

export async function lookupRsvp(email) {
  if (DEMO) {
    await wait(300);
    return email === 'aisha@example.com' ? { exists: true, submittedAt: '12 November 2026' } : { exists: false };
  }
  try {
    const res = await fetch(`/api/rsvp?email=${encodeURIComponent(email)}`);
    if (!res.ok) return { exists: false };
    return await res.json();
  } catch {
    return { exists: false };
  }
}
