import { v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation } from "./_generated/server"
import type { MutationCtx } from "./_generated/server"
import type { AuthUser } from "./functions"
import { authMutation, optionalAuthQuery } from "./functions"
import { rateLimitWithThrow } from "./rateLimit"
import { getLinkedTwitchId } from "./twitchAccount"

const publicClipQueueFields = {
  _id: v.id("clipQueue"),
  submitterName: v.string(),
  clipUrl: v.string(),
  thumbnailUrl: v.optional(v.string()),
  title: v.string(),
  upvotes: v.number(),
  createdAt: v.number(),
  hasVoted: v.boolean(),
}

const publicClipQueueItemValidator = v.object(publicClipQueueFields)

const publicMultiClipQueueItemValidator = v.object({
  ...publicClipQueueFields,
  votedItemId: v.union(v.id("clipQueue"), v.null()),
})

function projectPublicClipItem(
  item: Pick<Doc<"clipQueue">, "_id" | "submitterName" | "clipUrl" | "thumbnailUrl" | "title" | "upvotes" | "createdAt">,
  hasVoted: boolean,
) {
  return {
    _id: item._id,
    submitterName: item.submitterName,
    clipUrl: item.clipUrl,
    thumbnailUrl: item.thumbnailUrl,
    title: item.title,
    upvotes: item.upvotes,
    createdAt: item.createdAt,
    hasVoted,
  }
}

async function isVerifiedStreamer(
  ctx: MutationCtx,
  creator: { _id: Id<"creators">; platform: string; platformId?: string },
  user: AuthUser,
) {
  if (user.role === "admin") return true
  if (creator.platform !== "twitch" || !creator.platformId) return false

  // Ownership comes from the Twitch account linked through Better Auth.
  return (await getLinkedTwitchId(ctx, user.authId)) === creator.platformId
}

// ============================================================================
// Public Queries (no auth required — viewers see the queue without logging in)
// ============================================================================

/**
 * Get the live clip queue for a specific creator's streamer page.
 * Returns approved clips sorted by upvotes (most popular first).
 * Used by ClipQueueWidget on /streamer/$username.
 */
export const getLiveQueue = optionalAuthQuery({
  args: { creatorId: v.id("creators") },
  returns: v.array(publicClipQueueItemValidator),
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("clipQueue")
      .withIndex("by_creator_status_upvotes", (q) =>
        q.eq("creatorId", args.creatorId).eq("status", "approved")
      )
      .order("desc")
      .take(100)
    
    const sorted = items.toSorted((a, b) => b.upvotes - a.upvotes)

    if (!ctx.user) {
      return sorted.map(item => projectPublicClipItem(item, false))
    }

    return await Promise.all(
      sorted.map(async (item) => {
        const vote = await ctx.db
          .query("clipQueueVotes")
          .withIndex("by_item_and_user", (q) =>
            q.eq("queueItemId", item._id).eq("userId", ctx.user!._id)
          )
          .first()
        return projectPublicClipItem(item, !!vote)
      })
    )
  },
})

/**
 * Get the live clip queue for a multi-stream layout (squad view).
 * Returns approved clips from multiple creators, deduplicating identical URLs
 * and combining their upvotes.
 */
