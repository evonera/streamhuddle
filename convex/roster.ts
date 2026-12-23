import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { safeGetAuthenticatedUser } from "./auth";
import { rateLimiter, rateLimitWithThrow } from "./rateLimit";
import {
  buildPreview,
  checkListName,
  checkListStreams,
  checkPublishable,
  listStreamValidator,
  resolvedStreamValidator,
  resolveStreams,
} from "./streamLists";
import { creatorReturnValidator } from "./validators";

export const getAllCreators = query({
  args: {
    country: v.optional(v.string()),
    language: v.optional(v.string()),
    category: v.optional(v.string()),
  },
  returns: v.array(creatorReturnValidator),
  handler: async (ctx, args) => {
    // 1. Fetch creators using denormalized fields
    // We use .take(500) to bound the result instead of .collect()
    let creators = await ctx.db.query("creators")
      .withIndex("by_isLive")
      .order("desc") // Put live first
      .take(500);
    
    if (args.country) {
      creators = creators.filter(c => c.country === args.country);
    }
    if (args.language) {
      creators = creators.filter(c => c.language === args.language);
    }
    if (args.category) {
      creators = creators.filter(c => c.categories?.includes(args.category!));
    }

    return creators;
  }
});

export const getCountriesAndLanguages = query({
  args: {},
  returns: v.object({ countries: v.array(v.string()), languages: v.array(v.string()) }),
  handler: async (ctx) => {
    // We bound this to 1000 to prevent OOM
    const creators = await ctx.db.query("creators").take(1000);
    const countries = new Set<string>();
    const languages = new Set<string>();
    
    creators.forEach(c => {
      if (c.country) countries.add(c.country);
      if (c.language) languages.add(c.language);
    });
    
    return {
      countries: Array.from(countries).toSorted(),
      languages: Array.from(languages).toSorted(),
    };
  }
});

/** Clients show this message as is, so it must read well on its own. */
const FREE_LIMIT_MESSAGE =
  "Free accounts can save 1 StreamList. Edit or delete yours, or upgrade to Pro for unlimited lists."

export const saveLayout = mutation({
  args: {
    name: v.string(),
    streams: v.array(listStreamValidator),
    // Lists are link-only unless their owner chooses to publish them.
    isPublic: v.optional(v.boolean()),
  },
  returns: v.object({ success: v.boolean(), layoutId: v.id("layouts") }),
  handler: async (ctx, args) => {
    const name = checkListName(args.name)
    checkListStreams(args.streams)
    const isPublic = args.isPublic ?? false
    if (isPublic) checkPublishable(args.streams)
    const user = await safeGetAuthenticatedUser(ctx);
    if (!user) throw new ConvexError("Sign in to save a StreamList.");
    
    await rateLimitWithThrow(ctx, "userAction", user.authId);

    if (!user.isPro) {
      const existing = await ctx.db
        .query("layouts")
        .withIndex("by_user", q => q.eq("authId", user.authId))
        .first()
      if (existing) throw new ConvexError(FREE_LIMIT_MESSAGE);
    }
    
    const layoutId = await ctx.db.insert("layouts", {
      authId: user.authId,
      name,
      views: 0,
      isPublic,
      authorName: user.name || "StreamHuddle user",
      previewStreams: await buildPreview(ctx, args.streams),
      streams: args.streams,
    });
    return { success: true, layoutId };
  }
});

/** Rename, publish/unpublish, or replace the streams of a list you own. */
export const updateLayout = mutation({
  args: {
    layoutId: v.id("layouts"),
    name: v.optional(v.string()),
    streams: v.optional(v.array(listStreamValidator)),
    isPublic: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await safeGetAuthenticatedUser(ctx);
    if (!user) throw new ConvexError("Sign in to edit a StreamList.");
    await rateLimitWithThrow(ctx, "userAction", user.authId);

    const layout = await ctx.db.get(args.layoutId);
    if (!layout || layout.authId !== user.authId) throw new ConvexError("StreamList not found.");

    if (args.streams) checkListStreams(args.streams)
    const streams = args.streams ?? layout.streams
    const isPublic = args.isPublic ?? layout.isPublic ?? false
    if (isPublic) checkPublishable(streams)

    await ctx.db.patch(layout._id, {
      name: args.name === undefined ? layout.name : checkListName(args.name),
      isPublic,
      authorName: user.name || "StreamHuddle user",
      ...(args.streams && { streams, previewStreams: await buildPreview(ctx, streams) }),
    });
    return null;
  }
});

