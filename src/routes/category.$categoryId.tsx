import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/category/$categoryId')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/roster', search: { category: params.categoryId }, statusCode: 301 })
  },
})
