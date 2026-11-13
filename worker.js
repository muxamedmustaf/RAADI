export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const supabaseUrl = env.SUPABASE_URL;
    const supabaseKey = env.SUPABASE_ANON_KEY;

    // 1. Hubinta Password-ka Admin-ka ee ku kaydsan Cloudflare
    if (url.pathname === '/api/verify-admin' && request.method === 'POST') {
      try {
        const body = await request.json();
        const isValid = body.password === env.ADMIN_PASSWORD;
        return new Response(JSON.stringify({ valid: isValid }), {
          headers: { 'Content-Type': 'application/json' }
        });
      } catch (e) {
        return new Response(JSON.stringify({ valid: false }), { status: 400 });
      }
    }

    // 2. API Proxy: Wuxuu si sax ah ugu gudbinayaa codsiyada Supabase
    if (url.pathname.startsWith('/api/')) {
      const apiPath = url.pathname.replace(/^\/api/, '');
      const targetUrl = `${supabaseUrl}${apiPath}${url.search}`;

      const newHeaders = new Headers(request.headers);
      newHeaders.set('apikey', supabaseKey);
      newHeaders.set('Authorization', `Bearer ${supabaseKey}`);
      newHeaders.delete('Host');

      const proxyRequest = new Request(targetUrl, {
        method: request.method,
        headers: newHeaders,
        body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
        redirect: request.redirect
      });

      return fetch(proxyRequest);
    }

    // 3. Sitemap-ka firfircoon (Dynamic Sitemap)
    if (url.pathname === '/sitemap.xml') {
      try {
        const response = await fetch(`${supabaseUrl}/rest/v1/listings?select=id,updated_at`, {
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
          }
        });

        let listings = [];
        if (response.ok) {
          listings = await response.json();
        }

        const domain = `https://${url.host}`;
        let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
        xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
        xml += `  <url>\n    <loc>${domain}/</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>\n`;

        for (const item of listings) {
          const lastmod = item.updated_at ? new Date(item.updated_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
          xml += `  <url>\n    <loc>${domain}/listing.html?id=${item.id}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
        }

        xml += `</urlset>`;

        return new Response(xml, {
          headers: {
            'Content-Type': 'application/xml; charset=UTF-8',
            'Cache-Control': 'public, max-age=3600'
          }
        });
      } catch (error) {
        return new Response('Error generating sitemap', { status: 500 });
      }
    }

    // 4. Faylalka caadiga ah ee website-ka
    return env.ASSETS.fetch(request);
  }
};
