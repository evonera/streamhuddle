import { describe, expect, test } from "vitest"

import { channelInputToStreamsParam } from "../../../src/lib/streams-param"
import { usernameCheckerTool, viewerTools, withDefaultPlatform } from "../../../src/lib/tool-pages"

describe("tool pages", () => {
  test("bare names mean Kick on the Kick page, and links keep their own platform", () => {
    const input = withDefaultPlatform("westcol, @xqc twitch:shroud https://twitch.tv/caedrel", "kick")
    expect(channelInputToStreamsParam(input)).toBe("kick:westcol,kick:xqc,twitch:shroud,twitch:caedrel")
    expect(channelInputToStreamsParam(withDefaultPlatform("shroud", "twitch"))).toBe("twitch:shroud")
  })

  test("titles and descriptions are unique and fit a search result", () => {
    const tools = [usernameCheckerTool, ...viewerTools]
    expect(new Set(tools.map((t) => t.title)).size).toBe(tools.length)
    expect(tools.filter((t) => t.title.length > 60 || t.description.length > 160)).toEqual([])
  })
})
