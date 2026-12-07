import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

// READ-ONLY diagnostic: scrape the discovery account's recent posts and report,
// for each, its date, caption preview, slide count, and whether our roundup
// detector matches it (and as which format). No writes. Lets us see why a new
// monthly roundup is or isn't being picked up.
const DISCOVERY_PROFILE = 'holler.academy'

function detectFormat(caption: string): 'Static' | 'Carousel' | null {
  const c = (caption || '').toLowerCase()
  if (/trending\s+single\s+posts?/.test(c) || /single\s+posts?\s+trends?/.test(c)) return 'Static'
  if (/trending\s+carousels?/.test(c) || /carousels?\s+trends?/.test(c)) return 'Carousel'
  return null
}

export async function GET() {
  const token = process.env.APIFY_API_KEY
  if (!token) return NextResponse.json({ error: 'APIFY_API_KEY not set' }, { status: 500 })

  const res = await fetch(
    `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${token}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        directUrls: [`https://www.instagram.com/${DISCOVERY_PROFILE}/`],
        resultsType: 'posts',
        resultsLimit: 30,
        addParentData: false,
      }),
      signal: AbortSignal.timeout(100000),
    }
  )
  if (!res.ok) return NextResponse.json({ error: `Apify ${res.status}: ${(await res.text()).slice(0, 180)}` }, { status: 502 })

  const items = (await res.json()) as Array<Record<string, unknown>>
  items.sort((a, b) => new Date(String(b.timestamp || 0)).getTime() - new Date(String(a.timestamp || 0)).getTime())

  const posts = items.map((i) => {
    const caption = ((i.caption as string) || '').replace(/\s+/g, ' ')
    const children = (i.childPosts as Array<unknown>) || []
    return {
      date: (i.timestamp as string) || '',
      type: (i.type as string) || '',
      slides: children.length,
      match: detectFormat(caption),
      caption: caption.slice(0, 110),
    }
  })

  return NextResponse.json({
    scanned: posts.length,
    matched: posts.filter((p) => p.match).map((p) => ({ date: p.date, format: p.match, caption: p.caption })),
    posts,
  })
}
