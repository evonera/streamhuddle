import { Link, useNavigate } from "@tanstack/react-router"
import { useState } from "react"

import Container from "@/components/home/container"
import Footer from "@/components/home/footer"
import Navbar from "@/components/home/navbar"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { seo } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"
import { channelInputToStreamsParam } from "@/lib/streams-param"
import { toolLinks, withDefaultPlatform } from "@/lib/tool-pages"
import type { ViewerTool } from "@/lib/tool-pages"
import { vodclipUrl } from "@/lib/vodclip"

export function toolHead(tool: { path: string; title: string; heading: string; description: string }) {
  const url = `${SITE_URL}${tool.path}`
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.heading,
    description: tool.description,
    url,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": `${SITE_URL}/#organization` },
  }
  return {
    meta: seo({ title: tool.title, description: tool.description, image: "/og.png", url }),
    links: [{ rel: "canonical", href: url }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
  }
}

/** Page chrome shared by every free tool: heading, the tool itself, then the explanation. */
export function ToolLayout({ path, heading, description, children }: { path: string; heading: string; description: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-28 pb-8 md:pt-36">
        <Container className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight text-balance md:text-5xl">{heading}</h1>
          <p className="mt-4 text-lg text-pretty text-muted-foreground">{description}</p>
          {children}
          <nav aria-label="More free tools" className="mt-14">
            <h2 className="text-lg font-semibold">More free tools</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {toolLinks.filter((t) => t.path !== path).map((t) => (
                <li key={t.path}>
                  <Link to={t.path} className={buttonVariants({ variant: "secondary", size: "sm" })}>{t.label}</Link>
                </li>
              ))}
              <li><Link to="/lists" className={buttonVariants({ variant: "secondary", size: "sm" })}>Streamer lists</Link></li>
            </ul>
          </nav>
        </Container>
      </main>
      <Footer />
    </div>
  )
}

export function ViewerToolPage({ tool }: { tool: ViewerTool }) {
  const navigate = useNavigate()
  const [channels, setChannels] = useState("")
  const [error, setError] = useState<string | null>(null)

  const watch = (event: React.FormEvent) => {
    event.preventDefault()
    const streams = channelInputToStreamsParam(withDefaultPlatform(channels, tool.platform))
    if (!streams) return setError("Enter at least one channel name or stream link.")
    void navigate({ to: "/roster", search: { streams } })
  }

  return (
    <ToolLayout path={tool.path} heading={tool.heading} description={tool.description}>
      <form onSubmit={watch} noValidate className="mt-8">
        <label htmlFor="channels" className="text-sm font-medium">Channel names or links</label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Input
            id="channels"
            value={channels}
            onChange={(e) => { setChannels(e.target.value); setError(null) }}
            placeholder={tool.placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "channels-error" : undefined}
            className="flex-1"
          />
          <Button type="submit">Watch</Button>
        </div>
        {error && <p id="channels-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </form>

      {tool.sections.map((section) => (
        <section key={section.heading} className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">{section.heading}</h2>
          <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">{section.text}</p>
        </section>
      ))}

      <p className="mt-10 text-muted-foreground">
        Caught a moment worth keeping?{" "}
        <a href={vodclipUrl(tool.clipper, "tool")} target="_blank" rel="noopener" className="text-foreground underline underline-offset-4">
          Clip it with VodClip
        </a>
        , made by the team behind StreamHuddle.
      </p>
    </ToolLayout>
  )
}
