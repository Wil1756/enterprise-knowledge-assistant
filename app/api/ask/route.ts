import { NextResponse } from 'next/server';
import { answerQuestion } from '@/lib/rag';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = typeof body?.question === 'string' ? body.question.trim() : '';

    if (!question) {
      return NextResponse.json({ error: 'Ask a question first.' }, { status: 400 });
    }

    if (question.length > 500) {
      return NextResponse.json({ error: 'Keep the question under 500 characters.' }, { status: 400 });
    }

    const result = await answerQuestion(question);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Ask error:', error);
    return NextResponse.json({ error: 'Could not answer the question.' }, { status: 500 });
  }
}
