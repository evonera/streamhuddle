import { useConvexAuth, useMutation, useQuery } from "convex/react"
import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"

interface ClipQueueWidgetProps {
  creatorId: Id<"creators">
}

function QueueHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground text-xs font-bold tracking-widest uppercase font-mono">
        {title}
      </span>
      <span className="h-px flex-1 bg-border" />
      <span className="bg-primary/15 text-primary text-[10px] font-mono font-bold tracking-widest px-2 py-0.5 rounded">
        {count === undefined ? "…" : `${count} ${count === 1 ? "clip" : "clips"}`}
      </span>
    </div>
  )
}

function QueueThumbnail({ thumbnailUrl }: { thumbnailUrl?: string }) {
  if (thumbnailUrl) {
    return (
      <img
        src={thumbnailUrl}
        alt=""
        className="w-16 h-9 object-cover border border-border shrink-0 rounded-sm bg-muted"
      />
    )
  }
  return (
    <div className="w-16 h-9 bg-muted border border-border shrink-0 flex items-center justify-center rounded-sm">
      <svg className="h-3 w-3 text-muted-foreground" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 5v14l11-7z" />
      </svg>
    </div>
  )
}

/**
 * Real-time clip queue widget for streamer pages.
 * Shows viewer-submitted clips sorted by upvotes with live animation.
 * Powered by Convex's reactive queries — updates instantly when data changes.
 */
