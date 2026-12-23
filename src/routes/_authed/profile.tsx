import { api } from "@convex/_generated/api"
import type { AuthUser } from "@convex/auth"
import {
  BIO_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MIN_LENGTH,
  isReservedUsername,
  isValidUsernameFormat,
} from "@convex/constants"
import Alert02Icon from "@hugeicons/core-free-icons/Alert02Icon"
import AtIcon from "@hugeicons/core-free-icons/AtIcon"
import Camera01Icon from "@hugeicons/core-free-icons/Camera01Icon"
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon"
import FloppyDiskIcon from "@hugeicons/core-free-icons/FloppyDiskIcon"
import GridIcon from "@hugeicons/core-free-icons/GridIcon"
import Loading03Icon from "@hugeicons/core-free-icons/Loading03Icon"
import Mail01Icon from "@hugeicons/core-free-icons/Mail01Icon"
import Note01Icon from "@hugeicons/core-free-icons/Note01Icon"
import SquareLock02Icon from "@hugeicons/core-free-icons/SquareLock02Icon"
import Tick02Icon from "@hugeicons/core-free-icons/Tick02Icon"
import UserIcon from "@hugeicons/core-free-icons/UserIcon"
import { HugeiconsIcon } from "@hugeicons/react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { useQuery } from "convex-helpers/react"
import { useAction, useConvexAuth, useMutation } from "convex/react"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { MyStreamLists } from "@/components/my-streamlists"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { authClient } from "@/lib/auth-client"
import { fetchAuthQuery } from "@/lib/auth-server"
import { seo } from "@/lib/seo"
import { SITE_NAME, SITE_URL } from "@/lib/site"
import { cn } from "@/lib/utils"

const fetchProfileData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await fetchAuthQuery(api.users.getMe, {})
  } catch {
    // Unauthenticated during SSR: the client-side auth flow takes over.
    return null
  }
})

const CANONICAL = `${SITE_URL}/profile`

export const Route = createFileRoute("/_authed/profile")({
  head: () => ({
    meta: seo({ title: `Profile · ${SITE_NAME}`, url: CANONICAL }),
    links: [{ rel: "canonical", href: CANONICAL }],
  }),
  loader: async () => {
    return { preloadedUser: await fetchProfileData() }
  },
  component: ProfilePage,
})

function ProfilePage() {
  const { preloadedUser } = Route.useLoaderData()
  const { isAuthenticated, isLoading } = useConvexAuth()
  const navigate = useNavigate()

  // Gate content on `isAuthenticated` so ProfileContent never unmounts
  // mid-edit; the bridge in src/lib/convex-auth.tsx keeps it stable across
  // session refetches. The `preloadedUser && isLoading` branch covers the
  // SSR hydration window before the client-side session resolves.
  // In-session sign-out or expiry flips isAuthenticated false; the `_authed`
  // beforeLoad only runs on navigation, so fall back to a client-side
  // redirect.
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      void navigate({ to: "/sign-in", search: { redirect: "/profile" } })
    }
  }, [isLoading, isAuthenticated, navigate])

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-16 sm:py-24">
      {isAuthenticated || (preloadedUser && isLoading) ? (
        <ProfileContent preloadedUser={preloadedUser} />
      ) : (
        <ProfileSkeleton />
      )}
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-24 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <div className="space-y-4">
        <Skeleton className="h-10" />
        <Skeleton className="h-24" />
      </div>
    </div>
  )
}

type PreloadedUser = AuthUser | null

