import { api } from "@convex/_generated/api"
import { channelKey, gameArtUrl, getCuratedList, listTitle, relatedLists } from "@convex/curatedLists"
import type { CuratedChannel, CuratedLanguage } from "@convex/curatedLists"
import { createFileRoute, Link, notFound } from "@tanstack/react-router"

import { AwardWinners } from "@/components/award-winners"
import { CuratedListCard, ListArtwork, LiveBadge } from "@/components/curated-lists"
import Container from "@/components/home/container"
import Footer from "@/components/home/footer"
import Navbar from "@/components/home/navbar"
import { Face, FaceStack } from "@/components/streamer-faces"
import { buttonVariants } from "@/components/ui/button"
import { seo } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"
import { serializeStreamsParam } from "@/lib/streams-param"
import { vodclipUrl } from "@/lib/vodclip"
import { useOptionalQuery } from "@/lib/use-optional-query"

type Labels = {
  openAll: (count: number) => string
  openLive: (count: number) => string
  streamers: string
  about: string
  live: string
  watching: (viewers: string) => string
  profile: string
  updated: string
}

const LABELS: Record<CuratedLanguage, Labels> = {
  en: {
    openAll: (n) => `Watch all ${n} streams`,
    openLive: (n) => (n === 1 ? "Watch who's live now" : `Watch the ${n} live now`),
    streamers: "Streamers in this list",
    about: "About this list",
    live: "Live",
    watching: (v) => `${v} watching`,
    profile: "Profile",
    updated: "Line-up checked",
  },
  es: {
    openAll: (n) => `Ver los ${n} canales`,
    openLive: (n) => (n === 1 ? "Ver el canal en directo" : `Ver los ${n} en directo`),
    streamers: "Streamers de esta lista",
    about: "Sobre esta lista",
    live: "En directo",
    watching: (v) => `${v} espectadores`,
    profile: "Perfil",
    updated: "Lista revisada el",
  },
  de: {
    openAll: (n) => `Alle ${n} Streams ansehen`,
    openLive: (n) => (n === 1 ? "Jetzt live ansehen" : `${n} jetzt live ansehen`),
    streamers: "Streamer in dieser Liste",
    about: "Über diese Liste",
    live: "Live",
    watching: (v) => `${v} Zuschauer`,
    profile: "Profil",
    updated: "Liste geprüft am",
  },
  fr: {
    openAll: (n) => `Regarder les ${n} chaînes`,
    openLive: (n) => (n === 1 ? "Regarder la chaîne en direct" : `Regarder les ${n} en direct`),
    streamers: "Streamers de cette liste",
    about: "À propos de cette liste",
    live: "En direct",
    watching: (v) => `${v} spectateurs`,
    profile: "Profil",
    updated: "Liste vérifiée le",
  },
  "pt-BR": {
    openAll: (n) => `Assistir aos ${n} canais`,
    openLive: (n) => (n === 1 ? "Assistir ao canal ao vivo" : `Assistir aos ${n} ao vivo`),
    streamers: "Streamers desta lista",
    about: "Sobre esta lista",
    live: "Ao vivo",
    watching: (v) => `${v} assistindo`,
    profile: "Perfil",
    updated: "Lista verificada em",
  },
  ja: {
    openAll: (n) => `${n}配信をまとめて見る`,
    openLive: (n) => (n === 1 ? "配信中の1人を見る" : `配信中の${n}人を見る`),
    streamers: "このリストの配信者",
    about: "このリストについて",
    live: "配信中",
    watching: (v) => `${v}人が視聴中`,
    profile: "プロフィール",
    updated: "リスト確認日",
  },
}

const PLATFORM_NAMES = { twitch: "Twitch", kick: "Kick" } as const

function channelUrl(c: CuratedChannel): string {
  return c.platform === "kick" ? `https://kick.com/${c.channel}` : `https://www.twitch.tv/${c.channel}`
}

