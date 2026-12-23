export type KickChannel = {
  isLive: boolean
  viewerCount?: number
  streamTitle?: string
  avatarUrl?: string
}

/**
 * Read one Kick channel. Kick blocks some serverless IPs through Cloudflare;
 * set KICK_PROXY_URL (https only) to route through a proxy. Throws on failure,
 * so callers can tell "unknown" from "offline".
 */
export async function fetchKickChannel(username: string): Promise<KickChannel> {
  let proxyBase: URL | undefined
  try {
    if (process.env.KICK_PROXY_URL) proxyBase = new URL(process.env.KICK_PROXY_URL)
    if (proxyBase?.protocol !== "https:") proxyBase = undefined
  } catch {
    proxyBase = undefined
  }
  const path = `/api/v2/channels/${encodeURIComponent(username)}`
  const url = proxyBase
    ? new URL(`${proxyBase.pathname.replace(/\/$/, "")}${path}`, proxyBase.origin).toString()
    : `https://kick.com${path}`

  const res = await fetch(url, { signal: AbortSignal.timeout(5_000) })
  if (!res.ok) throw new Error(`Kick API error for ${username}: ${res.status}`)
  const data = (await res.json()) as {
    livestream?: { viewer_count?: number; session_title?: string } | null
    user?: { profile_pic?: string | null }
  } | null
  const livestream = data?.livestream
  return {
    isLive: !!livestream,
    viewerCount: livestream?.viewer_count,
    streamTitle: livestream?.session_title,
    avatarUrl: data?.user?.profile_pic ?? undefined,
  }
}
