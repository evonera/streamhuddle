import { createFileRoute } from "@tanstack/react-router"

import { toolHead, ViewerToolPage } from "@/components/tool-page"
import { viewerTools } from "@/lib/tool-pages"

const tool = viewerTools.find((t) => t.path === "/multitwitch")!

export const Route = createFileRoute("/multitwitch")({
  head: () => toolHead(tool),
  component: () => <ViewerToolPage tool={tool} />,
})
