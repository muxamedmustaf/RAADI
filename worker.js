export default {
  async fetch(request, env, ctx) {
    try {
      return await env.ASSETS.fetch(request);
    } catch (e) {
      return new Response('Error: ' + e.message, { status: 500 });
    }
  }
};
