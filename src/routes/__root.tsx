import type { ConvexQueryClient } from "@convex-dev/react-query"
import type { QueryClient } from "@tanstack/react-query"
import {
  createRootRouteWithContext,
  HeadContent,
  Scripts,
  useRouteContext,
} from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"

import { DefaultCatchBoundary } from "@/components/default-catch-boundary"
import { NotFound } from "@/components/not-found"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { WebVitals } from "@/components/web-vitals"
import { getToken } from "@/lib/auth-server"
import { BetterAuthConvexProvider } from "@/lib/convex-auth"
import { seo } from "@/lib/seo"
import {
  REPO_URL,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  SITE_URL,
} from "@/lib/site"

import appCss from "../styles.css?url"



const getAuth = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await getToken()
  } catch (err: any) {
    console.error("GET_AUTH_ERROR", err)
    return null
  }
})

// Public site token; it is embedded in every page by design.
const CF_ANALYTICS_TOKEN = "19de23e358cd4281a509809d482a831e"

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/logo512.png`,
      sameAs: [REPO_URL],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: "en-US",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: SITE_NAME,
      url: `${SITE_URL}/roster`,
      description: SITE_DESCRIPTION,
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires a modern web browser",
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Lifetime Pro", price: "29.99", priceCurrency: "USD", url: `${SITE_URL}/pricing` },
      ],
    },
  ],
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
  convexQueryClient: ConvexQueryClient
}>()({
  beforeLoad: async (ctx) => {
    const token = await getAuth()
    if (token) {
      ctx.context.convexQueryClient.serverHttpClient?.setAuth(token)
    }
    return {
      isAuthenticated: !!token,
      token,
    }
  },
  head: ({ matches }) => {
    const isNotFound = matches.some(
      (m) => m.status === "notFound" || Reflect.get(m, "_notFound") === true,
    )
    return {
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "color-scheme", content: "light dark" },
      { name: "format-detection", content: "telephone=no" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: SITE_NAME },
      // Search Console (HTML-tag method for https://streamhuddle.pages.dev/) and Bing Webmaster Tools.
      { name: "google-site-verification", content: "DyvqQ5ODUM_ZLJ8EyQVcrl-2cRTo93J-PYFalBPVAqM" },
      { name: "msvalidate.01", content: "BEB28434FB3E22C840AE52896F392852" },
      ...(isNotFound
        ? [
            { title: `Page not found · ${SITE_NAME}` },
            { name: "robots", content: "noindex" },
          ]
        : seo({
            title: SITE_TITLE,
            description: SITE_DESCRIPTION,
            image: "/og.png",
          })),
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // rel=canonical is per-route (links don't dedupe across route heads).
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/favicon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      // Fediverse verification: fill in your own profile URL.
      // { rel: "me", href: "https://mastodon.social/@ramonclaudio" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(jsonLd),
      },
      // Cloudflare Web Analytics. Pages can't auto-inject it because the
      // worker, not the static asset server, returns the HTML.
      ...(import.meta.env.PROD
        ? [
            {
              src: "https://static.cloudflareinsights.com/beacon.min.js",
              defer: true,
              "data-cf-beacon": JSON.stringify({ token: CF_ANALYTICS_TOKEN }),
            },
          ]
        : []),
    ],
  }
  },
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const context = useRouteContext({ from: Route.id })
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)" />
        <HeadContent />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-2 focus:text-background focus:ring-2 focus:ring-ring focus:outline-none"
        >
          Skip to content
        </a>
        <BetterAuthConvexProvider
          client={context.convexQueryClient.convexClient}
          initialToken={context.token}
        >
          <ThemeProvider>
            <WebVitals />
            <main id="main">{children}</main>
            <Toaster />
          </ThemeProvider>
        </BetterAuthConvexProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__name = (target, value) => { Object.defineProperty(target, "name", { value, configurable: true }); return target; };`,
          }}
        />
        <Scripts />
      </body>
    </html>
  )
}
