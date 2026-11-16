export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type'
        }
      });
    }

    if (url.pathname === '/api/config') {
      return new Response(JSON.stringify({
        SUPABASE_URL: env.SUPABASE_URL || env.supabase_url || '',
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY || env.supabase_anon_key || ''
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (url.pathname === '/api/verify-admin' && request.method === 'POST') {
      try {
        const body = await request.json();
        const expectedPassword = String(env.ADMIN_PASSWORD || env.admin_password || '').trim();
        const providedPassword = String(body?.password || '').trim();
        const isValid = Boolean(expectedPassword) && providedPassword === expectedPassword;

        return new Response(JSON.stringify({ valid: isValid }), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } catch (_) {
        return new Response(JSON.stringify({ valid: false }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      }
    }

    try {
      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        return await env.ASSETS.fetch(request);
      }
      return new Response('Assets binding not found', { status: 500 });
    } catch (e) {
      return new Response('Worker Error: ' + e.message, { status: 500 });
    }
  }
};
