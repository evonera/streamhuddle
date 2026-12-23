// @vitest-environment edge-runtime
import { describe, expect, test } from "vitest"

import { api, internal } from "../../convex/_generated/api"
import { initConvexTest, seedAuthedUser } from "../../convex/test.helpers"

const shroud = { platform: "twitch" as const, channel: "shroud", type: "stream" as const }

describe("StreamLists", () => {
  test("saves and loads channels that are not in the roster", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const creatorId = await t.run((ctx) => ctx.db.insert("creators", { platform: "kick", username: "rostered" }))
    const { layoutId } = await asUser.mutation(api.roster.saveLayout, {
      name: "Mixed",
      streams: [{ creatorId, type: "chat" }, shroud, { platform: "youtube", channel: "dQw4w9WgXcQ" }],
    })

    const list = await t.query(api.roster.getStreamListById, { id: layoutId })
    expect(list?.streams).toEqual([
      { creatorId, platform: "kick", channel: "rostered", displayName: "rostered", type: "chat" },
      { platform: "twitch", channel: "shroud", displayName: "shroud", type: "stream" },
      { platform: "youtube", channel: "dQw4w9WgXcQ", displayName: "dQw4w9WgXcQ", type: "stream" },
    ])
  })

  test("lists are link-only until their owner publishes them", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t, { name: "Owner" })
    const { layoutId } = await asUser.mutation(api.roster.saveLayout, { name: "Mine", streams: [shroud] })
    expect(await t.query(api.roster.getDiscoverStreamLists, {})).toEqual([])
    expect(await t.query(api.roster.getStreamListById, { id: layoutId })).not.toBeNull()

    await asUser.mutation(api.roster.updateLayout, { layoutId, isPublic: true })
    expect(await t.query(api.roster.getDiscoverStreamLists, {})).toMatchObject([
      { name: "Mine", authorName: "Owner", streamCount: 1, previewStreams: [{ username: "shroud", type: "stream" }] },
    ])

    await asUser.mutation(api.roster.updateLayout, { layoutId, isPublic: false })
    expect(await t.query(api.roster.getDiscoverStreamLists, {})).toEqual([])
  })

  test("lists saved before publishing existed are hidden from Discover", async () => {
    const t = initConvexTest()
    await t.run((ctx) => ctx.db.insert("layouts", { authId: "someone", name: "Old", views: 5, streams: [] }))
    expect(await t.query(api.roster.getDiscoverStreamLists, {})).toEqual([])
  })

  test("only the owner can edit, and edits keep the free account at one list", async () => {
    const t = initConvexTest()
    const { asUser: owner } = await seedAuthedUser(t)
    const { asUser: intruder } = await seedAuthedUser(t)
    const { layoutId } = await owner.mutation(api.roster.saveLayout, { name: "First", streams: [shroud] })
    await expect(owner.mutation(api.roster.saveLayout, { name: "Second", streams: [shroud] })).rejects.toThrow(
      "Free accounts can save 1 StreamList",
    )
    await expect(t.mutation(api.roster.updateLayout, { layoutId, name: "x" })).rejects.toThrow("Sign in")
    await expect(intruder.mutation(api.roster.updateLayout, { layoutId, name: "x" })).rejects.toThrow("not found")

    await owner.mutation(api.roster.updateLayout, {
      layoutId,
      name: "Renamed",
      streams: [{ platform: "kick", channel: "xqc" }],
    })
    expect(await owner.query(api.roster.getUserLayouts, {})).toMatchObject([
      { name: "Renamed", streams: [{ platform: "kick", channel: "xqc" }], previewStreams: [{ username: "xqc" }] },
    ])

    await owner.mutation(api.roster.deleteLayout, { layoutId })
    await owner.mutation(api.roster.saveLayout, { name: "Second", streams: [shroud] })
  })

  test("rejects bad channels, and custom pages cannot be published", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const custom = { platform: "custom" as const, channel: "https://example.com/live" }
    for (const channel of ["javascript:alert(1)", "not a url"]) {
      await expect(
        asUser.mutation(api.roster.saveLayout, { name: "Bad", streams: [{ platform: "custom", channel }] }),
      ).rejects.toThrow("isn't a valid")
    }
    await expect(
      asUser.mutation(api.roster.saveLayout, { name: "Bad", streams: [{ platform: "twitch", channel: "a/b" }] }),
    ).rejects.toThrow("isn't a valid")
    await expect(
      asUser.mutation(api.roster.saveLayout, { name: "Page", streams: [custom], isPublic: true }),
    ).rejects.toThrow("can't be published")

    const { layoutId } = await asUser.mutation(api.roster.saveLayout, { name: "Page", streams: [custom] })
    await expect(asUser.mutation(api.roster.updateLayout, { layoutId, isPublic: true })).rejects.toThrow(
      "can't be published",
    )
  })

  test("a malformed or deleted list id returns null", async () => {
    const t = initConvexTest()
    expect(await t.query(api.roster.getStreamListById, { id: "not-a-real-id" })).toBeNull()
  })

  test("the starter list repair removes only invented views, once", async () => {
    const t = initConvexTest()
    await t.run(async (ctx) => {
      await ctx.db.insert("layouts", { authId: "system_premade", name: "Just Chatting Legends", views: 312_002, streams: [] })
      await ctx.db.insert("layouts", { authId: "system_premade", name: "The Esports Hub", views: 124_501, streams: [] })
      await ctx.db.insert("layouts", { authId: "someone", name: "Private", views: 9, streams: [] })
    })
    expect(await t.mutation(internal.seed.repairPremadeLists, {})).toEqual({ repaired: 2 })
    expect(await t.mutation(internal.seed.repairPremadeLists, {})).toEqual({ repaired: 0 })
    const lists = await t.query(api.roster.getDiscoverStreamLists, {})
    expect(lists.map((l) => [l.name, l.views])).toEqual([["Just Chatting Legends", 2], ["The Esports Hub", 1]])
  })
})
