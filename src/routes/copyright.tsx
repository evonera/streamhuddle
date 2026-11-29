import { createFileRoute } from "@tanstack/react-router"
import Container from "@/components/home/container"
import Navbar from "@/components/home/navbar"
import Footer from "@/components/home/footer"
import { seo } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"

export const Route = createFileRoute("/copyright")({
  head: () => ({
    meta: seo({
      title: "Copyright & third-party content — StreamHuddle",
      description: "Learn how StreamHuddle handles embedded streams and third-party content.",
      url: `${SITE_URL}/copyright`,
    }),
    links: [{ rel: "canonical", href: `${SITE_URL}/copyright` }],
  }),
  component: CopyrightPage,
})

function CopyrightPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <Container className="py-24">
        <article className="prose prose-invert max-w-3xl">
          <h1>Copyright &amp; third-party content</h1>
          <p>
            StreamHuddle embeds players from Twitch, Kick, and YouTube. Stream
            titles, thumbnails, chats, and clips belong to their respective
            streamers and platforms. StreamHuddle does not host, restream, or
            copy stream content.
          </p>
          <p>
            For a concern about a stream or clip, use the reporting tools on the
            platform that serves it. For questions about StreamHuddle, contact
            us through the{" "}
            <a href="https://github.com/evonera/streamhuddle/issues">
              project issue tracker
            </a>.
          </p>
        </article>
      </Container>
      <Footer />
    </div>
  )
}
