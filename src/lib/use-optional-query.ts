import { useQueries } from "convex/react"
import { getFunctionName } from "convex/server"
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server"
import { useMemo } from "react"

/**
 * Like `useQuery`, but a failing query reads as `undefined` instead of throwing.
 * For extras such as live badges, where a backend problem must not replace the
 * whole page with the error screen.
 */
export function useOptionalQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query>,
): FunctionReturnType<Query> | undefined {
  const name = getFunctionName(query)
  const argsKey = JSON.stringify(args)
  // `api` references are new objects on every access, so key on their contents.
  const queries = useMemo(
    () => ({ result: { query, args: JSON.parse(argsKey) } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, argsKey],
  )
  const { result } = useQueries(queries)
  return result instanceof Error ? undefined : result
}
