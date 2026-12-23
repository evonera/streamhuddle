import { ConvexError } from "convex/values"

/** The message a Convex function wrote for users, or `fallback` for anything else. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ConvexError && typeof error.data === "string" ? error.data : fallback
}
