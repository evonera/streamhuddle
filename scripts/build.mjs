import { execSync } from "child_process";
import fs from "fs";
import path from "path";

console.log("🚀 Starting build…");
try {
  // 1. Run Vite build
  execSync("npx vite build", { stdio: "inherit" });

  // The prerender crawler adds every link it finds to the sitemap. Live or
  // query-string pages in there mean a page needs `crawlLinks: false`.
  const sitemap = fs.readFileSync(path.resolve("dist/client/sitemap.xml"), "utf-8");
  const leaked = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]).filter((loc) => /[?#]|\/streamer\//.test(loc));
  if (leaked.length > 0) throw new Error(`sitemap.xml lists pages that must not be indexed: ${leaked.slice(0, 5).join(", ")}`);

  // 2. Prepare Cloudflare Pages output directory structure
  console.log("📦 Structuring output for Cloudflare Pages...");
  const distDir = path.resolve("dist");
  const tmpDir = path.resolve("dist-tmp");
  
  if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir);

  // Move client assets to the root of the output directory
  fs.renameSync(path.join(distDir, "client"), tmpDir);

  // Move server build to _worker.js directory
  const workerDir = path.join(tmpDir, "_worker.js");
  fs.renameSync(path.join(distDir, "server"), workerDir);

  // 3. Find prerendered public pages the worker can serve as static HTML.
  // Routes whose HTML depends on the session or on search params stay on SSR.
  const SSR_ONLY = new Set(["/admin", "/profile", "/sign-in", "/sign-up", "/roster", "/university"]);
  const staticPages = [];
  const walk = (dir, prefix) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "_worker.js" || entry.name === "assets") continue;
      const route = `${prefix}/${entry.name}`;
      if (fs.existsSync(path.join(dir, entry.name, "index.html")) && !SSR_ONLY.has(route)) staticPages.push(route);
      walk(path.join(dir, entry.name), route);
    }
  };
  if (fs.existsSync(path.join(tmpDir, "index.html"))) staticPages.push("/");
  walk(tmpDir, "");
  console.log(`📄 Static HTML routes: ${staticPages.join(", ")}`);

  // Requests matching these never invoke the worker (no Functions billing or CPU).
  fs.writeFileSync(
    path.join(tmpDir, "_routes.json"),
    JSON.stringify({ version: 1, include: ["/*"], exclude: ["/assets/*", "/hero/*"] }, null, 2),
  );

  // 4. Create Cloudflare Pages entrypoint with static asset fallback
  const workerEntry = `
import server from "./server.js";

const STATIC_PAGES = new Set(${JSON.stringify(staticPages)});

const SECURITY_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "content-security-policy-report-only":
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://player.twitch.tv https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https: wss:; frame-src https:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "cross-origin-resource-policy": "same-origin",
  "origin-agent-cluster": "?1",
};

function withHeaders(response, extra = {}) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...extra })) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Prerendered HTML lives at <route>/index.html. Asking the asset server for
// "<route>/" returns it directly; anything but a 200 HTML page falls back to SSR.
async function staticPage(request, env, pathname) {
  const assetUrl = new URL(request.url);
  assetUrl.pathname = pathname === "/" ? "/" : pathname + "/";
  assetUrl.search = "";
  const res = await env.ASSETS.fetch(new Request(assetUrl, { method: request.method, headers: request.headers }));
  if (res.status !== 200 || !(res.headers.get("content-type") || "").includes("text/html")) return null;
  return withHeaders(res, { "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const isRead = request.method === "GET" || request.method === "HEAD";

    if (isRead && STATIC_PAGES.has(url.pathname)) {
      try {
        const page = await staticPage(request, env, url.pathname);
        if (page) return page;
      } catch (err) {
        // Fall through to SSR
      }
    }

    // Only fetch from ASSETS if the URL has a file extension (static assets).
    // This prevents Cloudflare Pages' SPA fallback from swallowing SSR routes and API calls.
    const hasExtension = /\\.[a-zA-Z0-9]+$/.test(url.pathname);

    if (hasExtension) {
      try {
        let assetResponse = await env.ASSETS.fetch(request);
        // Pages redirects "/file.html" to "/file", which has no extension and
        // would then reach SSR (404). Serve the file at the URL that was asked
        // for, so verification files such as /google<id>.html return 200.
        if (assetResponse.status >= 300 && assetResponse.status < 400 && /\\.html?$/.test(url.pathname)) {
          const target = new URL(assetResponse.headers.get("location") || "", url);
          if (target.origin === url.origin && target.pathname === url.pathname.replace(/\\.html?$/, "")) {
            assetResponse = await env.ASSETS.fetch(new Request(target, request));
          }
        }
        // Pages answers a missing file with the prerendered index.html (200).
        // Treat HTML for a non-.html path as a miss so server routes such as
        // /robots.txt and /llms.txt reach SSR instead of returning the homepage.
        const isHtmlFallback =
          !/\\.html?$/.test(url.pathname) &&
          (assetResponse.headers.get("content-type") || "").includes("text/html");
        if (assetResponse.status !== 404 && !isHtmlFallback) {
          return assetResponse;
        }
      } catch (err) {
        // Ignore errors from asset fetch
      }
    }

    // Pass environment variables to globalThis so they are accessible 
    // via process.env polyfills if needed (e.g., Better Auth).
    Object.assign(globalThis, env);
    if (!globalThis.process) {
      globalThis.process = { env: env };
    } else if (!globalThis.process.env) {
      globalThis.process.env = env;
    } else {
      Object.assign(globalThis.process.env, env);
    }

    // Fallback to SSR
    return withHeaders(await server.fetch(request, env, ctx));
  }
};
`;
  fs.writeFileSync(path.join(workerDir, "index.js"), workerEntry.trim());

  // 5. Replace dist with the restructured output
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.renameSync(tmpDir, distDir);

  console.log("✅ Build complete. Output structured for Cloudflare Pages.");
  process.exit(0);
} catch (err) {
  console.error("❌ Build failed:", err);
  process.exit(1);
}
