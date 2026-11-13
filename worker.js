// ================= Cloudflare Worker الوسيط الأصلي السليم =================
export default {
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);

      // تمرير طلبات الـ API الآمنة (مثل Supabase proxy أو التحقق)
      if (url.pathname.startsWith('/api/')) {
        // إذا كان لديك توجيه مخصص للـ API، ضعه هنا، وإلا دع الملفات الثابتة تعمل
      }

      // إعادة الملفات الثابتة (HTML, JS, CSS, Images) بشكل مباشر وسليم
      return await env.ASSETS.fetch(request);
    } catch (e) {
      return new Response('Worker Error: ' + e.message, { status: 500 });
    }
  }
};