function gridParam(channels: Array<CuratedChannel>): string {
  return serializeStreamsParam(channels.map((c) => ({ platform: c.platform, username: c.channel })))
}

export const Route = createFileRoute("/lists/$slug")({
  loader: ({ params }) => {
    const list = getCuratedList(params.slug)
    if (!list) throw notFound()
    return list
  },
  head: ({ loaderData: list }) => {
    if (!list) return { meta: [] }
    const url = `${SITE_URL}/lists/${list.slug}`
    const title = listTitle(list)
    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          "@id": url,
          url,
          name: list.heading,
          description: list.description,
          inLanguage: list.language,
          dateModified: list.updated,
          publisher: { "@id": `${SITE_URL}/#organization` },
          ...(list.game ? { about: { "@type": "VideoGame", name: list.game.name, sameAs: list.game.igdbUrl } } : {}),
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: list.channels.length,
            itemListElement: list.channels.map((c, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: c.name,
              url: channelUrl(c),
            })),
          },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Lists", item: `${SITE_URL}/lists` },
            { "@type": "ListItem", position: 3, name: list.name, item: url },
          ],
        },
      ],
    }
    return {
      meta: seo({
        title,
        description: list.description,
        image: list.game ? gameArtUrl(list.game, "1080p") : "/og.png",
        imageAlt: list.game ? `${list.game.name} artwork` : undefined,
        url,
      }),
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: ListPage,
})

