export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // 1. Sitemap-ka firfircoon (Dynamic Sitemap)
    if (url.pathname === '/sitemap.xml') {
      try {
        const supabaseUrl = env.SUPABASE_URL;
        const supabaseKey = env.SUPABASE_ANON_KEY;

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
        
        xml += `  <url>\n`;
        xml += `    <loc>${domain}/</loc>\n`;
        xml += `    <changefreq>daily</changefreq>\n`;
        xml += `    <priority>1.0</priority>\n`;
        xml += `  </url>\n`;

        for (const item of listings) {
          const lastmod = item.updated_at ? new Date(item.updated_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
          xml += `  <url>\n`;
          xml += `    <loc>${domain}/listing.html?id=${item.id}</loc>\n`;
          xml += `    <lastmod>${lastmod}</lastmod>\n`;
          xml += `    <changefreq>weekly</changefreq>\n`;
          xml += `    <priority>0.8</priority>\n`;
          xml += `  </url>\n`;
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

    // 2. Faylalka caadiga ah ee Static-ga ah
    return env.ASSETS.fetch(request);
  }
};
