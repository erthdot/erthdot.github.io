import {handleVisitorMetrics} from './server/visitor-metrics-worker.mjs';
import {route as pushRoute,PushState} from './server/push-worker.mjs';
export {PushState};
import {handle as privatePreview} from "./server/private-preview-worker.mjs";
import {ProjectBoard} from "./board.js";
export {ProjectBoard};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/visitor-metrics") {
      return handleVisitorMetrics(request,env);
    }
    if (url.pathname.startsWith("/api/push/")) {
      return pushRoute(request,env);
    }
    if (url.pathname.startsWith("/api/private-previews/")) {
      return privatePreview(request,env);
    }
    if (url.pathname === "/api/careanne") {
      // The shared CareAnne checklist now lives in the Firebase-authenticated
      // Client Space. Do not reactivate the separate legacy board or accept
      // old invitation tokens; keep the Durable Object class/data intact.
      return Response.json(
        { error: "This project now uses Erthdot Client Space.", clientSpace: "https://erthdot.com/client-preview.html" },
        { status: 410, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (url.pathname === "/client-manifest.json") {
      return handleClientManifest(url);
    }

    // Everything else — serve the static site unchanged.
    return env.ASSETS.fetch(request);
  }
};

function handleClientManifest(url) {
  const id = (url.searchParams.get("id") || "").trim();

  if (!id) {
    return new Response(JSON.stringify({ error: "Missing project id" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const startUrl = `/client-preview.html?id=${encodeURIComponent(id)}`;

  const manifest = {
    name: `${id} — Erthdot Project`,
    short_name: id,
    description: "Live project tracker from Erthdot Design Studio.",
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#090909",
    theme_color: "#090909",
    icons: [
      { src: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { src: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any maskable" }
    ]
  };

  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "no-store" // always fresh — a project's id shouldn't ever be cached against another
    }
  });
}
