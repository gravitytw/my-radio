// Cloudflare Worker: ICY metadata proxy for Roy's Radio player.
//
// Why: browsers cannot send the `Icy-MetaData` header cross-origin unless
// the stream server allows it in CORS preflight. stream.rcs.revma.com does
// not, so the page can never read those stations' track titles directly.
// This worker fetches the stream server-side (no CORS there), parses the
// first ICY metadata block, and returns JSON with CORS headers.
//
// Deploy: Cloudflare dashboard -> Workers -> Create -> paste this file.
// Usage:  GET https://<your-worker>.workers.dev/icy?url=<encoded stream url>
// Returns: { "title": "...", "genre": "...", "name": "..." }

const ALLOWED_ORIGIN = 'https://gravitytw.github.io';
// Only proxy stream hosts you actually use; an open proxy gets abused.
const ALLOWED_HOSTS = new Set(['stream.rcs.revma.com']);

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=15',
    },
  });
}

async function readIcyTitle(streamUrl) {
  const res = await fetch(streamUrl, {
    headers: { 'Icy-MetaData': '1', 'User-Agent': 'Mozilla/5.0 (compatible; IcyMetadataProxy/1.0)' },
    redirect: 'follow',
  });
  if (!res.ok || !res.body) throw new Error(`upstream ${res.status}`);

  const metaint = parseInt(res.headers.get('icy-metaint') || '', 10);
  const genre = res.headers.get('icy-genre') || '';
  const name = res.headers.get('icy-name') || '';
  if (!metaint) {
    await res.body.cancel().catch(() => {});
    return { title: '', genre, name };
  }

  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  let needed = metaint + 1; // audio bytes + 1 length byte, then metadata
  try {
    while (received < needed) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (received >= metaint + 1 && needed === metaint + 1) {
        const bufSoFar = concat(chunks, received);
        needed = metaint + 1 + bufSoFar[metaint] * 16;
        if (needed === metaint + 1) break; // metadata length 0: no title yet
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const buf = concat(chunks, received);
  if (buf.length <= metaint) return { title: '', genre, name };
  const metaLen = buf[metaint] * 16;
  if (!metaLen) return { title: '', genre, name };
  const meta = new TextDecoder('utf-8').decode(buf.slice(metaint + 1, metaint + 1 + metaLen));
  const match = meta.match(/StreamTitle='([^']*)'/);
  return { title: match ? match[1].trim() : '', genre, name };
}

function concat(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { out.set(c, offset); offset += c.length; }
  return out;
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }
    const url = new URL(request.url);
    if (url.pathname !== '/icy') return json({ error: 'not found' }, 404);

    const target = url.searchParams.get('url') || '';
    let parsed;
    try { parsed = new URL(target); } catch { return json({ error: 'invalid url' }, 400); }
    if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname)) {
      return json({ error: 'host not allowed' }, 403);
    }

    try {
      return json(await readIcyTitle(parsed.toString()));
    } catch (e) {
      return json({ error: 'upstream failed', title: '', genre: '', name: '' }, 502);
    }
  },
};
