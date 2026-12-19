import { NextResponse } from 'next/server';
import { searchKnowledge } from '@/lib/rag';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();

  if (!query) {
    return NextResponse.json({ hits: [] });
  }

  return NextResponse.json({ hits: searchKnowledge(query, 10) });
}