export const getLiveQueueMulti = optionalAuthQuery({
  args: { creatorIds: v.array(v.id("creators")) },
  returns: v.array(publicMultiClipQueueItemValidator),
  handler: async (ctx, args) => {
    if (args.creatorIds.length > 30) throw new Error("A queue can include up to 30 creators.")
    const creatorIds = [...new Set(args.creatorIds)]
    // 1. Fetch approved clips for all creators concurrently
    const allClipsNested = await Promise.all(
      creatorIds.map(creatorId =>
        ctx.db.query("clipQueue")
          .withIndex("by_creator_status_upvotes", q =>
            q.eq("creatorId", creatorId).eq("status", "approved")
          ).order("desc").take(25)
      )
    )
    
    const allClips = allClipsNested.flat()

    // 2. Cross-Stream Deduplication (Merge by URL)
    type MergedClip = Doc<"clipQueue"> & { _sourceItemIds: Array<Id<"clipQueue">> }
    const mergedClipsMap = new Map<string, MergedClip>()
    
    for (const clip of allClips) {
      const existing = mergedClipsMap.get(clip.clipUrl)
      if (existing) {
        // If it already exists, combine the upvotes
        existing.upvotes += clip.upvotes
        // Combine submitter names if different
        if (!existing.submitterName.includes(clip.submitterName)) {
          existing.submitterName += `, ${clip.submitterName}`
        }
        // Track original item IDs so we can check if the user voted on ANY of them
        existing._sourceItemIds.push(clip._id)
      } else {
        mergedClipsMap.set(clip.clipUrl, { 
          ...clip, 
          _sourceItemIds: [clip._id] 
        })
      }
    }

    // 3. Sort the global leaderboard and take top 50
    const sorted = Array.from(mergedClipsMap.values())
      .toSorted((a, b) => b.upvotes - a.upvotes)
      .slice(0, 50)

    if (!ctx.user) {
      return sorted.map(item => ({
        ...projectPublicClipItem(item, false),
        votedItemId: null,
      }))
    }

    // 4. Resolve `hasVoted` for the authenticated user using a single flat batch
    const allSourceIds = [...new Set<Id<"clipQueue">>(sorted.flatMap(item => item._sourceItemIds))]
    const votes = await Promise.all(
      allSourceIds.map((itemId: Id<"clipQueue">) =>
        ctx.db
          .query("clipQueueVotes")
          .withIndex("by_item_and_user", (q) =>
            q.eq("queueItemId", itemId).eq("userId", ctx.user!._id)
          )
          .first()
      )
    )
    
    // Create a set of all queueItemIds the user has actually voted on
    const votedSourceIds = new Set(
      votes.filter(vote => vote !== null).map(v => v.queueItemId)
    )

    return sorted.map(item => {
      // Identify the exact source clip the user voted on
      const votedItemId = item._sourceItemIds.find((id: Id<"clipQueue">) => votedSourceIds.has(id)) || null
      return { 
        ...projectPublicClipItem(item, !!votedItemId),
        votedItemId // Frontend uses this to toggle the specific vote
      }
    })
  },
})

// ============================================================================
// Authenticated Mutations
// ============================================================================

/**
 * Submit a clip to a streamer's queue.
 * Deduplicates by URL: if the same clip URL already exists and is active,
 * it returns the existing entry without changing votes.
 */
