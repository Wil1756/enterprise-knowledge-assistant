import { NextResponse } from 'next/server';
import { evaluate, getInsights, getStats } from '@/lib/rag';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    insights: getInsights(),
    evaluation: evaluate(),
    stats: getStats(),
  });
}
