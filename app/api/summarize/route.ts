import { NextResponse } from 'next/server';
import { summarizeDocument } from '@/lib/rag';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const docId = typeof body?.docId === 'string' ? body.docId : '';
    const summary = summarizeDocument(docId);

    if (!summary) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    return NextResponse.json(summary);
  } catch (error) {
    console.error('Summarize error:', error);
    return NextResponse.json({ error: 'Could not summarize the document.' }, { status: 500 });
  }
}