export const submitClip = authMutation({
  args: {
    creatorId: v.id("creators"),
    clipUrl: v.string(),
    title: v.string(),
    thumbnailUrl: v.optional(v.string()),
    submitterTwitchName: v.optional(v.string()),
  },
  returns: v.id("clipQueue"),
  handler: async (ctx, args) => {
    if (args.clipUrl.length > 2048) throw new Error("Clip URL is too long")
    if (args.title.trim().length < 1 || args.title.length > 120) throw new Error("Clip title must be 1–120 characters")
    if (args.submitterTwitchName && !/^[a-zA-Z0-9_]{1,25}$/.test(args.submitterTwitchName)) throw new Error("Invalid submitter name")
    if (args.thumbnailUrl && (args.thumbnailUrl.length > 2048 || !/^https:\/\//i.test(args.thumbnailUrl))) {
      throw new Error("Invalid clip thumbnail URL")
    }
    // Validate clip URL (Prevent stored XSS)
    let clipUrl: URL | null = null
    try { clipUrl = new URL(args.clipUrl) } catch { /* handled below */ }
    const isValidUrl = clipUrl?.protocol === "https:" && (
      (clipUrl.hostname === "clips.twitch.tv" && clipUrl.pathname.length > 1) ||
      (["twitch.tv", "www.twitch.tv"].includes(clipUrl.hostname) && /\/[^/]+\/clip\/[^/]+/.test(clipUrl.pathname))
    )
    if (!isValidUrl) {
      throw new Error("Invalid Twitch clip URL");
    }

    // Determine correct submitter name
    const creator = await ctx.db.get(args.creatorId)
    if (!creator) throw new Error("Creator not found")
    const isStreamer = await isVerifiedStreamer(ctx, creator, ctx.user)
    
    const submitterName = (isStreamer && args.submitterTwitchName) 
      ? args.submitterTwitchName 
      : (ctx.user.name ?? "Anonymous")

    // A client-supplied chatter name is display data, not a trusted identity.
    await rateLimitWithThrow(ctx, "userAction", ctx.user._id.toString())

    // Check active statuses with bounded index reads. An old played entry must
    // not hide a newer active resubmission. Votes change only in upvoteClip.
    const matches = await Promise.all(
      (["approved", "playing", "pending"] as const).map(status => ctx.db
        .query("clipQueue")
        .withIndex("by_creator_url_status", q =>
          q.eq("creatorId", args.creatorId).eq("clipUrl", args.clipUrl).eq("status", status)
        )
        .first()),
    )
    const existing = matches.find(item => item !== null)
    if (existing) return existing._id
    return await ctx.db.insert("clipQueue", {
      creatorId: args.creatorId,
      submitterId: ctx.user._id,
      submitterName,
      clipUrl: args.clipUrl,
      title: args.title.trim(),
      thumbnailUrl: args.thumbnailUrl,
      status: "approved",
      upvotes: 0,
      createdAt: Date.now(),
    })
  },
})

/**
 * Toggle upvote on a queue item. One vote per user.
 * If already voted, removes the vote (toggle behavior).
 */
export const upvoteClip = authMutation({
  args: { queueItemId: v.id("clipQueue") },
  returns: v.object({ voted: v.boolean() }),
  handler: async (ctx, args) => {
    await rateLimitWithThrow(ctx, "userAction", ctx.user._id.toString())

    const item = await ctx.db.get(args.queueItemId)
    if (!item) throw new Error("Queue item not found")

    const existing = await ctx.db
      .query("clipQueueVotes")
      .withIndex("by_item_and_user", (q) =>
        q.eq("queueItemId", args.queueItemId).eq("userId", ctx.user._id)
      )
      .first()

    if (existing) {
      // Remove vote (toggle off)
      await ctx.db.delete(existing._id)
      await ctx.db.patch(args.queueItemId, {
        upvotes: Math.max(0, item.upvotes - 1),
      })
      return { voted: false }
    } else {
      // Add vote
      await ctx.db.insert("clipQueueVotes", {
        queueItemId: args.queueItemId,
        userId: ctx.user._id,
      })
      await ctx.db.patch(args.queueItemId, {
        upvotes: item.upvotes + 1,
      })
      return { voted: true }
    }
  },
})

/**
 * Set the status of a queue item (for streamer moderation controls).
 * Used to mark clips as "playing", "played", or moderate them.
 */
export const setClipStatus = authMutation({
  args: {
    queueItemId: v.id("clipQueue"),
    status: v.union(
      v.literal("playing"),
      v.literal("played"),
      v.literal("approved"),
      v.literal("pending")
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await rateLimitWithThrow(ctx, "userAction", ctx.user._id.toString())
    const item = await ctx.db.get(args.queueItemId)
    if (!item) throw new Error("Queue item not found")

    const creator = await ctx.db.get(item.creatorId)
    if (!creator) throw new Error("Creator not found")

    const isStreamer = await isVerifiedStreamer(ctx, creator, ctx.user)

    if (!isStreamer) {
      throw new Error("Unauthorized: Only the streamer can moderate their queue")
    }

    await ctx.db.patch(args.queueItemId, { status: args.status })
    return null
  },
})

/**
 * Delete a queue item (for streamer moderation controls).
 * Used to permanently remove troll or irrelevant clips from the queue.
 */
export const deleteClip = authMutation({
  args: {
    queueItemId: v.id("clipQueue"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await rateLimitWithThrow(ctx, "userAction", ctx.user._id.toString())
    const item = await ctx.db.get(args.queueItemId)
    if (!item) throw new Error("Queue item not found")

    const creator = await ctx.db.get(item.creatorId)
    if (!creator) throw new Error("Creator not found")

    const isStreamer = await isVerifiedStreamer(ctx, creator, ctx.user)

    if (!isStreamer) {
      throw new Error("Unauthorized: Only the streamer can delete their queue items")
    }

    // Votes on a popular clip are unbounded, so remove them in scheduled batches.
    await ctx.db.delete(args.queueItemId)
    await ctx.scheduler.runAfter(0, internal.clipQueue.deleteVotesForItem, {
      queueItemId: args.queueItemId,
    })
    return null
  },
})

const VOTE_DELETE_BATCH = 500

/** Delete a removed queue item's votes in bounded batches. */
export const deleteVotesForItem = internalMutation({
  args: { queueItemId: v.id("clipQueue") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const votes = await ctx.db
      .query("clipQueueVotes")
      .withIndex("by_item_and_user", (q) => q.eq("queueItemId", args.queueItemId))
      .take(VOTE_DELETE_BATCH)
    await Promise.all(votes.map((vote) => ctx.db.delete(vote._id)))
    if (votes.length === VOTE_DELETE_BATCH) {
      await ctx.scheduler.runAfter(0, internal.clipQueue.deleteVotesForItem, args)
    }
    return null
  },
})
