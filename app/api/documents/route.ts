import { NextResponse } from 'next/server';
import { getDocument, getStats, loadDocuments } from '@/lib/rag';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const docId = searchParams.get('doc');

  if (docId) {
    const doc = getDocument(docId);
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }
    return NextResponse.json({ doc });
  }

  const documents = loadDocuments();
  return NextResponse.json({ documents, stats: getStats() });
}
