
const SESSION_TTL_SECONDS = 8 * 60 * 60;

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function signSessionToken(secret) {
  const encoder = new TextEncoder();
  const payload = {
    role: 'admin',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  };
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

async function verifySessionToken(request, env) {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 16) return false;

  const authHeader = request.headers.get('Authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;

  const token = match[1].trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  const [payloadB64, sigB64] = parts;
  const encoder = new TextEncoder();

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const validSig = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sigB64),
      encoder.encode(payloadB64)
    );
    if (!validSig) return false;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload || payload.role !== 'admin' || typeof payload.exp !== 'number') {
      return false;
    }
    return payload.exp > nowSec;
  } catch (_) {
    return false;
  }
}

function getServiceHeaders(env) {
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };
}

function sanitizeEventPayload(body) {
  const allowedTypes = new Set(['visit_start', 'store_open', 'listing_open']);
  const eventType = String(body?.event_type || '').trim();
  if (!allowedTypes.has(eventType)) {
    return { error: 'Invalid event_type' };
  }

  const visitorId = String(body?.visitor_id || '').trim();
  const sessionId = String(body?.session_id || '').trim();
  if (visitorId.length < 8 || visitorId.length > 120 || sessionId.length < 8 || sessionId.length > 120) {
    return { error: 'Invalid visitor_id or session_id' };
  }

  const cleanText = (v, max = 180) => {
    const s = String(v ?? '').trim();
    return s ? s.slice(0, max) : null;
  };

  return {
    record: {
      event_key: crypto.randomUUID(),
      event_type: eventType,
      visitor_id: visitorId,
      session_id: sessionId,
      platform: cleanText(body?.platform, 60) || 'web',
      device: cleanText(body?.device_type || body?.device, 60) || 'unknown',
      browser: cleanText(body?.browser, 80) || 'unknown',
      store_name: cleanText(body?.store_name, 160),
      listing_id: cleanText(body?.listing_id, 120),
      listing_title: cleanText(body?.listing_title, 220),
      is_read: false,
      is_archived: false
    }
  };
}

async function handleVerifyAdmin(request, env) {
  let body = {};
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ valid: false, error: 'Invalid JSON' }, 400);
  }

  const providedPass = String(body?.password || '');
  const expectedPass = String(env.ADMIN_PASSWORD || '');

  if (!expectedPass || !providedPass || providedPass !== expectedPass) {
    return jsonResponse({ valid: false }, 401);
  }

  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 16) {
    return jsonResponse({ valid: false, error: 'Session secret not configured' }, 500);
  }

  const token = await signSessionToken(env.ADMIN_SESSION_SECRET);
  return jsonResponse({
    valid: true,
    token,
    expires_in: SESSION_TTL_SECONDS
  });
}

async function handleVisitorEvents(request, env) {
  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'Server Supabase configuration missing' }, 500);
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400);
    }

    const { record, error } = sanitizeEventPayload(body);
    if (error) {
      return jsonResponse({ error }, 400);
    }
    record.country = String(request.cf?.country || '').slice(0, 2) || null;
record.city = String(request.cf?.city || '').slice(0, 100) || null;

    const res = await fetch(`${supabaseUrl}/rest/v1/visitor_events`, {
      method: 'POST',
      headers: getServiceHeaders(env),
      body: JSON.stringify(record)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return jsonResponse({ error: errText || 'Failed to record visitor event' }, res.status);
    }

    const rows = await res.json().catch(() => []);
    return jsonResponse({ ok: true, event: Array.isArray(rows) ? rows[0] : rows }, 201);
  }

  const isAdmin = await verifySessionToken(request, env);
  if (!isAdmin) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get('include_archived') === 'true';
    const limitRaw = Number(url.searchParams.get('limit') || 100);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 300) : 100;

    const filter = includeArchived ? '' : '&is_archived=eq.false';
    const endpoint = `${supabaseUrl}/rest/v1/visitor_events?select=*${filter}&order=created_at.desc&limit=${limit}`;

    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json'
      }
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return jsonResponse({ error: errText || 'Failed to load visitor events' }, res.status);
    }

    const events = await res.json().catch(() => []);
    return jsonResponse({ events: Array.isArray(events) ? events : [] });
  }

  if (request.method === 'PATCH') {
    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400);
    }

    const action = String(body?.action || '').trim();

    if (action === 'read_all') {
      const res = await fetch(`${supabaseUrl}/rest/v1/visitor_events?is_archived=eq.false`, {
        method: 'PATCH',
        headers: getServiceHeaders(env),
        body: JSON.stringify({ is_read: true })
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return jsonResponse({ error: errText || 'Failed to mark events as read' }, res.status);
      }
      return jsonResponse({ ok: true, action: 'read_all' });
    }

    if (action === 'archive') {
      const ids = Array.isArray(body?.ids)
        ? body.ids.map(x => String(x || '').trim()).filter(Boolean)
        : [];
      if (!ids.length) {
        return jsonResponse({ error: 'No event ids provided' }, 400);
      }
      const encodedIn = ids.map(id => encodeURIComponent(id)).join(',');
      const res = await fetch(`${supabaseUrl}/rest/v1/visitor_events?id=in.(${encodedIn})`, {
        method: 'PATCH',
        headers: getServiceHeaders(env),
        body: JSON.stringify({ is_archived: true, is_read: true })
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return jsonResponse({ error: errText || 'Failed to archive events' }, res.status);
      }
      return jsonResponse({ ok: true, action: 'archive', ids });
    }

    return jsonResponse({ error: 'Unsupported PATCH action' }, 400);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/config') {
      if (request.method !== 'GET') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }

      const supabaseUrl = String(env.SUPABASE_URL || '').trim();
      const supabaseAnonKey = String(env.SUPABASE_ANON_KEY || '').trim();

      if (!supabaseUrl || !supabaseAnonKey) {
        return jsonResponse({
          error: 'Supabase public configuration missing'
        }, 500);
      }

      return jsonResponse({
        SUPABASE_URL: supabaseUrl,
        SUPABASE_ANON_KEY: supabaseAnonKey
      });
    }

    if (url.pathname === '/api/verify-admin') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Method not allowed' }, 405);
      }
      return await handleVerifyAdmin(request, env);
    }

    if (url.pathname === '/api/visitor-events') {
      return await handleVisitorEvents(request, env);
    }

    if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return await env.ASSETS.fetch(request, env, ctx);
    }

    return new Response('Not found', { status: 404 });
  }
};
