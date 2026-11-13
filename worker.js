export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 1. مسار جلب الإعدادات (مهم جداً لملف supabase.js)
    if (url.pathname === '/api/config') {
      return new Response(JSON.stringify({
        SUPABASE_URL: env.SUPABASE_URL || '',
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY || ''
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // 2. مسار التحقق من الأدمن (إذا كنت تستخدمه)
    if (url.pathname === '/api/verify-admin' && request.method === 'POST') {
      try {
        const body = await request.json();
        const isValid = body.password === env.ADMIN_PASSWORD;
        return new Response(JSON.stringify({ valid: isValid }), {
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
        });
      } catch (err) {
        return new Response(JSON.stringify({ valid: false }), { status: 400 });
      }
    }

    // 3. جلب الملفات الثابتة (HTML, CSS, JS, Images)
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
