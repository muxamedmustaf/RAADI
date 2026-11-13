// ================= Cloudflare Worker (التعديل الفوري للإصلاح) =================
export default {
  async fetch(request, env, ctx) {
    try {
      // إرجاع الملفات الثابتة مباشرة من سحابة Cloudflare دون أي تأخير
      return await env.ASSETS.fetch(request);
    } catch (e) {
      return new Response('Error: ' + e.message, { status: 500 });
    }
  }
};