function ProfileContent({ preloadedUser }: { preloadedUser: PreloadedUser }) {
  const { data: user, isPending } = useQuery(api.users.getMe)
  const navigate = useNavigate()
  const { data: layouts } = useQuery(api.roster.getUserLayouts, {})
  const { data: hasPassword } = useQuery(api.auth.hasPassword)
  const updateProfile = useMutation(api.users.updateProfile)
  const deleteAvatarMutation = useMutation(api.users.deleteAvatar)
  const getCustomerPortal = useAction(api.payments.getCustomerPortal)

  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [isCheckingUsername, setIsCheckingUsername] = useState(false)
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const usernameCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  // Holds the candidate the in-flight availability request is for. Responses
  // resolving for anything else are dropped, so a slow response for an old
  // keystroke can't overwrite the verdict for the current one.
  const pendingUsernameRef = useRef<string | null>(null)

  const [isRevokingSessions, setIsRevokingSessions] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string
    newPassword?: string
    confirmPassword?: string
    general?: string
  }>({})
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  const [isConfirmingAccountDeletion, setIsConfirmingAccountDeletion] = useState(false)
  const [isDeletingAccount, setIsDeletingAccount] = useState(false)
  const [isOpeningBillingPortal, setIsOpeningBillingPortal] = useState(false)
  const [deletionPassword, setDeletionPassword] = useState("")
  const [deletionConfirmation, setDeletionConfirmation] = useState("")

  const currentUser = user ?? preloadedUser
  const originalUsername = currentUser?.displayUsername ?? currentUser?.username ?? ""

  const [formData, setFormData] = useState({
    name: currentUser?.name ?? "",
    username: currentUser?.displayUsername ?? currentUser?.username ?? "",
    bio: currentUser?.bio ?? "",
    favoriteStreamer: currentUser?.favoriteStreamer ?? "",
  })

  // Sync formData to currentUser when it changes (e.g. live query resolved
  // after mount, or a different tab updated the profile). Skip while editing
  // so we don't clobber the user's in-progress changes.
  const currentUserId = currentUser?._id
  useEffect(() => {
    if (isEditing) return
    setFormData({
      name: currentUser?.name ?? "",
      username: currentUser?.displayUsername ?? currentUser?.username ?? "",
      bio: currentUser?.bio ?? "",
      favoriteStreamer: currentUser?.favoriteStreamer ?? "",
    })
  }, [
    currentUserId,
    currentUser?.name,
    currentUser?.displayUsername,
    currentUser?.username,
    currentUser?.bio,
    currentUser?.favoriteStreamer,
    isEditing,
  ])

  const checkUsernameAvailability = useCallback(
    async (username: string) => {
      if (username.toLowerCase() === originalUsername.toLowerCase()) {
        setUsernameAvailable(null)
        setUsernameError(null)
        return
      }
      if (!username || username.length < USERNAME_MIN_LENGTH) {
        setUsernameAvailable(null)
        setUsernameError(null)
        return
      }
      if (!isValidUsernameFormat(username)) {
        setUsernameAvailable(null)
        setUsernameError("Username must be 3-30 characters (letters, numbers, underscores, dots)")
        return
      }
      if (isReservedUsername(username)) {
        setUsernameAvailable(false)
        setUsernameError("This username is reserved")
        return
      }
      setIsCheckingUsername(true)
      setUsernameError(null)
      pendingUsernameRef.current = username
      try {
        const result = await authClient.isUsernameAvailable({ username })
        if (pendingUsernameRef.current !== username) return
        if (result.data) {
          setUsernameAvailable(result.data.available)
          if (!result.data.available) setUsernameError("This username is already taken")
        }
      } catch {
        if (pendingUsernameRef.current !== username) return
        setUsernameAvailable(null)
        setUsernameError(null)
      } finally {
        if (pendingUsernameRef.current === username) {
          pendingUsernameRef.current = null
          setIsCheckingUsername(false)
        }
      }
    },
    [originalUsername],
  )

  const handleUsernameChange = useCallback(
    (username: string) => {
      setFormData((prev) => ({ ...prev, username }))
      setUsernameAvailable(null)
      setUsernameError(null)
      // Invalidate any in-flight check; its finally no longer owns the spinner.
      pendingUsernameRef.current = null
      setIsCheckingUsername(false)
      if (usernameCheckTimeoutRef.current) clearTimeout(usernameCheckTimeoutRef.current)
      if (username.toLowerCase() === originalUsername.toLowerCase()) return
      if (!username) return
      if (isValidUsernameFormat(username)) {
        if (isReservedUsername(username)) {
          setUsernameAvailable(false)
          setUsernameError("This username is reserved")
          return
        }
        usernameCheckTimeoutRef.current = setTimeout(() => checkUsernameAvailability(username), 500)
      }
    },
    [checkUsernameAvailability, originalUsername],
  )

  useEffect(() => {
    return () => {
      if (usernameCheckTimeoutRef.current) clearTimeout(usernameCheckTimeoutRef.current)
    }
  }, [])

  const resetForm = () => {
    setFormData({
      name: currentUser?.name ?? "",
      username: currentUser?.displayUsername ?? currentUser?.username ?? "",
      bio: currentUser?.bio ?? "",
      favoriteStreamer: currentUser?.favoriteStreamer ?? "",
    })
    setUsernameAvailable(null)
    setUsernameError(null)
  }

  const isUsernameChangeValid = () => {
    const next = formData.username
    if (next.toLowerCase() === originalUsername.toLowerCase()) return true
    if (!next) return true
    if (usernameError || usernameAvailable === false) return false
    if (isCheckingUsername) return false
    return usernameAvailable === true
  }

  const handleSave = async () => {
    if (!currentUser) return
    if (!isUsernameChangeValid()) {
      setError("Please fix the username issue before saving")
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      // Better Auth's username plugin only backfills `displayUsername` on /sign-up/email,
      // not on /update-user. Send both so the UI-visible handle stays in sync.
      const currentUsername = currentUser.displayUsername ?? currentUser.username ?? ""
      const nameChanged = formData.name !== currentUser.name
      const usernameChanged = formData.username !== currentUsername
      if (nameChanged || usernameChanged) {
        const result = await authClient.updateUser({
          ...(nameChanged && { name: formData.name }),
          ...(usernameChanged && {
            username: formData.username || undefined,
            displayUsername: formData.username || undefined,
          }),
        })
        if (result.error) {
          setError(result.error.message || "Failed to update profile")
          setIsSaving(false)
          return
        }
      }
      await updateProfile({ bio: formData.bio, favoriteStreamer: formData.favoriteStreamer || undefined })
      setIsEditing(false)
      setUsernameAvailable(null)
      setUsernameError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile")
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    resetForm()
    setIsEditing(false)
    setError(null)
  }

  const handleAvatarClick = () => fileInputRef.current?.click()

  const handleDeleteAvatar = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!currentUser?.hasUploadedAvatar) return
    setIsUploadingAvatar(true)
    setError(null)
    try {
      await deleteAvatarMutation()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete avatar")
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deletionConfirmation !== "DELETE") return
    setIsDeletingAccount(true)
    setError(null)
    try {
      const result = await authClient.deleteUser({
        ...(hasPassword && { password: deletionPassword }),
      })
      if (result.error) {
        setError(result.error.message || "Could not delete your account. Please try again.")
        return
      }
      toast.success("Your account deletion has started.")
      await navigate({ to: "/" })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete your account. Please try again.")
    } finally {
      setIsDeletingAccount(false)
    }
  }

  const handleOpenBillingPortal = async () => {
    setIsOpeningBillingPortal(true)
    setError(null)
    try {
      const portal = await getCustomerPortal({})
      window.location.assign(portal.portal_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the billing portal.")
      setIsOpeningBillingPortal(false)
    }
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("Please select a JPEG, PNG, WebP, or GIF image")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be less than 5MB")
      return
    }
    setIsUploadingAvatar(true)
    setError(null)
    try {
      const { data } = await authClient.convex.token()
      if (!data?.token) throw new Error("Please sign in again to upload an avatar")
      const result = await fetch(`${import.meta.env.VITE_CONVEX_SITE_URL}/api/avatar`, {
        method: "POST",
        headers: { "Content-Type": file.type, Authorization: `Bearer ${data.token}` },
        body: file,
      })
      if (!result.ok) throw new Error(await result.text())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload avatar")
    } finally {
      setIsUploadingAvatar(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleRevokeOtherSessions = async () => {
    setIsRevokingSessions(true)
    try {
      const result = await authClient.revokeOtherSessions()
      if (result.error) {
        toast.error(result.error.message || "Could not sign out other devices")
        return
      }
      toast.success("Signed out everywhere else. This device stays signed in.")
    } catch {
      toast.error("Could not sign out other devices")
    } finally {
      setIsRevokingSessions(false)
    }
  }

  const openPasswordForm = () => {
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
    setPasswordErrors({})
    setPasswordSuccess(false)
    setIsChangingPassword(true)
  }

  const closePasswordForm = () => {
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
    setPasswordErrors({})
    setIsChangingPassword(false)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordErrors({})
    setPasswordSuccess(false)

    const next: typeof passwordErrors = {}
    if (!passwordForm.currentPassword) next.currentPassword = "Current password is required"
    if (!passwordForm.newPassword) {
      next.newPassword = "New password is required"
    } else if (passwordForm.newPassword.length < PASSWORD_MIN_LENGTH) {
      next.newPassword = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`
    } else if (passwordForm.newPassword.length > PASSWORD_MAX_LENGTH) {
      next.newPassword = `Password must be ${PASSWORD_MAX_LENGTH} characters or less`
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      next.newPassword = "New password must be different from the current password"
    }
    if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      next.confirmPassword = "Passwords do not match"
    }
    if (Object.keys(next).length > 0) {
      setPasswordErrors(next)
      return
    }

    setIsSavingPassword(true)
    try {
      const result = await authClient.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        revokeOtherSessions: true,
      })
      if (result.error) {
        const code = result.error.code
        if (code === "INVALID_PASSWORD") {
          setPasswordErrors({ currentPassword: "Current password is incorrect" })
        } else if (code === "PASSWORD_TOO_SHORT") {
          setPasswordErrors({ newPassword: "Password is too short" })
        } else if (code === "PASSWORD_TOO_LONG") {
          setPasswordErrors({ newPassword: "Password is too long" })
        } else if (code === "SESSION_NOT_FRESH") {
          setPasswordErrors({
            general: "Please sign out and sign back in to change your password.",
          })
        } else {
          setPasswordErrors({ general: result.error.message || "Failed to change password" })
        }
        return
      }
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
      setPasswordSuccess(true)
      setIsChangingPassword(false)
    } catch (err) {
      setPasswordErrors({
        general: err instanceof Error ? err.message : "Failed to change password",
      })
    } finally {
      setIsSavingPassword(false)
    }
  }

  if (isPending && !preloadedUser) return <ProfileSkeleton />
  if (!currentUser) {
    return <p className="text-center text-muted-foreground">User not found.</p>
  }

  return (
    <div className="flex flex-col gap-8 pb-12">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-3xl font-medium tracking-tight">Profile</h1>
        {!isEditing ? (
          <Button onClick={() => { resetForm(); setIsEditing(true) }}>
            Edit profile
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleCancel} disabled={isSaving}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving || !isUsernameChangeValid()}>
              <HugeiconsIcon icon={isSaving ? Loading03Icon : FloppyDiskIcon} strokeWidth={2} className={cn(isSaving && "animate-spin")} data-icon="inline-start" />
              Save
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <Alert variant="destructive">
          <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="overflow-hidden bg-card/50 border-border/50">
        <div className="h-32 w-full bg-gradient-to-r from-primary/20 via-primary/10 to-transparent" />
        <CardContent className="relative px-6 pb-6 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 -mt-12">
            <div className="relative">
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              {isEditing ? (
                <button type="button" onClick={handleAvatarClick} disabled={isUploadingAvatar} className="group relative rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/30" title="Click to change avatar">
                  <Avatar className="size-24 border-4 border-background bg-background shadow-sm">
                    <AvatarImage src={currentUser.avatarUrl ?? undefined} alt={currentUser.name} />
                    <AvatarFallback><HugeiconsIcon icon={UserIcon} strokeWidth={2} className="size-9" /></AvatarFallback>
                  </Avatar>
                  <div className="absolute inset-0 grid place-items-center rounded-full bg-foreground/50 opacity-0 transition-opacity group-hover:opacity-100 border-4 border-transparent">
                    <HugeiconsIcon icon={isUploadingAvatar ? Loading03Icon : Camera01Icon} strokeWidth={2} className={cn("size-7 text-background", isUploadingAvatar && "animate-spin")} />
                  </div>
                </button>
              ) : (
                <Avatar className="size-24 border-4 border-background bg-background shadow-sm">
                  <AvatarImage src={currentUser.avatarUrl ?? undefined} alt={currentUser.name} />
                  <AvatarFallback><HugeiconsIcon icon={UserIcon} strokeWidth={2} className="size-9" /></AvatarFallback>
                </Avatar>
              )}
              {isEditing && currentUser.hasUploadedAvatar && !isUploadingAvatar ? (
                <button type="button" onClick={handleDeleteAvatar} className="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-destructive text-destructive-foreground shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-destructive/30" aria-label="Remove avatar" title="Remove avatar">
                  <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} className="size-3" />
                </button>
              ) : null}
            </div>

            <div className="flex min-w-0 flex-col gap-1 pb-2">
              {isEditing ? (
                <input type="text" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} placeholder="Name" className="w-full max-w-xs bg-transparent text-2xl font-bold text-foreground outline-none placeholder:text-muted-foreground" />
              ) : (
                <h2 className="truncate text-2xl font-bold">{currentUser.name || "No name set"}</h2>
              )}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <HugeiconsIcon icon={Mail01Icon} strokeWidth={2} className="size-4" />
                <span className="truncate">{currentUser.email}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <Field>
              <FieldLabel className="flex items-center gap-2 text-muted-foreground">
                <HugeiconsIcon icon={AtIcon} strokeWidth={2} className="size-4" />
                Username
              </FieldLabel>
              {isEditing ? (
                <div className="flex flex-col gap-1">
                  <div className="relative">
                    <Input type="text" value={formData.username} onChange={(e) => handleUsernameChange(e.target.value)} placeholder="username" aria-invalid={!!usernameError || usernameAvailable === false} className="h-10 pr-8" />
                    {formData.username && formData.username.toLowerCase() !== originalUsername.toLowerCase() ? (
                      <div className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                        {isCheckingUsername ? (
                          <Spinner className="size-4 text-muted-foreground" />
                        ) : usernameAvailable === true ? (
                          <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} className="size-4 text-primary" />
                        ) : usernameAvailable === false || usernameError ? (
                          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} className="size-4 text-destructive" />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  {formData.username && formData.username.toLowerCase() !== originalUsername.toLowerCase() ? (
                    <div className="ml-1">
                      {usernameError ? <span className="text-xs text-destructive">{usernameError}</span> : usernameAvailable === true ? <span className="text-xs text-primary">Username available</span> : null}
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-foreground">{currentUser.displayUsername || currentUser.username || "Not set"}</p>
              )}
            </Field>

            <Field>
              <FieldLabel className="flex items-center gap-2 text-muted-foreground">
                <HugeiconsIcon icon={UserIcon} strokeWidth={2} className="size-4" />
                Favorite Streamer
              </FieldLabel>
              {isEditing ? (
                <Input type="text" value={formData.favoriteStreamer} onChange={(e) => setFormData((p) => ({ ...p, favoriteStreamer: e.target.value }))} placeholder="e.g. xQc" className="h-10" />
              ) : (
                <p className="text-foreground">{currentUser.favoriteStreamer || "None selected"}</p>
              )}
            </Field>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <HugeiconsIcon icon={Note01Icon} strokeWidth={2} className="size-5 text-muted-foreground" />
              About Me
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isEditing ? (
              <Textarea value={formData.bio} onChange={(e) => setFormData((p) => ({ ...p, bio: e.target.value }))} placeholder="Tell us about yourself..." rows={4} maxLength={BIO_MAX_LENGTH} className="resize-none" />
            ) : (
              <p className="text-sm text-foreground/90 whitespace-pre-wrap">{currentUser.bio || "No bio yet."}</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <HugeiconsIcon icon={UserIcon} strokeWidth={2} className="size-5 text-muted-foreground" />
              StreamHuddle Stats
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm">
              <div className="flex justify-between items-center p-3 rounded-md bg-muted/30">
                <dt className="text-muted-foreground">Streamlists Created</dt>
                <dd className="font-semibold text-foreground text-lg">{layouts ? layouts.length : 0}</dd>
              </div>
              <div className="flex justify-between items-center p-3 rounded-md bg-muted/30">
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="font-medium text-foreground" suppressHydrationWarning>{new Date(currentUser._creationTime).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card/50 border-border/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <HugeiconsIcon icon={GridIcon} strokeWidth={2} className="size-5 text-muted-foreground" />
            My StreamLists
          </CardTitle>
          <CardDescription>Anyone with the link can open a list. Lists on Discover also show your profile name.</CardDescription>
        </CardHeader>
        <CardContent>
          <MyStreamLists />
        </CardContent>
      </Card>

      <Card className="bg-card/50 border-border/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <HugeiconsIcon icon={SquareLock02Icon} strokeWidth={2} className="size-5 text-muted-foreground" />
            Security
          </CardTitle>
          <CardDescription>Manage your {hasPassword ? "password and " : ""}active sessions across devices.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {hasPassword && passwordSuccess && !isChangingPassword ? (
            <Alert className="bg-primary/10 text-primary border-primary/20">
              <AlertDescription>Password changed successfully. Other sessions have been signed out.</AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-col gap-4">
            {hasPassword ? (
              <>
                {!isChangingPassword ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">Password</h4>
                      <p className="text-sm text-muted-foreground">Change your login password.</p>
                    </div>
                    <Button variant="outline" onClick={openPasswordForm}>Change</Button>
                  </div>
                ) : (
                <form onSubmit={handleChangePassword} className="flex max-w-sm flex-col gap-4 p-4 border border-border rounded-lg bg-background/50">
                  <h4 className="text-sm font-medium">Change Password</h4>
                  <FieldGroup>
                    <Field data-invalid={!!passwordErrors.currentPassword || undefined}>
                      <FieldLabel>Current password</FieldLabel>
                      <Input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))} aria-invalid={!!passwordErrors.currentPassword} disabled={isSavingPassword} />
                      {passwordErrors.currentPassword ? <FieldError>{passwordErrors.currentPassword}</FieldError> : null}
                    </Field>
                    <Field data-invalid={!!passwordErrors.newPassword || undefined}>
                      <FieldLabel>New password</FieldLabel>
                      <Input type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))} aria-invalid={!!passwordErrors.newPassword} disabled={isSavingPassword} />
                      {passwordErrors.newPassword ? <FieldError>{passwordErrors.newPassword}</FieldError> : null}
                    </Field>
                    <Field data-invalid={!!passwordErrors.confirmPassword || undefined}>
                      <FieldLabel>Confirm new password</FieldLabel>
                      <Input type="password" autoComplete="new-password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))} aria-invalid={!!passwordErrors.confirmPassword} disabled={isSavingPassword} />
                      {passwordErrors.confirmPassword ? <FieldError>{passwordErrors.confirmPassword}</FieldError> : null}
                    </Field>
                    {passwordErrors.general ? <FieldError>{passwordErrors.general}</FieldError> : null}
                    <FieldDescription>Other sessions will be signed out for security.</FieldDescription>
                  </FieldGroup>
                  <div className="flex gap-2 justify-end mt-2">
                    <Button type="button" variant="ghost" onClick={closePasswordForm} disabled={isSavingPassword}>Cancel</Button>
                    <Button type="submit" disabled={isSavingPassword}>
                      <HugeiconsIcon icon={isSavingPassword ? Loading03Icon : FloppyDiskIcon} strokeWidth={2} className={cn(isSavingPassword && "animate-spin")} data-icon="inline-start" />
                      Save password
                    </Button>
                  </div>
                </form>
              )}

              <Separator />
            </>
            ) : null}

            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-medium">Active Sessions</h4>
                <p className="text-sm text-muted-foreground">Sign out of all other browsers and devices.</p>
              </div>
              <Button variant="outline" onClick={handleRevokeOtherSessions} disabled={isRevokingSessions}>Sign out other devices</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-destructive/30 bg-destructive/5">
        <CardHeader>
          <CardTitle className="text-lg text-destructive">Delete account</CardTitle>
          <CardDescription>
            Permanently remove your profile, saved layouts, and clip queue activity.
            This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {currentUser.dodoCustomerId ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-background/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Lifetime Pro is a one-time purchase. Deleting your account removes its Pro access but does not refund the purchase or remove billing records held by Dodo Payments.
              </p>
              <Button variant="outline" onClick={handleOpenBillingPortal} disabled={isOpeningBillingPortal || isDeletingAccount}>
                {isOpeningBillingPortal ? "Opening…" : "Manage billing"}
              </Button>
            </div>
          ) : null}

          {!isConfirmingAccountDeletion ? (
            <Button
              variant="destructive"
              className="self-start"
              onClick={() => setIsConfirmingAccountDeletion(true)}
              disabled={isDeletingAccount}
            >
              Delete my account
            </Button>
          ) : (
            <div className="max-w-lg space-y-4 rounded-lg border border-destructive/30 bg-background/60 p-4">
              <p className="text-sm text-muted-foreground">
                Type <strong className="text-foreground">DELETE</strong> to confirm. Sign in again if your session is older than 10 minutes.
              </p>
              {hasPassword ? (
                <Field>
                  <FieldLabel htmlFor="delete-account-password">Current password</FieldLabel>
                  <Input
                    id="delete-account-password"
                    type="password"
                    autoComplete="current-password"
                    value={deletionPassword}
                    onChange={(event) => setDeletionPassword(event.target.value)}
                    disabled={isDeletingAccount}
                  />
                </Field>
              ) : null}
              <Field>
                <FieldLabel htmlFor="delete-account-confirmation">Confirmation</FieldLabel>
                <Input
                  id="delete-account-confirmation"
                  value={deletionConfirmation}
                  onChange={(event) => setDeletionConfirmation(event.target.value)}
                  disabled={isDeletingAccount}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="destructive"
                  onClick={handleDeleteAccount}
                  disabled={isDeletingAccount || deletionConfirmation !== "DELETE" || (hasPassword && !deletionPassword)}
                >
                  {isDeletingAccount ? "Deleting…" : "Permanently delete account"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsConfirmingAccountDeletion(false)
                    setDeletionPassword("")
                    setDeletionConfirmation("")
                  }}
                  disabled={isDeletingAccount}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
