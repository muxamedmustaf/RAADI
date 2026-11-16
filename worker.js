if (url.pathname === "/api/verify-admin" && request.method === "POST") {
  try {
    const body = await request.json();
    const expectedSecret = env.ADMIN_PASSWORD || env.admin_password || "";
    const isValid = Boolean(expectedSecret) && body.password === expectedSecret;
    return new Response(JSON.stringify({ valid: isValid }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    });
  } catch (e) {
    return new Response(JSON.stringify({ valid: false }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }
}
