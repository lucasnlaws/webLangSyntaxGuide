// アプリごとに固有の名前にする
const CACHE_PREFIX = "webLangSyntaxGuide";

// アプリ更新時に v1 → v2 → v3 と変更
const CACHE_VERSION = "v1";
const CACHE_NAME = `${CACHE_PREFIX}-${CACHE_VERSION}`;

// 実在するファイルだけを登録
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
  // 必要なら追加
  // "./css/style.css",
  // "./js/app.js"
];

// インストール：基本ファイルを保存
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(
        // 古いコピーを使わず、必ず最新を取得する
        CORE_FILES.map(url => new Request(url, { cache: "reload" }))
      ))
      .then(() => self.skipWaiting())
  );
});

// 有効化：このアプリの古いキャッシュだけ削除
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith(`${CACHE_PREFIX}-`) &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// ページ本体はネット優先（5秒つながらなければ保存済みを表示）
// その他の同一サイトのファイルは保存済み優先
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  // GET以外・外部サイトへの通信は対象外
  if (request.method !== "GET" ||
      url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await Promise.race([
          fetch(request),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("timeout")), 5000))
        ]);
        if (response.status === 200) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await cache.match(request)) ||
               (await cache.match("./index.html"));
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    // 通常の成功応答(200)だけ保存（動画の部分応答などで失敗しないため）
    if (response.status === 200) {
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
