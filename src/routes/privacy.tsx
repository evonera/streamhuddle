import { createFileRoute } from "@tanstack/react-router"
import Container from "@/components/home/container"
import Navbar from "@/components/home/navbar"
import Footer from "@/components/home/footer"
import { seo } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: seo({
      title: "Privacy Policy — StreamHuddle",
      description:
        "How StreamHuddle handles your account data, viewing preferences, and analytics. Short version: we collect the minimum needed to run the app.",
      url: `${SITE_URL}/privacy`,
    }),
    links: [{ rel: "canonical", href: `${SITE_URL}/privacy` }],
  }),
  component: PrivacyPage,
})

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <Container className="py-24">
      <article className="prose dark:prose-invert max-w-3xl">
        <h1>Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">Last updated: December 2026</p>

        <h2>1. Data we store</h2>
        <ul>
          <li>
            <strong>Account:</strong> email/username and profile data you provide
            via sign-up or OAuth (Google, Twitch).
          </li>
          <li>
            <strong>App data:</strong> saved StreamList layouts tied to your
            account, plus any submissions and upvotes you made in the clip queue
            before it was retired.
          </li>
          <li>
            <strong>StreamLists you share:</strong> anyone with a list&apos;s link
            can open it. Lists appear on Discover, with your profile name, only
            if you publish them. You can unpublish or delete them on your profile.
          </li>
          <li>
            <strong>Local only:</strong> your current viewing session
            (active streams, layout) is kept in your browser&apos;s
            localStorage and never sent to our servers unless you save it as a layout.
          </li>
        </ul>

        <h2>2. Data we don&apos;t collect</h2>
        <p>
          We do not sell personal data, run third-party ad trackers, or store
          your platform passwords. OAuth tokens are used only to call the
          relevant platform APIs on your behalf.
        </p>

        <h2>3. Third parties</h2>
        <ul>
          <li>Embedded players (Twitch, Kick, YouTube) are subject to those platforms&apos; privacy policies once loaded.</li>
          <li>Payments are processed by Dodo Payments; we never see your card details.</li>
          <li>Transactional email is sent via Resend.</li>
        </ul>

        <h2>4. Your rights</h2>
        <p>
          You can update your profile or delete your account from the
          <a href="/profile" className="underline underline-offset-4"> account settings</a>.
          Account deletion starts removal of your profile and app data. It does
          not refund a Lifetime Pro purchase or remove billing records held by
          Dodo Payments. Deleting the account removes its Pro access.
        </p>
      </article>
      </Container>
      <Footer />
    </div>
  )
}
