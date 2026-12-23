import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { useState } from "react"
import { z } from "zod"

import { toolHead, ToolLayout } from "@/components/tool-page"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { requestStreamerProfile } from "@/lib/streamer-profile.server"
import { usernameCheckerTool as tool } from "@/lib/tool-pages"
import { vodclipUrl } from "@/lib/vodclip"

const USERNAME = /^[A-Za-z0-9_]{1,25}$/

// Reuses the streamer-profile relay, so lookups share its cache and rate limits.
const lookUp = createServerFn({ method: "GET" })
  .validator(z.object({ name: z.string().regex(USERNAME) }))
  .handler(async ({ data }) => {
    const { status, user } = await requestStreamerProfile(getRequest(), data.name)
    return { status, user }
  })

export const Route = createFileRoute("/tools/twitch-username-checker")({
  validateSearch: z.object({ name: z.string().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ name: search.name }),
  loader: async ({ deps }) => {
    if (!deps.name) return null
    if (!USERNAME.test(deps.name)) return { name: deps.name, status: "invalid" as const, user: null }
    return { name: deps.name, ...(await lookUp({ data: { name: deps.name } })) }
  },
  head: ({ loaderData }) => {
    const head = toolHead(tool)
    // Results for one name are thin, so only the empty tool is indexed.
    return loaderData ? { ...head, meta: [...head.meta, { name: "robots", content: "noindex,follow" }] } : head
  },
  component: UsernameCheckerPage,
})

function Result({ result }: { result: NonNullable<ReturnType<typeof Route.useLoaderData>> }) {
  const { name, status, user } = result
  if (status === "ok" && user) {
    return (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar className="size-14">
          <AvatarImage src={user.profileImageUrl} alt="" />
          <AvatarFallback>{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{user.displayName} is taken</p>
          {user.createdAt && (
            <p className="text-sm text-muted-foreground">
              Account created{" "}
              <time dateTime={user.createdAt}>
                {new Date(user.createdAt).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
              </time>
            </p>
          )}
        </div>
        <Link to="/streamer/$username" params={{ username: user.login }} className={buttonVariants({ variant: "secondary" })}>
          View profile
        </Link>
      </div>
    )
  }
  if (status === "not-found") {
    return (
      <>
        <p className="font-semibold">No Twitch account shows for “{name}”</p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may be free, but Twitch also hides suspended, closed and reserved names, and new names need at least 4
          characters. Only Twitch&apos;s sign-up or rename screen can confirm it.
        </p>
      </>
    )
  }
  return (
    <p>
      {status === "invalid"
        ? "Twitch names use only letters, numbers and underscores, up to 25 characters."
        : status === "rate-limited"
          ? "Too many lookups just now. Try again in a minute."
          : "Twitch didn't answer. Try again in a moment."}
    </p>
  )
}

function UsernameCheckerPage() {
  const result = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [name, setName] = useState(search.name ?? "")
  const pending = Route.useMatch({ select: (match) => Boolean(match.isFetching) })

  return (
    <ToolLayout path={tool.path} heading={tool.heading} description={tool.description}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const next = name.trim().replace(/^@/, "")
          if (next) void navigate({ search: { name: next } })
        }}
        className="mt-8"
      >
        <label htmlFor="name" className="text-sm font-medium">Twitch username</label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" spellCheck={false} maxLength={26} className="flex-1" />
          <Button type="submit" disabled={pending}>{pending ? "Checking…" : "Check name"}</Button>
        </div>
      </form>

      <output aria-live="polite" className="mt-6 block">
        {result && (
          <div className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5 dark:ring-foreground/10">
            <Result result={result} />
          </div>
        )}
      </output>

      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight">What are Twitch&apos;s username rules?</h2>
        <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">
          A new Twitch username is 4 to 25 characters long and uses only letters, numbers and underscores. Names are not
          case sensitive, so changing capital letters doesn&apos;t make a new name.
        </p>
      </section>
      <section className="mt-12">
        <h2 className="text-2xl font-semibold tracking-tight">How do I find a Twitch account&apos;s age?</h2>
        <p className="mt-3 leading-relaxed text-pretty text-muted-foreground">
          Type the name above. If the account exists, the date it was created is shown with the result, taken from
          Twitch&apos;s public data.
        </p>
      </section>
      <p className="mt-10 text-muted-foreground">
        Starting a channel?{" "}
        <a href={vodclipUrl("/twitch-clipper", "tool")} target="_blank" rel="noopener" className="text-foreground underline underline-offset-4">
          Turn your streams into short clips with VodClip
        </a>
        , made by the team behind StreamHuddle.
      </p>
      <p className="mt-6 text-xs text-muted-foreground">StreamHuddle isn&apos;t affiliated with Twitch.</p>
    </ToolLayout>
  )
}
