import { query, mutation, action, internalMutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireAuthenticatedUser } from "./auth";
import { internal, api } from "./_generated/api";
import { invalidatePollTargets } from "./polling";
import { normalizeUsername } from "./constants";

export const STATS_SAMPLE_CAP = 1000;

// ----------------------------------------------------------------------------
// Admin Authorization Helper
// ----------------------------------------------------------------------------
async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const user = await requireAuthenticatedUser(ctx);
  // Ensure the user has the "admin" role (assigned via Better Auth)
  if (user.role !== "admin") {
    throw new ConvexError("Unauthorized: Admins only.");
  }
  return user;
}

// ----------------------------------------------------------------------------
// Admin Queries
// ----------------------------------------------------------------------------

export const getStats = query({
  args: {},
  returns: v.object({
    totalCreators: v.number(),
    totalCreatorsCapped: v.boolean(),
    currentlyLive: v.number(),
    currentlyLiveCapped: v.boolean(),
    totalLayouts: v.number(),
    totalLayoutsCapped: v.boolean(),
    totalUsers: v.number(),
    totalUsersCapped: v.boolean(),
  }),
  handler: async (ctx) => {
    await requireAdmin(ctx);

    // Take STATS_SAMPLE_CAP + 1 so callers can distinguish exact totals from capped samples.
    const takeLimit = STATS_SAMPLE_CAP + 1;
    const creators = await ctx.db.query("creators").take(takeLimit);
    const liveCreators = await ctx.db.query("creators").withIndex("by_isLive", q => q.eq("isLive", true)).take(takeLimit);
    const layouts = await ctx.db.query("layouts").take(takeLimit);
    const users = await ctx.db.query("users").take(takeLimit);

    return {
      totalCreators: Math.min(creators.length, STATS_SAMPLE_CAP),
      totalCreatorsCapped: creators.length > STATS_SAMPLE_CAP,
      currentlyLive: Math.min(liveCreators.length, STATS_SAMPLE_CAP),
      currentlyLiveCapped: liveCreators.length > STATS_SAMPLE_CAP,
      totalLayouts: Math.min(layouts.length, STATS_SAMPLE_CAP),
      totalLayoutsCapped: layouts.length > STATS_SAMPLE_CAP,
      totalUsers: Math.min(users.length, STATS_SAMPLE_CAP),
      totalUsersCapped: users.length > STATS_SAMPLE_CAP,
    };
  }
});

export const checkAdmin = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const user = await requireAuthenticatedUser(ctx);
    return user.role === "admin";
  }
});

// ----------------------------------------------------------------------------
// Admin Mutations / Actions
// ----------------------------------------------------------------------------

export const forceLiveStatusRefresh = action({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    // Actions can't directly check DB auth easily without a query.
    // We run a query to check if the user is an admin.
    const isAdmin = await ctx.runQuery(api.admin.checkAdmin);
    if (!isAdmin) throw new ConvexError("Unauthorized");
    
    await ctx.runAction(internal.polling.pollAllPlatforms);
    return null;
  }
});

export const addCreator = mutation({
  args: {
    platform: v.union(v.literal("twitch"), v.literal("youtube"), v.literal("kick"), v.literal("custom")),
    username: v.string(),
    platformId: v.optional(v.string()),
    category: v.string(),
    country: v.optional(v.string()),
    language: v.optional(v.string()),
  },
  returns: v.object({ success: v.boolean(), creatorId: v.id("creators") }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    // Get active event
    const activeEvent = await ctx.db.query("events").withIndex("by_active", q => q.eq("isActive", true)).first();
    if (!activeEvent) {
      throw new ConvexError("No active event found to assign this creator to.");
    }

    const normalizedUsername = normalizeUsername(args.platform, args.username);

    // Check if creator exists
    const existing = await ctx.db
      .query("creators")
      .withIndex("by_platform_and_username", q => 
        q.eq("platform", args.platform).eq("username", normalizedUsername)
      )
      .first();

    let creatorId = existing?._id;

    if (!creatorId) {
      creatorId = await ctx.db.insert("creators", {
        platform: args.platform,
        username: normalizedUsername,
        platformId: args.platformId,
        country: args.country,
        language: args.language,
        categories: [args.category],
      });
    } else if (existing && !existing.categories?.includes(args.category)) {
      await ctx.db.patch(creatorId, {
        categories: [...(existing.categories ?? []), args.category],
      });
    }

    // Add to roster if not already there
    const existingRoster = await ctx.db
      .query("roster")
      .withIndex("by_creator_and_event", q => q.eq("creatorId", creatorId).eq("eventId", activeEvent._id))
      .first();

    if (!existingRoster) {
      await ctx.db.insert("roster", {
        eventId: activeEvent._id,
        creatorId: creatorId,
        category: args.category,
      });
      await invalidatePollTargets(ctx);
    }

    return { success: true, creatorId };
  }
});

export const removeCreator = mutation({
  args: {
    creatorId: v.id("creators")
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    // Delete from roster (bounded)
    const rosters = await ctx.db
      .query("roster")
      .withIndex("by_creator_and_event", q => q.eq("creatorId", args.creatorId))
      .take(500);
      
    for (const r of rosters) {
      await ctx.db.delete(r._id);
    }
    await invalidatePollTargets(ctx);

    // Delete live status cache (bounded)
    const liveStatuses = await ctx.db
      .query("liveStatusCache")
      .withIndex("by_creator", q => q.eq("creatorId", args.creatorId))
      .take(500);
      
    for (const s of liveStatuses) {
      await ctx.db.delete(s._id);
    }

    if (await ctx.db.get(args.creatorId)) {
      await ctx.db.delete(args.creatorId);
    }

    // Kick off the background batch job to scrub the creator from layouts
    await ctx.scheduler.runAfter(0, internal.admin.scrubCreatorFromLayoutsBatch, {
      creatorId: args.creatorId
    });
    
    return null;
  }
});

export const scrubCreatorFromLayoutsBatch = internalMutation({
  args: {
    creatorId: v.id("creators"),
    cursor: v.optional(v.union(v.string(), v.null()))
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const batchSize = 100;
    const { page, continueCursor, isDone } = await ctx.db
      .query("layouts")
      .paginate({ cursor: args.cursor ?? null, numItems: batchSize });
      
    for (const layout of page) {
      const updatedStreams = layout.streams.filter(s => !("creatorId" in s) || s.creatorId !== args.creatorId);
      if (updatedStreams.length !== layout.streams.length) {
        // If the layout is now empty, delete it. Otherwise, update it.
        if (updatedStreams.length === 0) {
          await ctx.db.delete(layout._id);
        } else {
          await ctx.db.patch(layout._id, { streams: updatedStreams });
        }
      }
    }
    
    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.admin.scrubCreatorFromLayoutsBatch, {
        creatorId: args.creatorId,
        cursor: continueCursor
      });
    } else {
       // Finally delete the creator when all layouts are scrubbed
       const creator = await ctx.db.get(args.creatorId);
       if (creator) {
         await ctx.db.delete(args.creatorId);
       }
    }
    return null;
  }
});
