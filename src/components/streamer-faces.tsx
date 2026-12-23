import { channelKey } from "@convex/curatedLists"
import type { CuratedChannel } from "@convex/curatedLists"
import { staticAvatars } from "@convex/staticAvatars"

import { cn } from "@/lib/utils"

/**
 * One streamer's picture. A plain <img> rather than <Avatar>, which only adds
 * the image after it loads in the browser and so leaves it out of server HTML.
 */
export function Face({ channel, src, alt = "", className }: { channel: CuratedChannel; src?: string; alt?: string; className?: string }) {
  const url = src ?? staticAvatars[channelKey(channel)]
  const box = cn("size-12 shrink-0 rounded-full bg-muted object-cover", className)
  if (!url) {
    return (
      <span aria-hidden="true" className={cn(box, "flex items-center justify-center font-semibold text-muted-foreground")}>
        {channel.name.charAt(0).toUpperCase()}
      </span>
    )
  }
  return <img src={url} alt={alt} width={150} height={150} loading="lazy" decoding="async" className={box} />
}

/** Overlapping row of the first few streamers in a list. Decorative: names are written nearby. */
export function FaceStack({ channels, limit = 5, className, faceClassName }: { channels: Array<CuratedChannel>; limit?: number; className?: string; faceClassName?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex items-center -space-x-2", className)}>
      {channels.slice(0, limit).map((c) => (
        <Face key={channelKey(c)} channel={c} className={cn("size-7 text-xs ring-2 ring-card", faceClassName)} />
      ))}
      {channels.length > limit && <span className="pl-4 text-xs text-muted-foreground">+{channels.length - limit}</span>}
    </span>
  )
}
