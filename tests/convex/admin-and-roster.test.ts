// @vitest-environment edge-runtime
import { ConvexError } from "convex/values"
import { describe, expect, test, vi } from "vitest"

import { api } from "../../convex/_generated/api"
import { STATS_SAMPLE_CAP } from "../../convex/admin"
import { initConvexTest, seedAuthedUser } from "../../convex/test.helpers"

describe("admin authorization and stats", () => {
  test("rejects unauthenticated and non-admin callers across admin endpoints", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const creatorId = await t.run((ctx) =>
      ctx.db.insert("creators", { platform: "twitch", username: "target-creator" }),
    )

    // Unauthenticated
    const unauthErr = await t.query(api.admin.getStats, {}).catch((e: unknown) => e)
    expect(unauthErr).toBeInstanceOf(ConvexError)
    expect((unauthErr as ConvexError<{ code: string }>).data.code).toBe("AUTH_1001")
    await expect(t.query(api.admin.checkAdmin, {})).rejects.toThrow(/AUTH_1001/)
    await expect(
      t.mutation(api.admin.addCreator, {
        platform: "twitch",
        username: "someone",
        category: "Student",
      }),
    ).rejects.toThrow(/AUTH_1001/)
    await expect(t.mutation(api.admin.removeCreator, { creatorId })).rejects.toThrow(/AUTH_1001/)

    // Authenticated non-admin
    expect(await asUser.query(api.admin.checkAdmin, {})).toBe(false)
    await expect(asUser.query(api.admin.getStats, {})).rejects.toThrow("Unauthorized: Admins only.")
    await expect(
      asUser.mutation(api.admin.addCreator, {
        platform: "twitch",
        username: "someone",
        category: "Student",
      }),
    ).rejects.toThrow("Unauthorized: Admins only.")
    await expect(asUser.mutation(api.admin.removeCreator, { creatorId })).rejects.toThrow(
      "Unauthorized: Admins only.",
    )
  })

  test("admins can view stats, add creators with categories, and remove them", async () => {
    vi.useFakeTimers()
    try {
      const t = initConvexTest()
      const { asUser } = await seedAuthedUser(t)
      const me = await asUser.query(api.users.getMe, {})
      await t.run(async (ctx) => {
        await ctx.db.patch(me!._id, { role: "admin" })
        await ctx.db.insert("events", {
          name: "Active Event",
          slug: "active-event",
          isActive: true,
        })
      })

      expect(await asUser.query(api.admin.checkAdmin, {})).toBe(true)

      const { creatorId } = await asUser.mutation(api.admin.addCreator, {
        platform: "twitch",
        username: "MixedCaseUser",
        category: "Professor",
      })

      const profCreators = await t.query(api.roster.getAllCreators, { category: "Professor" })
      expect(profCreators.map((c) => c._id)).toEqual([creatorId])
      expect(profCreators[0].username).toBe("mixedcaseuser")

      const stats = await asUser.query(api.admin.getStats, {})
      expect(stats).toEqual({
        totalCreators: 1,
        totalCreatorsCapped: false,
        currentlyLive: 0,
        currentlyLiveCapped: false,
        totalLayouts: 0,
        totalLayoutsCapped: false,
        totalUsers: 1,
        totalUsersCapped: false,
      })

      await asUser.mutation(api.admin.removeCreator, { creatorId })
      await t.finishAllScheduledFunctions(vi.runAllTimers)
      expect(await t.query(api.roster.getAllCreators, {})).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })

  test("getStats reports capped flag when rows exceed STATS_SAMPLE_CAP", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const me = await asUser.query(api.users.getMe, {})
    await t.run(async (ctx) => {
      await ctx.db.patch(me!._id, { role: "admin" })
      for (let i = 0; i <= STATS_SAMPLE_CAP; i++) {
        await ctx.db.insert("creators", { platform: "twitch", username: `c${i}` })
      }
    })

    const stats = await asUser.query(api.admin.getStats, {})
    expect(stats.totalCreators).toBe(STATS_SAMPLE_CAP)
    expect(stats.totalCreatorsCapped).toBe(true)
    expect(stats.currentlyLiveCapped).toBe(false)
  })
})

describe("layout authorization and bounded reads", () => {
  test("prevents unauthenticated and cross-user layout deletion", async () => {
    const t = initConvexTest()
    const { asUser: owner } = await seedAuthedUser(t, { name: "Owner" })
    const { asUser: intruder } = await seedAuthedUser(t, { name: "Intruder" })
    const creatorId = await t.run((ctx) =>
      ctx.db.insert("creators", { platform: "twitch", username: "streamer" }),
    )

    const { layoutId } = await owner.mutation(api.roster.saveLayout, {
      name: "Owner Layout",
      creatorIds: [{ id: creatorId, type: "stream" }],
    })

    // Unauthenticated cannot delete
    await expect(t.mutation(api.roster.deleteLayout, { layoutId })).rejects.toThrow("Must be logged in")

    // Another signed-in user cannot delete owner's layout
    await expect(intruder.mutation(api.roster.deleteLayout, { layoutId })).rejects.toThrow(
      "Layout not found or unauthorized",
    )

    // Owner's layout still exists
    expect(await owner.query(api.roster.getUserLayouts, {})).toHaveLength(1)
    expect(await intruder.query(api.roster.getUserLayouts, {})).toEqual([])

    // Owner can delete their own layout
    await owner.mutation(api.roster.deleteLayout, { layoutId })
    expect(await owner.query(api.roster.getUserLayouts, {})).toEqual([])
  })

  test("getUserLayouts respects limit and stays bounded", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const me = await asUser.query(api.users.getMe, {})
    const creatorId = await t.run(async (ctx) => {
      await ctx.db.patch(me!._id, { isPro: true })
      return await ctx.db.insert("creators", { platform: "twitch", username: "pro-streamer" })
    })

    for (let i = 0; i < 5; i++) {
      await asUser.mutation(api.roster.saveLayout, {
        name: `Layout ${i}`,
        creatorIds: [{ id: creatorId, type: "stream" }],
      })
    }

    const limited = await asUser.query(api.roster.getUserLayouts, { limit: 3 })
    expect(limited).toHaveLength(3)
    expect(limited[0].name).toBe("Layout 4")
  })
})
