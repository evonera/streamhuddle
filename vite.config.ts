import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import contentCollections from "@content-collections/vite"
import { visualizer } from "rollup-plugin-visualizer"
import { defineConfig, loadEnv } from "vite"
import { curatedLists, gameArtUrl } from "./convex/curatedLists"
import fs from "fs"
import mdx from "@mdx-js/rollup"
import remarkFrontmatter from "remark-frontmatter"
import remarkMdxFrontmatter from "remark-mdx-frontmatter"

// Derive CONVEX_SITE_URL from CONVEX_DEPLOYMENT when not set explicitly.
// e.g. "dev:foo" -> "https://foo.convex.site"
function getConvexSiteUrl(deployment: string | undefined) {
  if (!deployment) return undefined
  const projectName = deployment.split(":")[1]
  return `https://${projectName}.convex.site`
}

// Cloudflare Pages builds expose CF_PAGES_URL, the per-deployment URL such as
// "https://<hash>.<project>.pages.dev". Strip the deployment label so canonical
// links point at the project's stable "<project>.pages.dev" origin. Used only
// when SITE_URL is not configured; set SITE_URL for a custom domain.
function getPagesProjectUrl(pagesUrl: string | undefined) {
  if (!pagesUrl) return undefined
  try {
    const { hostname } = new URL(pagesUrl)
    const labels = hostname.split(".")
    if (!hostname.endsWith(".pages.dev") || labels.length < 4) return undefined
    const projectUrl = `https://${labels.slice(1).join(".")}`
    console.warn(`⚠️  SITE_URL is not set; using Cloudflare Pages origin ${projectUrl}`)
    return projectUrl
  } catch {
    return undefined
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "")

  // Parse wrangler.json for fallback vars (Cloudflare Pages doesn't pass [vars] to build script)
  let wranglerVars: Record<string, string> = {};
  try {
    const wranglerConfig = JSON.parse(fs.readFileSync("wrangler.json", "utf-8"));
    if (wranglerConfig.vars) {
      wranglerVars = wranglerConfig.vars;
    }
  } catch (e) {
    console.warn("⚠️  Failed to read or parse wrangler.json:", e);
  }

  const convexUrl = env.VITE_CONVEX_URL || wranglerVars.VITE_CONVEX_URL
  const convexSiteUrl = env.VITE_CONVEX_SITE_URL || wranglerVars.VITE_CONVEX_SITE_URL || getConvexSiteUrl(env.CONVEX_DEPLOYMENT)
  const configuredSiteUrl =
    env.VITE_SITE_URL ||
    wranglerVars.VITE_SITE_URL ||
    env.SITE_URL ||
    wranglerVars.SITE_URL ||
    getPagesProjectUrl(env.CF_PAGES_URL)
  if (mode === "production" && !configuredSiteUrl) {
    throw new Error("❌ Build failed: VITE_SITE_URL or SITE_URL must be set for production builds.")
  }
  const siteUrl = configuredSiteUrl || "http://localhost:3000"

  if (!convexUrl) {
    throw new Error("❌ Build failed: VITE_CONVEX_URL is missing. Ensure it is set in env vars or vars within wrangler.json.");
  }

  return {
    server: {
      port: 3000,
      warmup: {
        clientFiles: [
          "./src/router.tsx",
          "./src/routes/**/*.{ts,tsx}",
          "./src/components/**/*.tsx",
          "./src/lib/*.ts",
          "./src/styles.css",
        ],
      },
    },
    resolve: {
      tsconfigPaths: true,
    },
    optimizeDeps: {
      include: [
        "@better-auth/core/db",
        "@better-auth/core/env",
        "@better-auth/core/error",
        "@better-auth/core/utils/db",
        "@better-auth/core/utils/error-codes",
        "@better-auth/core/utils/json",
        "@better-auth/core/utils/string",
        "@better-auth/utils/base64",
        "@better-auth/utils/binary",
        "@better-auth/utils/hmac",
        "@better-fetch/fetch",
        "@noble/hashes/hkdf.js",
        "@noble/hashes/sha2.js",
        "@tanstack/router-core",
        "@tanstack/router-core/ssr/client",
        "defu",
        "jose",
        "nanostores",
        "seroval",
      ],
    },
    ssr: command === "build" ? {
      // Bundle everything for Cloudflare Pages worker, since it doesn't have node_modules
      noExternal: true,
      target: "webworker",
      resolve: {
        conditions: ["workerd", "worker", "browser", "import", "require"],
        externalConditions: ["workerd", "worker", "browser", "import", "require"],
      }
    } : undefined,
    define: {
      "process.env.VITE_CONVEX_URL": JSON.stringify(convexUrl),
      "process.env.VITE_CONVEX_SITE_URL": JSON.stringify(convexSiteUrl),
      "process.env.CONVEX_SITE_URL": JSON.stringify(convexSiteUrl),
      "process.env.SITE_URL": JSON.stringify(siteUrl),
      "import.meta.env.VITE_CONVEX_URL": JSON.stringify(convexUrl),
      "import.meta.env.VITE_CONVEX_SITE_URL": JSON.stringify(convexSiteUrl),
      "import.meta.env.VITE_SITE_URL": JSON.stringify(siteUrl),
    },
    plugins: [
      {
        enforce: "pre",
        ...mdx({
          remarkPlugins: [remarkFrontmatter, remarkMdxFrontmatter],
        }),
      },
      {
        name: "fix-convex-better-auth-dynamic-import",
        enforce: "pre",
        transform(code: string, id: string) {
          if (id.includes("@convex-dev/better-auth") && code.includes('@tanstack/react-start/server')) {
            const staticImport = `import { getRequestHeaders as _getRequestHeaders } from "@tanstack/react-start/server";\n`;
            const modifiedCode = code.replace(
              /const \{ getRequestHeaders \} = await import\("@tanstack\/react-start\/server"\);/g,
              `const getRequestHeaders = _getRequestHeaders;`
            );
            return staticImport + modifiedCode;
          }
        }
      },
      devtools(),
      contentCollections(),
      tailwindcss(),
      tanstackStart({
        srcDirectory: "src",
        prerender: {
          enabled: true,
          crawlLinks: true,
        },
        sitemap: {
          enabled: true,
          host: siteUrl,
        },
        // Declared pages win over crawled ones, so these keep auth-gated,
        // redirecting, and duplicate URLs out of sitemap.xml.
        pages: [
          ...["/admin", "/profile", "/sign-in", "/sign-up", "/university", "/blog/", "/lists/"].map((path) => ({
            path,
            sitemap: { exclude: true },
          })),
          // Not crawled: they link to streamer profiles and prefilled grids,
          // which must stay out of the prerender and the sitemap. lastmod
          // follows the line-up date, not the build date.
          ...curatedLists.map((list) => ({
            path: `/lists/${list.slug}`,
            prerender: { crawlLinks: false },
            sitemap: {
              lastmod: list.updated,
              ...(list.game ? { images: [{ loc: gameArtUrl(list.game, "1080p"), title: list.game.name }] } : {}),
            },
          })),
        ],
      }),
      viteReact(),
      process.env.ANALYZE ? visualizer({
          filename: ".output/stats.html",
          open: true,
          gzipSize: true,
          brotliSize: true,
        }) : undefined,
    ].filter(Boolean) as any,
  }
})