export function ClipQueueWidget({ creatorId }: ClipQueueWidgetProps) {
  const { isAuthenticated } = useConvexAuth()
  const queue = useQuery(api.clipQueue.getLiveQueue, { creatorId })
  const upvote = useMutation(api.clipQueue.upvoteClip)

  if (queue === undefined) {
    return (
      <div>
        <div className="mb-6">
          <QueueHeader title="Clip Queue" />
        </div>
        <div className="border border-border bg-card rounded-lg px-4 py-8 text-center text-xs text-muted-foreground font-mono">
          Loading clip queue…
        </div>
      </div>
    )
  }

  if (queue.length === 0) {
    return (
      <div>
        <div className="mb-6">
          <QueueHeader title="Clip Queue" count={0} />
        </div>
        <div className="border border-border bg-card rounded-lg px-4 py-8 text-center text-xs text-muted-foreground font-mono">
          No clips in the queue yet. Type <span className="text-foreground">!queue &lt;clip-url&gt;</span> in chat to submit one.
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <QueueHeader title="Clip Queue" count={queue.length} />
      </div>

      {/* Queue Items */}
      <div className="border border-border bg-card rounded-lg overflow-hidden">
        <AnimatePresence mode="popLayout">
          {queue.map((item, i) => (
            <motion.div
              key={item._id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ delay: i * 0.03 }}
              className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-accent/50 transition-colors"
            >
              {/* Rank */}
              <span className="text-muted-foreground font-mono text-xs w-5 text-right shrink-0">
                {i + 1}
              </span>

              {/* Thumbnail */}
              <QueueThumbnail thumbnailUrl={item.thumbnailUrl} />

              {/* Info */}
              <div className="flex-1 min-w-0">
                <a
                  href={item.clipUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground text-xs font-medium truncate block hover:text-primary transition-colors"
                >
                  {item.title}
                </a>
                <span className="text-muted-foreground text-[10px] font-mono">
                  by {item.submitterName}
                </span>
              </div>

              {/* Upvote Button */}
              <button
                type="button"
                aria-label={`${item.hasVoted ? "Remove upvote for" : "Upvote"} ${item.title}`}
                aria-pressed={item.hasVoted}
                onClick={() => {
                  upvote({ queueItemId: item._id }).catch((err) => {
                    console.error("Failed to upvote clip", err)
                    toast.error(isAuthenticated ? "Unable to update vote. Please try again." : "Sign in to upvote clips.")
                  })
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-10 min-h-10 px-2.5 py-1.5 border rounded transition-all group shrink-0 ${
                  item.hasVoted
                    ? "border-primary/40 bg-primary/10"
                    : "border-border hover:bg-primary/5 hover:border-primary/40"
                }`}
              >
                <svg
                  aria-hidden="true"
                  className={`h-3 w-3 transition-colors ${
                    item.hasVoted
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-primary"
                  }`}
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 4l-8 8h5v8h6v-8h5z" />
                </svg>
                <span className={`font-mono text-[11px] font-bold transition-colors ${
                  item.hasVoted
                    ? "text-primary"
                    : "text-foreground group-hover:text-primary"
                }`}>
                  {item.upvotes}
                </span>
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

interface MultiClipQueueWidgetProps {
  creatorIds: Array<Id<"creators">>
}

/**
 * Real-time clip queue widget for StreamList / Roster layout pages.
 * Shows viewer-submitted clips aggregated across multiple streamers,
 * deduplicated by URL, and sorted by a combined upvote total.
 */
export function MultiClipQueueWidget({ creatorIds }: MultiClipQueueWidgetProps) {
  const { isAuthenticated } = useConvexAuth()
  const queue = useQuery(
    api.clipQueue.getLiveQueueMulti,
    creatorIds.length > 0 ? { creatorIds } : "skip",
  )
  const upvote = useMutation(api.clipQueue.upvoteClip)

  return (
    <div className="flex flex-col h-full bg-card text-card-foreground">
      {/* Header */}
      <div className="p-3 border-b border-border shrink-0">
        <QueueHeader title="Global Leaderboard" count={creatorIds.length === 0 ? 0 : queue?.length} />
      </div>

      {/* Queue Items / States */}
      {creatorIds.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-muted-foreground font-mono">
          Add roster streams to see their clip queue.
        </div>
      ) : queue === undefined ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-muted-foreground font-mono">
          Loading clips…
        </div>
      ) : queue.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-muted-foreground font-mono">
          No clips in the queue yet.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto no-scrollbar">
          <AnimatePresence mode="popLayout">
            {queue.map((item, i) => (
              <motion.div
                key={item._id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: i * 0.03 }}
                className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-accent/50 transition-colors"
              >
                {/* Rank */}
                <span className="text-muted-foreground font-mono text-xs w-5 text-right shrink-0">
                  {i + 1}
                </span>

                {/* Thumbnail */}
                <QueueThumbnail thumbnailUrl={item.thumbnailUrl} />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <a
                    href={item.clipUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-foreground text-xs font-medium truncate block hover:text-primary transition-colors"
                  >
                    {item.title}
                  </a>
                  <span className="text-muted-foreground text-[10px] font-mono truncate block">
                    by {item.submitterName}
                  </span>
                </div>

                {/* Upvote Button */}
                <button
                  type="button"
                  aria-label={`${item.hasVoted ? "Remove upvote for" : "Upvote"} ${item.title}`}
                  aria-pressed={item.hasVoted}
                  onClick={() => {
                    upvote({ queueItemId: item.votedItemId || item._id }).catch((err) => {
                      console.error("Failed to upvote clip", err)
                      toast.error(isAuthenticated ? "Unable to update vote. Please try again." : "Sign in to upvote clips.")
                    })
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 w-10 h-10 border rounded transition-all group shrink-0 ${
                    item.hasVoted
                      ? "border-primary/40 bg-primary/10"
                      : "border-border hover:bg-primary/5 hover:border-primary/40"
                  }`}
                >
                  <svg
                    aria-hidden="true"
                    className={`h-3 w-3 transition-colors ${
                      item.hasVoted
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-primary"
                    }`}
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 4l-8 8h5v8h6v-8h5z" />
                  </svg>
                  <span className={`font-mono text-[10px] font-bold transition-colors ${
                    item.hasVoted
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-primary"
                  }`}>
                    {item.upvotes}
                  </span>
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
