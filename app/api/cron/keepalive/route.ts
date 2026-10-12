import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

// Daily keep-alive ping. Supabase's free tier auto-pauses a project after a
// stretch of inactivity, which has repeatedly broken the Monday cron (the
// digest couldn't reach a paused DB). This runs once a day and does a trivial
// read so the project is never idle long enough to pause.
export async function GET() {
  try {
    const supabase = createServerClient(true)
    const { error } = await supabase
      .from('scored_trends')
      .select('id', { head: true, count: 'exact' })
      .limit(1)
    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
    }
    return NextResponse.json({ ok: true, pingedAt: new Date().toISOString() })
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 })
  }
}
