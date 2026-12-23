const VODCLIP_URL = "https://www.vodclip.com"

type VodClipPath = "/" | "/extension" | "/twitch-clipper" | "/kick-clipper" | "/tools/twitch-clip-search"

/** Link to VodClip, tagged with the StreamHuddle placement it was clicked from. */
export function vodclipUrl(path: VodClipPath, placement: "viewer" | "streamer" | "list" | "footer" | "tool", channel?: string): string {
  const url = new URL(path, VODCLIP_URL)
  if (channel) url.searchParams.set("channel", channel)
  url.searchParams.set("utm_source", "streamhuddle")
  url.searchParams.set("utm_medium", "referral")
  url.searchParams.set("utm_campaign", placement)
  return url.toString()
}
