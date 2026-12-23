import { api } from "@convex/_generated/api"
import { curatedLists } from "@convex/curatedLists"
import type { CuratedKind } from "@convex/curatedLists"
import { createFileRoute, Link } from "@tanstack/react-router"

import { CuratedListCard } from "@/components/curated-lists"
import Container from "@/components/home/container"
import Footer from "@/components/home/footer"
import Navbar from "@/components/home/navbar"
import { buttonVariants } from "@/components/ui/button"
import { seo } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"
import { useOptionalQuery } from "@/lib/use-optional-query"

const TITLE = "Streamer Lists: Awards, Games & Groups | StreamHuddle"
const DESCRIPTION =
  "Pick an award year, game, group or language and watch its top Twitch and Kick streamers live in one grid. Free, with no sign-in."

const SECTIONS: Array<{ kind: CuratedKind; title: string; text: string }> = [
  { kind: "awards", title: "Streamer Awards winners", text: "Every category from each year of The Streamer Awards, with the winners ready to watch." },
  { kind: "game", title: "By game", text: "The streamers to open when you want one game from several points of view." },
  { kind: "community", title: "Groups and communities", text: "Creators who live, play or collab together, plus a list for Kick." },
  { kind: "language", title: "By language", text: "Big channels that stream in Spanish, German, French and Portuguese." },
]

export const Route = createFileRoute("/lists/")({
  head: () => {
    const url = `${SITE_URL}/lists`
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Streamer lists",
      description: DESCRIPTION,
      url,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: curatedLists.length,
        itemListElement: curatedLists.map((list, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: list.heading,
          url: `${url}/${list.slug}`,
        })),
      },
    }
    return {
      meta: seo({ title: TITLE, description: DESCRIPTION, image: "/og.png", url }),
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: ListsPage,
})

function ListsPage() {
  const counts = useOptionalQuery(api.curated.getLiveCounts, {})
  const live = new Map(counts?.map((c) => [c.slug, c.live]))

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-28 pb-8 md:pt-36">
        <Container>
          <header className="max-w-2xl">
            <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl">Streamer lists</h1>
            <p className="mt-4 text-lg text-pretty text-muted-foreground">
              Pick a game, a friend group or a language, and watch its streamers live in one grid. Every list is free to
              open and you don&apos;t need an account.
            </p>
          </header>
          {SECTIONS.map((section) => (
            <section key={section.kind} aria-labelledby={`lists-${section.kind}`} className="mt-14">
              <h2 id={`lists-${section.kind}`} className="text-2xl font-semibold tracking-tight">{section.title}</h2>
              <p className="mt-1 text-muted-foreground">{section.text}</p>
              <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {curatedLists.filter((l) => l.kind === section.kind).map((list) => (
                  <li key={list.slug}>
                    <CuratedListCard list={list} live={live.get(list.slug)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section className="mt-16 flex flex-col items-start justify-between gap-4 rounded-2xl bg-card p-6 ring-1 ring-foreground/5 md:flex-row md:items-center dark:ring-foreground/10">
            <div>
              <h2 className="text-lg font-semibold">Don&apos;t see your streamers?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Build your own grid, then save it as a StreamList and share the link.</p>
            </div>
            <Link to="/roster" className={buttonVariants()}>Build a grid</Link>
          </section>
          <p className="mt-8 text-xs text-muted-foreground">
            Game artwork from <a className="underline underline-offset-4 hover:text-foreground" href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>. StreamHuddle isn&apos;t affiliated with these streamers, games or platforms.
          </p>
        </Container>
      </main>
      <Footer />
    </div>
  )
}