const layoutReturnValidator = v.object({
  _id: v.id("layouts"),
  _creationTime: v.number(),
  authId: v.string(),
  name: v.string(),
  views: v.optional(v.number()),
  isPublic: v.optional(v.boolean()),
  authorName: v.optional(v.string()),
  previewStreams: v.optional(v.array(v.object({ username: v.string(), type: v.string() }))),
  streams: v.array(listStreamValidator)
});

export const getUserLayouts = query({
  args: {
    limit: v.optional(v.number()),
  },
  returns: v.array(layoutReturnValidator),
  handler: async (ctx, args) => {
    const user = await safeGetAuthenticatedUser(ctx);
    if (!user) return [];

    const limit = Math.min(Math.max(args.limit ?? 100, 1), 200);
    return await ctx.db
      .query("layouts")
      .withIndex("by_user", q => q.eq("authId", user.authId))
      .order("desc")
      .take(limit);
  }
});

export const deleteLayout = mutation({
  args: { layoutId: v.id("layouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await safeGetAuthenticatedUser(ctx);
    if (!user) throw new Error("Must be logged in");
    await rateLimitWithThrow(ctx, "userAction", user.authId);
    
    const layout = await ctx.db.get(args.layoutId);
    if (!layout || layout.authId !== user.authId) {
      throw new Error("Layout not found or unauthorized");
    }
    
    await ctx.db.delete(args.layoutId);
    return null;
  }
});

/** Load a list by link. Unlisted lists work too: having the link is enough. */
export const getStreamListById = query({
  // A plain string, because the id comes from the URL and may be malformed.
  args: { id: v.string() },
  returns: v.union(
    v.object({
      _id: v.id("layouts"),
      _creationTime: v.number(),
      name: v.string(),
      streams: v.array(resolvedStreamValidator),
    }),
    v.null(),
  ),
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("layouts", args.id);
    const layout = id && await ctx.db.get(id);
    if (!layout) return null;
    return {
      _id: layout._id,
      _creationTime: layout._creationTime,
      name: layout.name,
      streams: await resolveStreams(ctx, layout.streams),
    };
  }
});

export const incrementStreamListViews = mutation({
  args: { id: v.id("layouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Per-layout fixed-window cap so refresh/view spam can't inflate counts.
    // Over-limit calls are dropped silently (views are best-effort).
    const res = await rateLimiter.limit(ctx, "viewIncrement", { key: args.id });
    if (!res.ok) return null;

    const layout = await ctx.db.get(args.id);
    if (!layout) return null;
    await ctx.db.patch(args.id, { views: (layout.views || 0) + 1 });
    return null;
  }
});

export const getDiscoverStreamLists = query({
  args: {},
  returns: v.array(v.object({
    _id: v.id("layouts"),
    name: v.string(),
    views: v.number(),
    authorName: v.string(),
    streamCount: v.number(),
    previewStreams: v.array(v.object({ username: v.string(), type: v.string() }))
  })),
  handler: async (ctx) => {
    // Top 20 published lists by views. Lists without `isPublic` stay hidden.
    const topLayouts = await ctx.db
      .query("layouts")
      .withIndex("by_isPublic_and_views", q => q.eq("isPublic", true))
      .order("desc")
      .take(20);
    
    // Now just map the denormalized data instead of doing 100+ DB reads!
    const result = topLayouts.map((layout) => {
      return {
        _id: layout._id,
        name: layout.name,
        views: layout.views || 0,
        authorName: layout.authorName || "StreamHuddle user",
        streamCount: layout.streams.length,
        previewStreams: layout.previewStreams || []
      };
    });
    
    return result;
  }
});
