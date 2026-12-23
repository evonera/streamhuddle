/**
 * Validator Utilities
 *
 * Function argument and return-type validators.
 * Schema-level field validators live in schema.ts.
 */

import { v } from "convex/values"

import { BIO_MAX_LENGTH, FAVORITE_STREAMER_MAX_LENGTH } from "./constants"

/**
 * Paginated response structure.
 * Spread into a v.object() alongside the page shape.
 */
export const paginatedResponseFields = {
  continueCursor: v.string(),
  isDone: v.boolean(),
}

// ============================================================================
// User Profile Validators
// ============================================================================

/**
 * User profile fields accepted by updateProfile.
 * Name changes go through Better Auth (authClient.updateUser) directly.
 */
export const userProfileUpdateFields = {
  bio: v.optional(v.string()),
  favoriteStreamer: v.optional(v.string()),
}

/**
 * Public user profile returned by internal.users.getUser and in listUsers
 * pages, exposed over the rate-limited /api/users HTTP routes. Merges
 * app-owned fields (bio, avatar storage resolved to URL) with Better Auth
 * identity fields (name, username).
 */
export const publicUserProfileValidator = v.object({
  _id: v.id("users"),
  _creationTime: v.number(),
  name: v.string(),
  username: v.union(v.string(), v.null()),
  avatarUrl: v.union(v.string(), v.null()),
  bio: v.optional(v.string()),
  isPro: v.optional(v.boolean()),
})

/**
 * Paginated user list response.
 */
export const paginatedUsersValidator = v.object({
  page: v.array(publicUserProfileValidator),
  ...paginatedResponseFields,
})

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate a bio field.
 */
export function validateBio(bio: string): { valid: boolean; error?: string } {
  if (bio.length > BIO_MAX_LENGTH) {
    return { valid: false, error: `Bio must be ${BIO_MAX_LENGTH} characters or less` }
  }
  return { valid: true }
}

/**
 * Validate a favoriteStreamer field.
 */
export function validateFavoriteStreamer(favoriteStreamer: string): { valid: boolean; error?: string } {
  if (favoriteStreamer.length > FAVORITE_STREAMER_MAX_LENGTH) {
    return { valid: false, error: `Favorite streamer name must be ${FAVORITE_STREAMER_MAX_LENGTH} characters or less` }
  }
  return { valid: true }
}

export function isAllowedAvatarMetadata(size: number, contentType?: string): boolean {
  return size <= 5 * 1024 * 1024 && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(contentType ?? "")
}

/**
 * Public creator document shape returned by roster and creator lookup queries.
 */
export const creatorReturnValidator = v.object({
  _id: v.id("creators"),
  _creationTime: v.number(),
  platform: v.union(
    v.literal("twitch"),
    v.literal("youtube"),
    v.literal("kick"),
    v.literal("custom"),
  ),
  username: v.string(),
  platformId: v.optional(v.string()),
  avatarUrl: v.optional(v.string()),
  description: v.optional(v.string()),
  offlineImageUrl: v.optional(v.string()),
  country: v.optional(v.string()),
  language: v.optional(v.string()),
  isLive: v.optional(v.boolean()),
  viewerCount: v.optional(v.number()),
  streamTitle: v.optional(v.string()),
  categories: v.optional(v.array(v.string())),
})

// Editorial list state (convex/curated.ts), keyed by "platform:login".
export const curatedLiveEntry = v.object({
  key: v.string(),
  viewers: v.optional(v.number()),
  category: v.optional(v.string()),
})

export const curatedAvatarEntry = v.object({ key: v.string(), url: v.string() })
