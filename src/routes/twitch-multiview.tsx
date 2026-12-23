import { createFileRoute } from "@tanstack/react-router"

import { toolHead, ViewerToolPage } from "@/components/tool-page"
import { viewerTools } from "@/lib/tool-pages"

const tool = viewerTools.find((t) => t.path === "/twitch-multiview")!

export const Route = createFileRoute("/twitch-multiview")({
  head: () => toolHead(tool),
  component: () => <ViewerToolPage tool={tool} />,
})
