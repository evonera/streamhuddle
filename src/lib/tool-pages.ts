import { MAX_GRID_STREAMS } from "./streams-param"

/** Hand-written copy for the free tool pages. One source for the pages, footer and llms.txt. */
export type ViewerTool = {
  path: "/multikick" | "/twitch-multiview" | "/multitwitch"
  label: string
  title: string
  heading: string
  description: string
  placeholder: string
  /** Platform assumed for a bare channel name. */
  platform: "twitch" | "kick"
  sections: Array<{ heading: string; text: string }>
  clipper: "/kick-clipper" | "/twitch-clipper"
}

export const viewerTools: Array<ViewerTool> = [
  {
    path: "/multikick",
    label: "Multi Kick viewer",
    title: "MultiKick: Watch Multiple Kick Streams | StreamHuddle",
    heading: "Watch multiple Kick streams at once",
    description: "Type Kick channel names and watch them side by side in one tab. Free, no sign-in, and you can add Twitch or YouTube streams too.",
    placeholder: "xqc, westcol, or a kick.com link",
    platform: "kick",
    sections: [
      { heading: "How do I multistream Kick channels as a viewer?", text: `Type the channel names above, separated by spaces or commas, and press Watch. Each channel gets its own player in a grid of up to ${MAX_GRID_STREAMS}. You can change which stream you hear and share the grid as a link.` },
      { heading: "Can I mix Kick with Twitch and YouTube?", text: "Yes. Add twitch: in front of a Twitch name, or paste a Twitch or YouTube link, and it joins the same grid. That helps when a group is split across platforms." },
      { heading: "How many streams can my computer handle?", text: "Every player downloads its own video, so your connection and hardware set the real limit. Start with two to four, and lower the quality inside each player if playback stutters." },
    ],
    clipper: "/kick-clipper",
  },
  {
    path: "/twitch-multiview",
    label: "Twitch multiview",
    title: "Twitch Multiview: Watch Multiple Streams | StreamHuddle",
    heading: "Watch multiple Twitch streams at once",
    description: "A free Twitch multiview in your browser. Enter channel names, watch them in one grid, switch audio and chat, and share the link.",
    placeholder: "xqc, shroud, or a twitch.tv link",
    platform: "twitch",
    sections: [
      { heading: "How do I watch two or more Twitch streams together?", text: "Enter the channel names above and press Watch. The streams open side by side in one tab, with no extension to install and no StreamHuddle account needed." },
      { heading: "Can I switch chat and audio?", text: "Yes. Pick which stream you hear and which chat is open. To type in chat you sign in with Twitch inside the chat panel, the same as on Twitch itself." },
      { heading: "Why are some players small or not starting?", text: "Twitch expects each embedded player to be at least 400 by 300 pixels and may not autoplay smaller ones. On a laptop, four streams usually fit comfortably. Use a bigger screen or fewer streams for more." },
    ],
    clipper: "/twitch-clipper",
  },
  {
    path: "/multitwitch",
    label: "MultiTwitch alternative",
    title: "MultiTwitch Alternative With Kick & YouTube | StreamHuddle",
    heading: "A MultiTwitch alternative that also plays Kick and YouTube",
    description: "Like MultiTwitch, but for Twitch, Kick and YouTube in the same grid, with saved StreamLists and ready-made streamer line-ups.",
    placeholder: "xqc, kick:westcol, or stream links",
    platform: "twitch",
    sections: [
      { heading: "What is different from MultiTwitch?", text: "MultiTwitch is a simple way to put Twitch channels side by side from a web address. StreamHuddle does that too, and also plays Kick and YouTube, lets you save a line-up as a StreamList, and has ready-made lists by game and group." },
      { heading: "Can I still build a grid from the address bar?", text: "Yes. Add ?streams= to the viewer address with names separated by commas, for example /roster?streams=shroud,kick:westcol. A bare name means Twitch." },
      { heading: "Are there ads?", text: "The streams play in the official Twitch, Kick and YouTube players, so those platforms decide which ads you see. StreamHuddle is free to watch." },
    ],
    clipper: "/twitch-clipper",
  },
]

export const usernameCheckerTool = {
  path: "/tools/twitch-username-checker" as const,
  label: "Twitch username checker",
  title: "Twitch Username Checker & Account Age | StreamHuddle",
  heading: "Twitch username checker",
  description: "Check whether a Twitch name is already used, and see when that account was created. Free, with no sign-in.",
}

export const toolLinks = [usernameCheckerTool, ...viewerTools].map(({ path, label }) => ({ path, label }))

/** Bare names on a Kick page mean Kick channels, not Twitch ones. */
export function withDefaultPlatform(input: string, platform: "twitch" | "kick"): string {
  if (platform === "twitch") return input
  return input
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((token) => (/[.:/]/.test(token) ? token : `kick:${token.replace(/^@/, "")}`))
    .join(" ")
}
