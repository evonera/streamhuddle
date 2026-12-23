import { v } from "convex/values"
import type { Infer } from "convex/values"

import { internal } from "./_generated/api"
import { internalAction, internalMutation, query } from "./_generated/server"
import { channelKey, curatedLists, curatedLogins, getCuratedList } from "./curatedLists"
import { fetchKickChannel } from "./kick"
import { viewerCountChanged } from "./polling"
import { curatedAvatarEntry, curatedLiveEntry } from "./validators"

// Live status and avatars for the editorial lists in curatedLists.ts. Each is
// one small document keyed by "platform:login" (about 200 channels, bounded by
// that file), so a poll costs one read and at most one write.

type LiveEntry = Infer<typeof curatedLiveEntry>

/** Who is live in one list. */
export const getLive = query({
  args: { slug: v.string() },
  returns: v.array(curatedLiveEntry),
  handler: async (ctx, args) => {
    const list = getCuratedList(args.slug)
    if (!list) return []
    const doc = await ctx.db.query("curatedLive").first()
    const keys = new Set(list.channels.map(channelKey))
    return (doc?.live ?? []).filter((entry) => keys.has(entry.key))
  },
})

/** Profile pictures for one list. */
export const getAvatars = query({
  args: { slug: v.string() },
  returns: v.array(curatedAvatarEntry),
  handler: async (ctx, args) => {
    const list = getCuratedList(args.slug)
    if (!list) return []
    const doc = await ctx.db.query("curatedAvatars").first()
    const keys = new Set(list.channels.map(channelKey))
    return (doc?.avatars ?? []).filter((entry) => keys.has(entry.key))
  },
})

/** Number of live streamers per list, for the index page. Lists with nobody live are omitted. */
export const getLiveCounts = query({
  args: {},
  returns: v.array(v.object({ slug: v.string(), live: v.number() })),
  handler: async (ctx) => {
    const doc = await ctx.db.query("curatedLive").first()
    const live = new Set((doc?.live ?? []).map((entry) => entry.key))
    return curatedLists
      .map((list) => ({ slug: list.slug, live: list.channels.filter((c) => live.has(channelKey(c))).length }))
      .filter((count) => count.live > 0)
  },
})

/** True when the change is worth a write: who is live, what they play, or a real viewer move. */
export function liveChanged(before: Array<LiveEntry>, after: Array<LiveEntry>): boolean {
  if (before.length !== after.length) return true
  const previous = new Map(before.map((entry) => [entry.key, entry]))
  return after.some((entry) => {
    const old = previous.get(entry.key)
    return !old || old.category !== entry.category || viewerCountChanged(old.viewers, entry.viewers)
  })
}

export const commitLive = internalMutation({
  // `unknown` lists channels whose check failed, so they keep their last status.
  args: { live: v.array(curatedLiveEntry), unknown: v.array(v.string()) },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const doc = await ctx.db.query("curatedLive").first()
    const before = doc?.live ?? []
    const unknown = new Set(args.unknown)
    const next = [...args.live, ...before.filter((entry) => unknown.has(entry.key))]
    if (doc && !liveChanged(before, next)) return false
    if (doc) await ctx.db.patch("curatedLive", doc._id, { live: next })
    else await ctx.db.insert("curatedLive", { live: next })
    return true
  },
})

export const commitAvatars = internalMutation({
  args: { avatars: v.array(curatedAvatarEntry) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const doc = await ctx.db.query("curatedAvatars").first()
    // Keep the last known picture for any channel this run couldn't read.
    const wanted = new Set(curatedLists.flatMap((l) => l.channels).map(channelKey))
    const merged = new Map((doc?.avatars ?? []).filter((a) => wanted.has(a.key)).map((a) => [a.key, a.url]))
    for (const avatar of args.avatars) merged.set(avatar.key, avatar.url)
    const avatars = [...merged].map(([key, url]) => ({ key, url }))
    if (doc) await ctx.db.patch("curatedAvatars", doc._id, { avatars })
    else await ctx.db.insert("curatedAvatars", { avatars })
    return null
  },
})

export const pollLive = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (process.env.DISABLE_POLLING === "true") return null
    const live: Array<LiveEntry> = []
    const unknown: Array<string> = []

    const logins = curatedLogins("twitch")
    try {
      const result: { streams: Array<any>; failedLogins: Array<string> } = await ctx.runAction(
        internal.twitch.fetchTwitchStreams,
        { logins },
      )
      for (const stream of result.streams) {
        live.push({
          key: `twitch:${String(stream.user_login).toLowerCase()}`,
          viewers: stream.viewer_count,
          category: stream.game_name || undefined,
        })
      }
      unknown.push(...result.failedLogins.map((login) => `twitch:${login}`))
    } catch (error) {
      console.error("Curated list poll: Twitch failed", error)
      unknown.push(...logins.map((login) => `twitch:${login}`))
    }

    await Promise.all(
      curatedLogins("kick").map(async (login) => {
        try {
          const channel = await fetchKickChannel(login)
          if (channel.isLive) live.push({ key: `kick:${login}`, viewers: channel.viewerCount })
        } catch (error) {
          console.warn(`Curated list poll: Kick failed for ${login}`, error)
          unknown.push(`kick:${login}`)
        }
      }),
    )

    await ctx.runMutation(internal.curated.commitLive, { live, unknown })
    return null
  },
})

export const refreshAvatars = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (process.env.DISABLE_POLLING === "true") return null
    const avatars: Array<{ key: string; url: string }> = []
    try {
      const users: Array<any> = await ctx.runAction(internal.twitch.fetchTwitchUsers, {
        usernames: curatedLogins("twitch"),
      })
      for (const user of users) {
        if (user.profile_image_url) avatars.push({ key: `twitch:${user.login}`, url: user.profile_image_url })
      }
    } catch (error) {
      console.error("Curated list avatars: Twitch failed", error)
    }
    await Promise.all(
      curatedLogins("kick").map(async (login) => {
        try {
          const { avatarUrl } = await fetchKickChannel(login)
          if (avatarUrl) avatars.push({ key: `kick:${login}`, url: avatarUrl })
        } catch (error) {
          console.warn(`Curated list avatars: Kick failed for ${login}`, error)
        }
      }),
    )
    if (avatars.length > 0) await ctx.runMutation(internal.curated.commitAvatars, { avatars })
    return null
  },
})
