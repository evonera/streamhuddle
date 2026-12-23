import { describe, expect, test } from "vitest"

import { channelKey, curatedLists, listTitle, listsWithTwitchChannel, relatedLists } from "../../../convex/curatedLists"
import { staticAvatars } from "../../../convex/staticAvatars"
import { MAX_GRID_STREAMS } from "../../../src/lib/streams-param"

describe("curated lists", () => {
  test("slugs are unique, permanent-looking and free of years", () => {
    const slugs = curatedLists.map((l) => l.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    // Only an award year is a permanent part of a page's identity.
    const dated = curatedLists.filter((l) => !l.awards && /20\d\d/.test(l.slug))
    expect(dated.map((l) => l.slug)).toEqual([])
  })

  test("titles and descriptions are unique and fit a search result", () => {
    expect(new Set(curatedLists.map((l) => l.heading)).size).toBe(curatedLists.length)
    expect(new Set(curatedLists.map((l) => l.description)).size).toBe(curatedLists.length)
    const words = (l: (typeof curatedLists)[number]) => l.about.join(" ").split(/\s+/).length
    // Japanese is written without spaces, and a search result fits about half
    // as many of its full-width characters.
    const limits = (l: (typeof curatedLists)[number]) =>
      l.language === "ja"
        ? { min: 40, max: 80, short: l.about.join("").length < 100 }
        : { min: 80, max: 160, short: words(l) < 50 }
    const bad = curatedLists.filter((l) => {
      const { min, max, short } = limits(l)
      return listTitle(l).length > 60 || l.description.length < min || l.description.length > max || short
    })
    expect(bad.map((l) => l.slug)).toEqual([])
  })

  test("every list has at least five distinct, well-formed channels", () => {
    const bad = curatedLists.filter(
      (l) =>
        l.channels.length < 5 ||
        new Set(l.channels.map(channelKey)).size !== l.channels.length ||
        l.channels.some((c) => !/^[a-z0-9_]{2,25}$/.test(c.channel)),
    )
    expect(bad.map((l) => l.slug)).toEqual([])
  })

  test("award grids fit the viewer and only hold channels their winners own", () => {
    const awards = curatedLists.filter((l) => l.awards)
    expect(awards).toHaveLength(6)
    for (const list of awards) {
      expect(list.channels.length).toBeLessThanOrEqual(MAX_GRID_STREAMS)
      const winners = new Set(list.awards!.winners.flatMap((w) => w.logins))
      expect(list.channels.filter((c) => !winners.has(c.channel))).toEqual([])
      expect(list.awards!.winners.some((w) => w.category === "Streamer of the Year")).toBe(true)
    }
    expect(relatedLists(awards[0]).filter((l) => l.awards)).toHaveLength(5)
  })

  test("every streamer has a saved picture for the server-rendered page", () => {
    const missing = curatedLists.flatMap((l) => l.channels).map(channelKey).filter((key) => !staticAvatars[key])
    expect([...new Set(missing)]).toEqual([])
  })

  test("related lists exclude the list itself and favour shared streamers", () => {
    const core = curatedLists.find((l) => l.slug === "hermitcraft-streamers")!
    const related = relatedLists(core)
    expect(related).toHaveLength(6)
    expect(related.map((l) => l.slug)).not.toContain(core.slug)
    expect(related[0].slug).toBe("minecraft-streamers")
  })

  test("finds the lists a streamer is in, ignoring case and Kick namesakes", () => {
    expect(listsWithTwitchChannel("TheBurntPeanut").map((l) => l.slug)).toEqual(["streamer-awards-2025-winners", "gta-6-streamers", "rob-run-streamers"])
    expect(listsWithTwitchChannel("xqc").map((l) => l.slug)).toContain("just-chatting-streamers")
    expect(listsWithTwitchChannel("nobody_here")).toEqual([])
  })
})
