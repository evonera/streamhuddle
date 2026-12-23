import { channelKey, gameArtUrl, gameCoverUrl } from "@convex/curatedLists"
import type { CuratedList } from "@convex/curatedLists"
import { Link } from "@tanstack/react-router"

import { Face, FaceStack } from "@/components/streamer-faces"
import { Badge } from "@/components/ui/badge"

/** Red dot + text, so live status never relies on color alone. */
export function LiveBadge({ children }: { children: React.ReactNode }) {
  return (
    <Badge variant="secondary">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-red-500" />
      {children}
    </Badge>
  )
}

export function CuratedListCard({
  list,
  live = 0,
  headingLevel: Heading = "h3",
}: {
  list: CuratedList
  live?: number
  headingLevel?: "h2" | "h3"
}) {
  return (
    <Link
      to="/lists/$slug"
      params={{ slug: list.slug }}
      className="group flex h-full gap-4 rounded-2xl bg-card p-4 text-card-foreground shadow-sm ring-1 ring-foreground/5 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 dark:ring-foreground/10"
    >
      {list.game ? (
        <img
          src={gameCoverUrl(list.game)}
          alt=""
          width={264}
          height={374}
          loading="lazy"
          decoding="async"
          className="aspect-[264/374] w-16 shrink-0 self-start rounded-lg bg-muted object-cover"
        />
      ) : (
        <span aria-hidden="true" className="grid w-16 shrink-0 grid-cols-2 gap-1 self-start">
          {list.channels.slice(0, 4).map((c) => (
            <Face key={channelKey(c)} channel={c} className="aspect-square size-auto w-full rounded-lg text-sm" />
          ))}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5" lang={list.language}>
        <Heading className="text-base leading-snug font-semibold text-foreground underline-offset-4 group-hover:underline">
          {list.name}
        </Heading>
        <span className="line-clamp-2 text-sm text-muted-foreground">
          {list.channels.map((c) => c.name).join(", ")}
        </span>
        {list.game && <FaceStack channels={list.channels} className="pt-1" />}
        <span className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground" lang="en">
          {list.channels.length} streamers
          {live > 0 && <LiveBadge>{live} live</LiveBadge>}
        </span>
      </span>
    </Link>
  )
}

/** Landscape key art behind a page header. Decorative: the heading names the game. */
export function ListArtwork({ list }: { list: CuratedList }) {
  if (!list.game) return null
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <img
        src={gameArtUrl(list.game)}
        srcSet={`${gameArtUrl(list.game)} 1280w, ${gameArtUrl(list.game, "1080p")} 1920w`}
        sizes="100vw"
        alt=""
        fetchPriority="high"
        className="size-full object-cover object-[70%_30%] opacity-90"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-background/50" />
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/75 to-background/10 max-md:to-background/60" />
    </div>
  )
}
