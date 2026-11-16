export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/config') {
      return new Response(JSON.stringify({
        SUPABASE_URL: env.SUPABASE_URL || '',
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY || ''
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (url.pathname === '/api/verify-admin' && request.method === 'POST') {
      try {
        const body = await request.json();
        const expectedPassword = env.ADMIN_PASSWORD || env.admin_password || '';
        const isValid = Boolean(expectedPassword) && body.password === expectedPassword;
        return new Response(JSON.stringify({ valid: isValid }), {
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
          }
        });
      } catch (_) {
        return new Response(JSON.stringify({ valid: false }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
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
