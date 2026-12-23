import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import { Link } from "@tanstack/react-router"
import { useMutation, useQuery } from "convex/react"
import { useId, useState } from "react"
import { toast } from "sonner"

import { RosterDialog } from "@/components/roster-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { errorMessage } from "@/lib/convex-error"

type ListRef = { _id: Id<"layouts">; name: string }

/** The signed-in user's saved lists, with rename, publish, and delete. */
export function MyStreamLists() {
  const lists = useQuery(api.roster.getUserLayouts, {})
  const updateLayout = useMutation(api.roster.updateLayout)
  const deleteLayout = useMutation(api.roster.deleteLayout)
  const [renaming, setRenaming] = useState<ListRef | null>(null)
  const [deleting, setDeleting] = useState<ListRef | null>(null)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const id = useId()

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(true)
    try {
      await action()
      toast.success(done)
      setRenaming(null)
      setDeleting(null)
    } catch (error) {
      toast.error(errorMessage(error, failed))
    } finally {
      setBusy(false)
    }
  }

  if (lists === undefined) return <Skeleton className="h-16" />

  return (
    <>
      {lists.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">You haven&apos;t saved a StreamList yet.</p>
          <Link to="/roster" className={buttonVariants({ variant: "outline", size: "sm" })}>Open the viewer</Link>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {lists.map((list) => (
            <li key={list._id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <Link to="/roster" search={{ list: list._id }} className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline">
                  {list.name}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {list.streams.length} {list.streams.length === 1 ? "stream" : "streams"} · {(list.views ?? 0).toLocaleString()} {list.views === 1 ? "view" : "views"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`${id}-${list._id}`} className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
                  On Discover
                  <Switch
                    id={`${id}-${list._id}`}
                    size="sm"
                    aria-label={`Show ${list.name} on Discover`}
                    checked={list.isPublic === true}
                    disabled={busy}
                    onCheckedChange={(isPublic) =>
                      void run(
                        () => updateLayout({ layoutId: list._id, isPublic }),
                        isPublic ? `"${list.name}" is now on Discover.` : `"${list.name}" is now link-only.`,
                        "Couldn't change who can find this StreamList.",
                      )
                    }
                  />
                </label>
                <Button variant="outline" size="sm" aria-label={`Rename ${list.name}`} onClick={() => { setName(list.name); setRenaming(list) }}>Rename</Button>
                <Button variant="destructive" size="sm" aria-label={`Delete ${list.name}`} onClick={() => setDeleting(list)}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <RosterDialog open={renaming !== null} onClose={() => setRenaming(null)} title="Rename StreamList" description="The share link stays the same.">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (!renaming || !name.trim() || busy) return
            void run(() => updateLayout({ layoutId: renaming._id, name }), "StreamList renamed.", "Couldn't rename this StreamList.")
          }}
        >
          <Input aria-label="StreamList name" required maxLength={30} value={name} onChange={(event) => setName(event.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRenaming(null)}>Cancel</Button>
            <Button type="submit" disabled={busy || !name.trim()}>Rename</Button>
          </div>
        </form>
      </RosterDialog>

      <RosterDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete StreamList"
        description={`"${deleting?.name ?? ""}" will be deleted and its share link will stop working. This can't be undone.`}
      >
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => {
              if (deleting) void run(() => deleteLayout({ layoutId: deleting._id }), "StreamList deleted.", "Couldn't delete this StreamList.")
            }}
          >
            Delete
          </Button>
        </div>
      </RosterDialog>
    </>
  )
}
