// @vitest-environment edge-runtime
import { convexTest } from "convex-test"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import { api, internal } from "../../convex/_generated/api"
import schema from "../../convex/schema"

const modules = import.meta.glob("../../convex/**/*.ts")
const setup = () => convexTest(schema, modules as any)

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe("curated list status", () => {
  test("returns only the asked list's live streamers and avatars", async () => {
    const t = setup()
    await t.mutation(internal.curated.commitLive, {
      live: [{ key: "twitch:caedrel", viewers: 15000, category: "League of Legends" }, { key: "twitch:fubgun", viewers: 900 }],
      unknown: [],
    })
    await t.mutation(internal.curated.commitAvatars, { avatars: [{ key: "twitch:caedrel", url: "https://x/c.png" }] })
    expect(await t.query(api.curated.getLive, { slug: "league-of-legends-streamers" })).toEqual([
      { key: "twitch:caedrel", viewers: 15000, category: "League of Legends" },
    ])
    expect(await t.query(api.curated.getAvatars, { slug: "league-of-legends-streamers" })).toHaveLength(1)
    expect(await t.query(api.curated.getAvatars, { slug: "chess-streamers" })).toEqual([])
    expect(await t.query(api.curated.getLive, { slug: "not-a-list" })).toEqual([])
    // Award lists share many of these channels, so only the other lists are pinned.
    const counts = await t.query(api.curated.getLiveCounts, {})
    expect(counts.filter((c) => !c.slug.startsWith("streamer-awards-"))).toEqual([
      { slug: "path-of-exile-2-streamers", live: 1 },
      { slug: "league-of-legends-streamers", live: 1 },
    ])
  })

  test("skips writes for small viewer moves and keeps channels whose check failed", async () => {
    const t = setup()
    const live = [{ key: "twitch:caedrel", viewers: 1000, category: "League of Legends" }]
    expect(await t.mutation(internal.curated.commitLive, { live, unknown: [] })).toBe(true)
    expect(await t.mutation(internal.curated.commitLive, { live: [{ ...live[0], viewers: 1040 }], unknown: [] })).toBe(false)
    // Twitch failed: unknown is not offline.
    expect(await t.mutation(internal.curated.commitLive, { live: [], unknown: ["twitch:caedrel"] })).toBe(false)
    expect(await t.mutation(internal.curated.commitLive, { live: [], unknown: [] })).toBe(true)
    // Award lists share many of these channels, so only the other lists are pinned.
    const counts = await t.query(api.curated.getLiveCounts, {})
    expect(counts.filter((c) => !c.slug.startsWith("streamer-awards-"))).toEqual([])
  })
})

describe("curated list polling", () => {
  beforeEach(() => {
    vi.stubEnv("TWITCH_CLIENT_ID", "id")
    vi.stubEnv("TWITCH_CLIENT_SECRET", "secret")
    vi.stubEnv("DISABLE_POLLING", "")
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  test("records live Twitch and Kick channels, and tolerates a Kick failure", async () => {
    vi.stubGlobal("fetch", async (input: string) => {
      const url = new URL(input)
      if (url.hostname === "id.twitch.tv") return json({ access_token: "t", expires_in: 3600 })
      if (url.pathname === "/helix/streams") {
        const logins = url.searchParams.getAll("user_login")
        return json({ data: logins.includes("caedrel") ? [{ user_login: "caedrel", viewer_count: 9, game_name: "League of Legends" }] : [] })
      }
      if (url.pathname.endsWith("/westcol")) return json({ livestream: { viewer_count: 7 }, user: {} })
      if (url.pathname.endsWith("/absi")) return json({}, 403)
      return json({ livestream: null, user: {} })
    })
    const t = setup()
    await t.action(internal.curated.pollLive, {})
    expect(await t.query(api.curated.getLive, { slug: "kick-streamers" })).toEqual([{ key: "kick:westcol", viewers: 7 }])
    expect(await t.query(api.curated.getLive, { slug: "league-of-legends-streamers" })).toEqual([
      { key: "twitch:caedrel", viewers: 9, category: "League of Legends" },
    ])
  })
})
