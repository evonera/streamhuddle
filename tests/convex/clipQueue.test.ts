// @vitest-environment edge-runtime
import { describe, expect, test, vi } from "vitest"

import { api, internal } from "../../convex/_generated/api"
import { initConvexTest, seedAuthedUser } from "../../convex/test.helpers"

describe("clip queue leaderboards", () => {
  test("keeps an older high-vote clip in the top 100", async () => {
    const t = initConvexTest()
    const creatorId = await t.run((ctx) =>
      ctx.db.insert("creators", { platform: "twitch", username: "leaderboard-test" }),
    )

    const oldHighVoteId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("clipQueue", {
        creatorId,
        submitterName: "Viewer",
        clipUrl: "https://clips.twitch.tv/old-high-vote",
        title: "Older popular clip",
        status: "approved",
        upvotes: 1000,
        createdAt: 1,
      })
      for (let index = 0; index < 100; index++) {
        await ctx.db.insert("clipQueue", {
          creatorId,
          submitterName: "Viewer",
          clipUrl: `https://clips.twitch.tv/recent-${index}`,
          title: "Recent clip",
          status: "approved",
          upvotes: 0,
          createdAt: index + 2,
        })
      }
      return id
    })

    const queue = await t.query(api.clipQueue.getLiveQueue, { creatorId })
    expect(queue[0]?._id).toBe(oldHighVoteId)
    expect(queue).toHaveLength(100)
  })
})

describe("clip queue submission and multi-creator boundaries", () => {
  test("repeated submissions do not alter votes, including after a real upvote", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const creatorId = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "queue-owner" }))
    const args = { creatorId, clipUrl: "https://clips.twitch.tv/QueueTest", title: "A clip" }
    const itemId = await asUser.mutation(api.clipQueue.submitClip, args)
    expect(await asUser.mutation(api.clipQueue.submitClip, { ...args, submitterTwitchName: "AnotherName" })).toBe(itemId)
    expect(await asUser.mutation(api.clipQueue.submitClip, args)).toBe(itemId)
    let queue = await asUser.query(api.clipQueue.getLiveQueue, { creatorId })
    expect(queue).toHaveLength(1)
    expect(queue[0].upvotes).toBe(0)
    expect(queue[0].hasVoted).toBe(false)

    await asUser.mutation(api.clipQueue.upvoteClip, { queueItemId: itemId })
    await asUser.mutation(api.clipQueue.submitClip, args)
    queue = await asUser.query(api.clipQueue.getLiveQueue, { creatorId })
    expect(queue[0].upvotes).toBe(1)
    expect(queue[0].hasVoted).toBe(true)
    await asUser.mutation(api.clipQueue.upvoteClip, { queueItemId: itemId })
    expect((await asUser.query(api.clipQueue.getLiveQueue, { creatorId }))[0].upvotes).toBe(0)
  })

  test("a played clip can be resubmitted once and active retries reuse the new entry", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const creatorId = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "queue-owner" }))
    const args = { creatorId, clipUrl: "https://twitch.tv/queue-owner/clip/Replayed", title: "Replayed clip" }
    const oldId = await asUser.mutation(api.clipQueue.submitClip, args)
    await t.run(ctx => ctx.db.patch(oldId, { status: "played" }))
    const newId = await asUser.mutation(api.clipQueue.submitClip, args)
    expect(newId).not.toBe(oldId)
    expect(await asUser.mutation(api.clipQueue.submitClip, args)).toBe(newId)
    expect(await asUser.query(api.clipQueue.getLiveQueue, { creatorId })).toHaveLength(1)
  })

  test("a verified submitter cannot rotate chatter names to bypass the account rate limit", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const me = await asUser.query(api.users.getMe, {})
    await t.run(ctx => ctx.db.patch(me!._id, { role: "admin" }))
    const creatorId = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "owner" }))
    const args = { creatorId, clipUrl: "https://clips.twitch.tv/RepeatedChatClip", title: "A clip" }
    for (let index = 0; index < 10; index++) {
      await asUser.mutation(api.clipQueue.submitClip, { ...args, submitterTwitchName: `viewer_${index}` })
    }
    await expect(asUser.mutation(api.clipQueue.submitClip, { ...args, submitterTwitchName: "fresh_viewer" })).rejects.toThrow(/RateLimited/)
    expect((await asUser.query(api.clipQueue.getLiveQueue, { creatorId }))[0].upvotes).toBe(0)
  })

  test("duplicate creator IDs do not multiply scores or voter state, while distinct queues still merge", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const firstCreator = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "first" }))
    const secondCreator = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "second" }))
    const clipUrl = "https://clips.twitch.tv/SharedClip"
    const firstId = await asUser.mutation(api.clipQueue.submitClip, { creatorId: firstCreator, clipUrl, title: "First" })
    await asUser.mutation(api.clipQueue.submitClip, { creatorId: secondCreator, clipUrl, title: "Second" })
    await asUser.mutation(api.clipQueue.upvoteClip, { queueItemId: firstId })
    const single = await asUser.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [firstCreator] })
    const duplicates = await asUser.query(api.clipQueue.getLiveQueueMulti, { creatorIds: Array.from({ length: 30 }, () => firstCreator) })
    expect(duplicates).toEqual(single)
    const merged = await asUser.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [firstCreator, secondCreator] })
    expect(merged).toHaveLength(1)
    expect(merged[0].upvotes).toBe(1)
    expect(merged[0].votedItemId).toBe(firstId)
    const anonymous = await t.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [firstCreator, firstCreator] })
    expect(anonymous[0].upvotes).toBe(1)
    expect(anonymous[0].hasVoted).toBe(false)
    expect(await t.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [] })).toEqual([])
    await expect(t.query(api.clipQueue.getLiveQueueMulti, { creatorIds: Array.from({ length: 31 }, () => firstCreator) })).rejects.toThrow("up to 30")
    await expect(t.mutation(api.clipQueue.submitClip, { creatorId: firstCreator, clipUrl, title: "No auth" })).rejects.toThrow(/AUTH_1001/)
  })

  test("public queue projections omit submitterId and internal fields", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const creatorId = await t.run(ctx => ctx.db.insert("creators", { platform: "twitch", username: "proj-owner" }))
    await asUser.mutation(api.clipQueue.submitClip, {
      creatorId,
      clipUrl: "https://clips.twitch.tv/ProjectedClip",
      title: "Projected clip",
    })

    for (const row of [
      ...(await t.query(api.clipQueue.getLiveQueue, { creatorId })),
      ...(await asUser.query(api.clipQueue.getLiveQueue, { creatorId })),
    ]) {
      expect(row).not.toHaveProperty("submitterId")
      expect(row).not.toHaveProperty("creatorId")
      expect(row).not.toHaveProperty("status")
      expect(row).not.toHaveProperty("_creationTime")
      expect(Object.keys(row).toSorted()).toEqual([
        "_id",
        "clipUrl",
        "createdAt",
        "hasVoted",
        "submitterName",
        "title",
        "upvotes",
      ])
    }

    for (const row of [
      ...(await t.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [creatorId] })),
      ...(await asUser.query(api.clipQueue.getLiveQueueMulti, { creatorIds: [creatorId] })),
    ]) {
      expect(row).not.toHaveProperty("submitterId")
      expect(row).not.toHaveProperty("creatorId")
      expect(row).not.toHaveProperty("status")
      expect(row).not.toHaveProperty("_creationTime")
      expect(row).toHaveProperty("votedItemId")
    }
  })

  test("submitClip rejects a deleted or missing creator", async () => {
    const t = initConvexTest()
    const { asUser } = await seedAuthedUser(t)
    const deletedCreatorId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("creators", { platform: "twitch", username: "gone" })
      await ctx.db.delete(id)
      return id
    })
    await expect(
      asUser.mutation(api.clipQueue.submitClip, {
        creatorId: deletedCreatorId,
        clipUrl: "https://clips.twitch.tv/MissingCreator",
        title: "Orphan clip",
      }),
    ).rejects.toThrow("Creator not found")
  })
})

