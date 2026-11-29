export type ParsedStreamRef = {
  platform: "twitch" | "kick" | "youtube" | "custom"
  channel: string
  displayName: string
}

/** Absolute per-grid cell cap. 30 concurrent embeds is the practical ceiling
 * before RAM/bandwidth collapse; offline roster cells mount no player. */
export const MAX_GRID_STREAMS = 30

/**
 * Parse a `?streams=` instant-watch param: comma-separated entries of the form
 * `platform:value` (e.g. `twitch:xqc`, `kick:adinross`, `youtube:VIDEO_ID`,
 * `custom:https://example.com/embed`) or bare Twitch usernames.
 * Each entry is URI-decoded independently so custom URLs containing commas
 * survive the round-trip (see serializeStreamsParam). Capped at MAX_GRID_STREAMS entries.
 */
export function parseStreamsParam(param: string): Array<ParsedStreamRef> {
  return param
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_GRID_STREAMS)
    .map((rawEntry) => {
      // Decode per-entry (never the whole list): commas inside custom URLs
      // are encoded as %2C by the serializer and only restored here.
      let entry = rawEntry
      try {
        entry = decodeURIComponent(rawEntry)
      } catch {
        // Malformed escape sequences: fall back to the raw entry.
      }
      // Custom URLs contain colons (https://...), so match the prefix first
      // instead of splitting on every colon.
      if (entry.toLowerCase().startsWith("custom:")) {
        const channel = entry.slice("custom:".length).trim()
        if (!channel) return null
        return { platform: "custom" as const, channel, displayName: channel }
      }
      const [maybePlatform, ...rest] = entry.split(":")
      const hasPlatform = rest.length > 0 && ["twitch", "kick", "youtube"].includes(maybePlatform.toLowerCase())
      if (hasPlatform) {
        const platform = maybePlatform.toLowerCase() as "twitch" | "kick" | "youtube"
        const channel = rest.join(":").trim()
        if (!channel) return null
        return { platform, channel, displayName: channel }
      }
      // Bare name = Twitch username
      const channel = entry.replace(/^@/, "")
      if (!channel) return null
      return { platform: "twitch" as const, channel, displayName: channel }
    })
    .filter((x): x is ParsedStreamRef => x !== null)
}

/** Serialize roster/custom picks back into a `?streams=` param (Play Now links).
 * Only the value half is URI-encoded, so `twitch:xqc` stays human-readable
 * while commas (or other reserved characters) inside custom URLs cannot
 * corrupt neighbouring entries. */
export function serializeStreamsParam(
  picks: Array<{ platform: string; username?: string; platformId?: string }>,
): string {
  return picks
    .map((c) => {
      const value = c.platform === "custom" && c.platformId ? c.platformId : (c.username ?? "")
      if (!value) return null
      return `${c.platform}:${encodeURIComponent(value)}`
    })
    .filter((s): s is string => s !== null)
    .join(",")
}

const CHANNEL_NAME = /^[A-Za-z0-9_.-]{1,64}$/

function urlToStreamEntry(raw: string): string | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "")
  const segments = url.pathname.split("/").filter(Boolean)
  if (host === "twitch.tv" && segments[0] && CHANNEL_NAME.test(segments[0])) {
    return `twitch:${segments[0].toLowerCase()}`
  }
  if (host === "kick.com" && segments[0] && CHANNEL_NAME.test(segments[0])) {
    return `kick:${segments[0].toLowerCase()}`
  }
  if (host === "youtu.be" && segments[0]) return `youtube:${encodeURIComponent(segments[0])}`
  if (host === "youtube.com") {
    const id = url.searchParams.get("v") ?? (segments[0] === "live" ? segments[1] : undefined)
    if (id) return `youtube:${encodeURIComponent(id)}`
  }
  return null
}

/**
 * Turn free-form homepage input (channel names, `kick:name` prefixes, or
 * Twitch/Kick/YouTube URLs separated by commas, spaces, or newlines) into a
 * `?streams=` param. Unrecognised entries are dropped; returns "" if none parse.
 */
export function channelInputToStreamsParam(input: string): string {
  const entries = input
    .split(/[\s,]+/)
    .map((token) => token.trim().replace(/^@/, ""))
    .filter(Boolean)
    .map((token) => {
      if (/^(twitch|kick|youtube):/i.test(token)) {
        const [platform, ...rest] = token.split(":")
        const value = rest.join(":")
        return value ? `${platform.toLowerCase()}:${encodeURIComponent(value)}` : null
      }
      if (token.includes(".") || token.includes("/")) return urlToStreamEntry(token)
      return CHANNEL_NAME.test(token) ? `twitch:${token.toLowerCase()}` : null
    })
    .filter((entry): entry is string => entry !== null)
  return [...new Set(entries)].slice(0, MAX_GRID_STREAMS).join(",")
}
