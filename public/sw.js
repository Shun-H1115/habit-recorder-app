// Only handle launching the app. Never store pages, auth responses or study data.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/") return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
      <html lang="ja"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>iroha — オフライン</title>
      <style>body{margin:0;display:grid;min-height:100svh;place-items:center;background:#f5f7fb;
      font:16px/1.8 system-ui,sans-serif;color:#26354d;text-align:center}main{padding:24px}
      b{color:#3976dc;font-size:30px}h1{font-size:21px}a{display:inline-block;background:#3976dc;
      border-radius:10px;color:white;text-decoration:none;padding:10px 24px}</style>
      <main><b>iroha.</b><h1>インターネットに接続できません</h1>
      <p>接続を確認してから、もう一度お試しください。</p>
      <a href="/">再読み込み</a></main></html>`,
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
