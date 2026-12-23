import { ConvexError, v } from "convex/values"
import type { Infer } from "convex/values"

import type { QueryCtx } from "./_generated/server"

const platform = v.union(
  v.literal("twitch"),
  v.literal("youtube"),
  v.literal("kick"),
  v.literal("custom"),
)
const cellType = v.union(v.literal("stream"), v.literal("chat"))

/** A saved cell: a roster creator by id, or any other channel by name. */
export const listStreamValidator = v.union(
  v.object({ creatorId: v.id("creators"), type: v.optional(cellType) }),
  v.object({ platform, channel: v.string(), type: v.optional(cellType) }),
)
export type ListStream = Infer<typeof listStreamValidator>

/** A saved cell with everything the viewer needs to mount it. */
export const resolvedStreamValidator = v.object({
  creatorId: v.optional(v.id("creators")),
  platform,
  channel: v.string(),
  displayName: v.string(),
  type: cellType,
})

const MAX_STREAMS = 30
const CHANNEL_NAME = /^[A-Za-z0-9_.-]{1,64}$/

function isValidChannel(stream: { platform: string; channel: string }) {
  if (stream.platform !== "custom") return CHANNEL_NAME.test(stream.channel)
  if (stream.channel.length > 2048) return false
  try {
    return ["https:", "http:"].includes(new URL(stream.channel).protocol)
  } catch {
    return false
  }
}

export function checkListName(input: string): string {
  const name = input.trim()
  if (name.length < 1 || name.length > 30) {
    throw new ConvexError("StreamList names must be 1–30 characters.")
  }
  return name
}

export function checkListStreams(streams: Array<ListStream>) {
  if (streams.length < 1 || streams.length > MAX_STREAMS) {
    throw new ConvexError(`A StreamList must contain between 1 and ${MAX_STREAMS} streams.`)
  }
  for (const stream of streams) {
    if (!("creatorId" in stream) && !isValidChannel(stream)) {
      throw new ConvexError(`"${stream.channel.slice(0, 60)}" isn't a valid ${stream.platform} stream.`)
    }
  }
}

/** Custom pages can be any website, so lists containing one stay link-only. */
export function checkPublishable(streams: Array<ListStream>) {
  if (streams.some((stream) => !("creatorId" in stream) && stream.platform === "custom")) {
    throw new ConvexError("StreamLists with custom web pages can't be published. You can still share the link.")
  }
}

/** Look up the channels behind saved cells. Creators deleted since are skipped. */
export async function resolveStreams(ctx: QueryCtx, streams: Array<ListStream>) {
  const resolved = await Promise.all(
    streams.map(async (stream): Promise<Infer<typeof resolvedStreamValidator> | null> => {
      const type = stream.type ?? "stream"
      if (!("creatorId" in stream)) {
        return { platform: stream.platform, channel: stream.channel, displayName: stream.channel, type }
      }
      const creator = await ctx.db.get(stream.creatorId)
      if (!creator) return null
      return {
        creatorId: creator._id,
        platform: creator.platform,
        channel: creator.platform === "custom" && creator.platformId ? creator.platformId : creator.username,
        displayName: creator.username,
        type,
      }
    }),
  )
  return resolved.filter((stream) => stream !== null)
}

/** Snapshot of the first cells, stored on the list for Discover cards. */
export async function buildPreview(ctx: QueryCtx, streams: Array<ListStream>) {
  const resolved = await resolveStreams(ctx, streams.slice(0, 4))
  return resolved.map(({ displayName, type }) => ({ username: displayName, type }))
}
