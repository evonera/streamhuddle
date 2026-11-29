// SITE_URL falls back to localhost so a forker who skips `VITE_SITE_URL`
// produces obvious-wrong-in-prod SEO meta instead of pointing at someone
// else's deploy. Set `VITE_SITE_URL=https://your-app.example.com` per env.
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? "http://localhost:3000"
export const SITE_NAME = "StreamHuddle"
export const SITE_TITLE = "Multi-Stream Viewer for Twitch, Kick & YouTube | StreamHuddle"
export const SITE_DESCRIPTION =
  "Watch up to 30 Twitch, Kick, and YouTube live streams at once, free and with no sign-in. Build and share StreamLists with StreamHuddle."
export const SITE_LOCALE = "en_US"
export const SITE_OG_IMAGE_ALT = "StreamHuddle Multi-Stream Viewer"

export const AUTHOR_NAME = "StreamHuddle"
export const AUTHOR_URL = "https://github.com/evonera/streamhuddle"
export const AUTHOR_TWITTER = "@streamhuddle"
export const AUTHOR_GITHUB = "https://github.com/evonera/streamhuddle"

export const REPO_URL = "https://github.com/evonera/streamhuddle"
