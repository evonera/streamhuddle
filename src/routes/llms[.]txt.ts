import { createFileRoute } from '@tanstack/react-router'
import { allPosts } from 'content-collections'
import { curatedLists } from '@convex/curatedLists'
import { toolLinks } from '@/lib/tool-pages'
import { SITE_URL, SITE_NAME, REPO_URL } from '@/lib/site'

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: async () => {
        const content = `# ${SITE_NAME}

> ${SITE_NAME} is a free, browser-based multi-stream viewer. It plays up to 30 live streams from Twitch, Kick and YouTube (plus custom embed URLs) side by side in one tab, with no account required.

## Key facts
- Free to use, no sign-in needed to watch. Optional account to save layouts.
- Platforms: Twitch, Kick, YouTube, and custom embed URLs.
- Up to 30 streams in one grid; switch audio and chat between streams.
- StreamLists: save a set of streams and share it as a link. Browse community lists on Discover.
- Lifetime Pro: one-time $29.99 for unlimited saved layouts, premium themes and a Pro badge. Watching stays free.
- Works in any modern desktop or mobile browser; nothing to install.

## How to open streams directly
- ${SITE_URL}/roster?streams=twitch:CHANNEL,kick:CHANNEL,youtube:VIDEO_ID
- Bare names default to Twitch, e.g. ${SITE_URL}/roster?streams=shroud,pokimane

## Pages
- [Multi-stream viewer](${SITE_URL}/roster): open the viewer
- [Discover StreamLists](${SITE_URL}/discover): community multi-stream setups and upcoming events
- [Streamer lists](${SITE_URL}/lists): curated line-ups by game, group and language
- [Pricing](${SITE_URL}/pricing): Free vs Lifetime Pro
- [Blog](${SITE_URL}/blog): guides to watching multiple streams
${allPosts.map((p) => `- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.description}`).join("\n")}

## Free tools
${toolLinks.map((t) => `- [${t.label}](${SITE_URL}${t.path})`).join("\n")}

## Streamer lists
${curatedLists.map((l) => `- [${l.heading}](${SITE_URL}/lists/${l.slug}): ${l.description}`).join("\n")}

## Project
- Open source (AGPL-3.0): ${REPO_URL}
`

        return new Response(content, {
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        })
      },
    },
  },
})
