import { streamersOfTheYear } from "@convex/curatedLists"
import type { CuratedList } from "@convex/curatedLists"
import { Link } from "@tanstack/react-router"
import { Fragment } from "react"

import { FaceStack } from "@/components/streamer-faces"

/** Every category and winner for one award year, plus the top award across years. */
export function AwardWinners({ list }: { list: CuratedList }) {
  if (!list.awards) return null
  const { year, held, winners } = list.awards
  const names = new Map(list.channels.map((c) => [c.channel, c.name]))
  const heldOn = new Date(held).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })

  return (
    <>
      <section aria-labelledby="winners" className="mb-14">
        <h2 id="winners" className="text-2xl font-semibold tracking-tight">All {year} winners</h2>
        <p className="mt-1 text-muted-foreground">
          Announced on <time dateTime={held}>{heldOn}</time>.
        </p>
        <dl className="mt-6 grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {winners.map((w) => (
            <div key={w.category} className="flex items-baseline justify-between gap-4 border-b border-border py-3">
              <dt className="text-sm text-muted-foreground">{w.category}</dt>
              <dd className="text-right font-medium">
                <FaceStack
                  channels={w.logins.map((login) => ({ platform: "twitch", channel: login, name: names.get(login) ?? login }))}
                  className="mr-2 inline-flex align-middle"
                />
                {w.winner}
                {w.logins.length > 0 && (
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {w.logins.map((login, i) => (
                      <Fragment key={login}>
                        {i > 0 && ", "}
                        <a
                          href={`https://www.twitch.tv/${login}`}
                          target="_blank"
                          rel="noopener"
                          aria-label={`${names.get(login) ?? login} on Twitch`}
                          className="underline underline-offset-4 hover:text-foreground"
                        >
                          {w.logins.length > 1 ? (names.get(login) ?? login) : "Twitch"}
                        </a>
                      </Fragment>
                    ))}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="streamer-of-the-year" className="mb-14 max-w-md">
        <h2 id="streamer-of-the-year" className="text-2xl font-semibold tracking-tight">Streamer of the Year, every year</h2>
        <ul className="mt-4">
          {streamersOfTheYear.map((entry) => (
            <li key={entry.year} className="flex justify-between gap-4 border-b border-border py-2">
              <Link
                to="/lists/$slug"
                params={{ slug: entry.slug }}
                aria-current={entry.year === year ? "page" : undefined}
                className="underline-offset-4 hover:underline aria-[current=page]:font-semibold"
              >
                {entry.year}
              </Link>
              <span>{entry.winner}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
