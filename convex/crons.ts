import { cronJobs } from "convex/server"
import { v } from "convex/values"

import { components, internal } from "./_generated/api"
import { internalMutation } from "./_generated/server"

const crons = cronJobs()

crons.interval("remove-unclaimed-avatars", { minutes: 20 }, internal.avatars.cleanupOrphans, {})
crons.interval("remove-expired-streamer-profiles", { minutes: 10 }, internal.streamerProfiles.cleanup, {})

// The Resend component retains finalized (delivered, cancelled, bounced)
// emails and it's our job to clear them. Run hourly to keep the emails table
// bounded. See @convex-dev/resend README → "Data retention".
crons.interval(
  "Remove old emails from the resend component",
  { hours: 1 },
  internal.crons.cleanupResend,
)

crons.interval(
  "poll-live-statuses",
  // 5-min cadence keeps LIVE badges/offline placeholders fresh (prod ran at
  // 10 min until Nov 2026) while keeping Convex database I/O low; each poll
  // also costs one batched Helix call and per-channel Kick fetches.
  { minutes: 5 },
  internal.polling.pollAllPlatforms,
)

crons.interval(
  "poll-upcoming-events",
  // Schedules change slowly; hourly keeps the Discover "Upcoming" section
  // fresh without burning Twitch/YouTube quota.
  { hours: 1 },
  internal.upcoming.pollUpcoming,
)

crons.interval(
  "poll-curated-lists",
  // Live badges on /lists pages: a few batched Helix calls and one small doc.
  { minutes: 5 },
  internal.curated.pollLive,
)

crons.interval("refresh-curated-avatars", { hours: 24 }, internal.curated.refreshAvatars)

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000

export const cleanupResend = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    // Delivered/cancelled/bounced: 7 day retention.
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupOldEmails, {
      olderThan: ONE_WEEK_MS,
    })
    // Abandoned emails usually indicate a bug, so keep them around longer
    // (4 weeks) for debugging before purging.
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupAbandonedEmails, {
      olderThan: 4 * ONE_WEEK_MS,
    })
    return null
  },
})

export default crons