function ListPage() {
  const list = Route.useLoaderData()
  const live = useOptionalQuery(api.curated.getLive, { slug: list.slug })
  const avatars = useOptionalQuery(api.curated.getAvatars, { slug: list.slug })
  const counts = useOptionalQuery(api.curated.getLiveCounts, {})

  const t = LABELS[list.language]
  const liveByKey = new Map(live?.map((entry) => [entry.key, entry]))
  const avatarByKey = new Map(avatars?.map((entry) => [entry.key, entry.url]))
  const liveCounts = new Map(counts?.map((c) => [c.slug, c.live]))
  // Live channels first, busiest on top; everyone else keeps the editorial order.
  const channels = [...list.channels].sort((a, b) => {
    const [x, y] = [liveByKey.get(channelKey(a)), liveByKey.get(channelKey(b))]
    if (x && y) return (y.viewers ?? 0) - (x.viewers ?? 0)
    return Number(Boolean(y)) - Number(Boolean(x))
  })
  const liveChannels = channels.filter((c) => liveByKey.has(channelKey(c)))
  const mostlyKick = list.channels.every((c) => c.platform === "kick")

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main lang={list.language}>
        <header className="relative isolate overflow-hidden border-b border-border">
          <ListArtwork list={list} />
          <Container className="relative pt-28 pb-12 md:pt-40 md:pb-16">
            <nav aria-label="Breadcrumb" lang="en" className="text-sm text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link to="/" className="underline-offset-4 hover:text-foreground hover:underline">Home</Link></li>
                <li aria-hidden="true">/</li>
                <li><Link to="/lists" className="underline-offset-4 hover:text-foreground hover:underline">Lists</Link></li>
              </ol>
            </nav>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight text-balance md:text-6xl">{list.heading}</h1>
            <p className="mt-4 max-w-2xl text-lg text-pretty text-foreground/80">{list.description}</p>
            <FaceStack channels={list.channels} limit={8} className="mt-6" faceClassName="size-12 ring-background md:size-14" />
            <div className="mt-8 flex flex-wrap gap-3">
              {liveChannels.length > 0 && liveChannels.length < channels.length && (
                <Link to="/roster" search={{ streams: gridParam(liveChannels) }} className={buttonVariants({ size: "lg" })}>
                  {t.openLive(liveChannels.length)}
                </Link>
              )}
              <Link
                to="/roster"
                search={{ streams: gridParam(channels) }}
                className={buttonVariants({
                  size: "lg",
                  variant: liveChannels.length > 0 && liveChannels.length < channels.length ? "secondary" : "default",
                })}
              >
                {t.openAll(channels.length)}
              </Link>
            </div>
          </Container>
        </header>

        <Container className="py-12 md:py-16">
          {list.awards && <AwardWinners list={list} />}

          <section aria-labelledby="streamers">
            <h2 id="streamers" className="text-2xl font-semibold tracking-tight">{t.streamers}</h2>
            <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {channels.map((c) => {
                const key = channelKey(c)
                const status = liveByKey.get(key)
                return (
                  <li key={key} className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/5 dark:ring-foreground/10">
                    <Face channel={c} src={avatarByKey.get(key)} alt={c.name} />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-medium">
                        <a href={channelUrl(c)} target="_blank" rel="noopener" className="underline-offset-4 hover:underline">{c.name}</a>
                      </h3>
                      <p className="truncate text-sm text-muted-foreground">
                        {status
                          ? [status.category, status.viewers !== undefined && t.watching(status.viewers.toLocaleString(list.language))].filter(Boolean).join(" · ")
                          : PLATFORM_NAMES[c.platform]}
                      </p>
                    </div>
                    {status ? (
                      <LiveBadge>{t.live}</LiveBadge>
                    ) : (
                      c.platform === "twitch" && (
                        <Link
                          to="/streamer/$username"
                          params={{ username: c.channel }}
                          aria-label={`${t.profile}: ${c.name}`}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          {t.profile}
                        </Link>
                      )
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          <section aria-labelledby="about" className="mt-14 max-w-2xl">
            <h2 id="about" className="text-2xl font-semibold tracking-tight">{t.about}</h2>
            {list.about.map((paragraph) => (
              <p key={paragraph} className="mt-4 leading-relaxed text-pretty text-muted-foreground">{paragraph}</p>
            ))}
            <p className="mt-4 text-sm text-muted-foreground">
              {t.updated}{" "}
              <time dateTime={list.updated}>
                {new Date(list.updated).toLocaleDateString(list.language, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
              </time>
            </p>
          </section>

          <section lang="en" className="mt-14 flex flex-col items-start justify-between gap-4 rounded-2xl bg-card p-6 ring-1 ring-foreground/5 md:flex-row md:items-center dark:ring-foreground/10">
            <div className="max-w-xl">
              <h2 className="text-lg font-semibold">Saw something worth sharing?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Turn it into a captioned vertical clip with VodClip, made by the team behind StreamHuddle.
              </p>
            </div>
            <a
              href={vodclipUrl(mostlyKick ? "/kick-clipper" : "/twitch-clipper", "list")}
              target="_blank"
              rel="noopener"
              className={buttonVariants({ variant: "secondary" })}
            >
              Clip {mostlyKick ? "Kick" : "Twitch"} streams with VodClip
            </a>
          </section>

          <section lang="en" aria-labelledby="related" className="mt-14">
            <h2 id="related" className="text-2xl font-semibold tracking-tight">More lists</h2>
            <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedLists(list).map((other) => (
                <li key={other.slug}>
                  <CuratedListCard list={other} live={liveCounts.get(other.slug)} />
                </li>
              ))}
            </ul>
            <Link to="/lists" className={buttonVariants({ variant: "secondary", className: "mt-6" })}>See all lists</Link>
          </section>

          <p lang="en" className="mt-10 text-xs text-muted-foreground">
            {list.game && (
              <>
                {list.game.name} artwork from <a className="underline underline-offset-4 hover:text-foreground" href={list.game.igdbUrl} target="_blank" rel="noopener">IGDB</a>.{" "}
              </>
            )}
            StreamHuddle isn&apos;t affiliated with these streamers{list.game ? " or this game" : list.awards ? " or The Streamer Awards" : ""}.
          </p>
        </Container>
      </main>
      <Footer />
    </div>
  )
}
