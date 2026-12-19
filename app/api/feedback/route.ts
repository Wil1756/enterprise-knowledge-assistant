import { NextResponse } from 'next/server';
import { recordFeedback } from '@/lib/rag';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const totals = recordFeedback(Boolean(body?.helpful));
    return NextResponse.json({ ok: true, feedback: totals });
  } catch {
    return NextResponse.json({ error: 'Could not save feedback.' }, { status: 400 });
  }
}
