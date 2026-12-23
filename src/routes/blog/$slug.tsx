import { createFileRoute, notFound } from '@tanstack/react-router'
import { allPosts } from 'content-collections'
import { Card, CardContent } from '@/components/ui/card'
import { HugeiconsIcon } from '@hugeicons/react'
import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon'
import { Link } from '@tanstack/react-router'
import Navbar from '@/components/home/navbar'
import Footer from '@/components/home/footer'
import { FeaturedLists } from '@/components/related-lists-strip'
import { seo } from '@/lib/seo'
import { SITE_NAME, SITE_URL } from '@/lib/site'

export const Route = createFileRoute('/blog/$slug')({
  loader: ({ params }) => {
    const post = allPosts.find((p) => p.slug === params.slug)
    if (!post) throw notFound()
    // Omit mdxContent (React component) from loader data to prevent Seroval serialization error
    const { mdxContent: _mdxContent, ...serializablePost } = post
    return serializablePost
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [] }
    const url = `${SITE_URL}/blog/${loaderData.slug}`
    const title = loaderData.title.includes(SITE_NAME) ? loaderData.title : `${loaderData.title} — ${SITE_NAME}`
    const image = loaderData.thumbnail ?? '/og.png'
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BlogPosting',
          headline: loaderData.title,
          description: loaderData.description,
          datePublished: loaderData.date,
          dateModified: loaderData.date,
          image: new URL(image, SITE_URL).toString(),
          mainEntityOfPage: url,
          url,
          author: { '@id': `${SITE_URL}/#organization` },
          publisher: { '@id': `${SITE_URL}/#organization` },
          keywords: loaderData.tags?.join(', '),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
            { '@type': 'ListItem', position: 3, name: loaderData.title, item: url },
          ],
        },
      ],
    }
    return {
      meta: [
        ...seo({ title, description: loaderData.description, image, imageAlt: loaderData.title, url }).filter(
          (tag) => !('property' in tag && tag.property === 'og:type'),
        ),
        { property: 'og:type', content: 'article' },
        { property: 'article:published_time', content: loaderData.date },
      ],
      links: [{ rel: 'canonical', href: url }],
      scripts: [{ type: 'application/ld+json', children: JSON.stringify(jsonLd) }],
    }
  },
  component: BlogPostComponent,
})

function BlogPostComponent() {
  const data = Route.useLoaderData()
  // Look up the full post (with component) locally to avoid passing functions over the wire
  const post = allPosts.find(p => p.slug === data.slug)
  if (!post) return null

  const Content = post.mdxContent as any

  return (
    <div className="min-h-screen bg-background relative pb-24">
      <Navbar />
      <div className="max-w-4xl mx-auto w-full px-6 lg:px-8 mt-12">
        <Link to="/blog" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors">
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-4" />
          Back to Blog
        </Link>
        <Card className="bg-card/50 border-border/50 overflow-hidden">
          {post.thumbnail && (
            <div className="w-full h-64 md:h-96 relative overflow-hidden bg-muted">
              <img
                src={post.thumbnail}
                alt={post.title}
                className="object-cover w-full h-full"
              />
            </div>
          )}
          <CardContent className="p-8 md:p-12">
            <header className="mb-8 border-b border-border/50 pb-8">
              <h1 className="font-heading text-4xl md:text-5xl tracking-tight font-bold mb-4">
                {post.title}
              </h1>
              <div className="flex items-center gap-4 text-muted-foreground">
                <time className="text-sm font-medium">
                  {new Date(post.date).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
                </time>
                {post.tags && post.tags.length > 0 && (
                  <div className="flex gap-2">
                    {post.tags.map(tag => (
                      <span key={tag} className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </header>
            
            <article className="prose prose-invert prose-lg max-w-none prose-headings:font-heading prose-a:text-primary hover:prose-a:text-primary/80">
              <Content />
            </article>
          </CardContent>
        </Card>
        <FeaturedLists className="mt-14" />
      </div>
      <Footer />
    </div>
  )
}
