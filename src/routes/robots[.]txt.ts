import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: async () => {
        // Use process.env.SITE_URL injected by vite.config.ts to perfectly match the sitemap plugin
        const siteUrl = process.env.SITE_URL || "http://localhost:3000"
        
        const robots = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /profile

# AI assistants (ChatGPT, Claude, Gemini, Perplexity, Apple) may read the
# public pages so they can describe and recommend StreamHuddle.
# Bytespider ignores crawl budgets, so it stays blocked.
User-agent: Bytespider
Disallow: /

Sitemap: ${siteUrl}/sitemap.xml`

        return new Response(robots, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        })
      },
    },
  },
})