describe("clip queue vote cleanup", () => {
  test("removing a queue item deletes its votes in bounded batches", async () => {
    vi.useFakeTimers()
    try {
      const t = initConvexTest()
      const { otherItemId, itemId } = await t.run(async (ctx) => {
        const creatorId = await ctx.db.insert("creators", { platform: "twitch", username: "vote-cleanup" })
        const clip = (slug: string) => ({
          creatorId,
          submitterName: "Viewer",
          clipUrl: `https://clips.twitch.tv/${slug}`,
          title: "Clip",
          status: "approved" as const,
          upvotes: 0,
          createdAt: 1,
        })
        const itemId = await ctx.db.insert("clipQueue", clip("doomed"))
        const otherItemId = await ctx.db.insert("clipQueue", clip("kept"))
        // More votes than one batch so the job must reschedule itself.
        for (let index = 0; index < 650; index++) {
          const userId = await ctx.db.insert("users", { authId: `voter-${index}`, updatedAt: 0 })
          await ctx.db.insert("clipQueueVotes", { queueItemId: itemId, userId })
          if (index < 3) await ctx.db.insert("clipQueueVotes", { queueItemId: otherItemId, userId })
        }
        await ctx.db.delete(itemId)
        return { itemId, otherItemId }
      })

      await t.mutation(internal.clipQueue.deleteVotesForItem, { queueItemId: itemId })
      await t.finishAllScheduledFunctions(vi.runAllTimers)

      const remaining = await t.run(async (ctx) => ({
        deleted: await ctx.db
          .query("clipQueueVotes")
          .withIndex("by_item_and_user", (q) => q.eq("queueItemId", itemId))
          .take(1),
        kept: await ctx.db
          .query("clipQueueVotes")
          .withIndex("by_item_and_user", (q) => q.eq("queueItemId", otherItemId))
          .take(10),
      }))
      expect(remaining.deleted).toHaveLength(0)
      expect(remaining.kept).toHaveLength(3)
    } finally {
      vi.useRealTimers()
    }
  })
})
