import { getCuratedList } from "@convex/curatedLists"
import { Link } from "@tanstack/react-router"

import { CuratedListCard } from "@/components/curated-lists"
import { buttonVariants } from "@/components/ui/button"

const FEATURED = [
  "streamer-awards-2026-winners",
  "gta-6-streamers",
  "amp-streamers",
  "core-streamers",
  "otk-streamers",
  "league-of-legends-streamers",
]

/** Links into the lists, with faces, for pages that would otherwise not mention a streamer. */
export function FeaturedLists({ title = "Watch popular streamers together", className }: { title?: string; className?: string }) {
  const lists = FEATURED.map(getCuratedList).filter((l) => l !== undefined).slice(0, 6)
  return (
    <section aria-labelledby="featured-lists" className={className}>
      <h2 id="featured-lists" className="text-2xl font-semibold tracking-tight">{title}</h2>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lists.map((list) => (
          <li key={list.slug}>
            <CuratedListCard list={list} />
          </li>
        ))}
      </ul>
      <Link to="/lists" className={buttonVariants({ variant: "secondary", className: "mt-6" })}>See all streamer lists</Link>
    </section>
  )
}
