// EdMo Grows enquiry form backend.
// Receives POSTs from edmogrows.co.uk and emails them to Ed via
// Cloudflare Email Sending (send_email binding - no API keys).

const ALLOWED_ORIGINS = new Set([
  'https://edmogrows.co.uk',
  'https://www.edmogrows.co.uk',
  'http://localhost:4173',
]);

const DEST = 'hey@edmogrows.co.uk';
const FROM = { email: 'enquiries@edmogrows.co.uk', name: 'EdMo Grows website' };

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://edmogrows.co.uk',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'POST only' }), {
        status: 405, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    let data;
    try { data = await request.json(); } catch {
      return new Response(JSON.stringify({ ok: false, error: 'Bad JSON' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    // Honeypot: real visitors never fill this hidden field.
    if (data.website) {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const name = clean(data.name, 200);
    const help = clean(data.help, 5000);
    const contact = clean(data.contact, 300);
    const budget = clean(data.budget, 50);

    if (!name || !help || !contact) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing fields' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const text =
      `Who they are:\n${name}\n\n` +
      `What they need help with:\n${help}\n\n` +
      `Contact details:\n${contact}` +
      (budget ? `\n\nBudget range:\n${budget}` : '');

    const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);

    await env.EMAIL.send({
      to: DEST,
      from: FROM,
      ...(looksLikeEmail ? { replyTo: contact } : {}),
      subject: `Website enquiry from ${name}`,
      text,
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  },
};
