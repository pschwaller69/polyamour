import { NextResponse } from 'next/server';
import { AppError } from '@/server/core';
import { runAction } from '@/server/actions';
import { sameOrigin } from '@/server/http';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Origine refusée.' }, { status: 403 });
  let args: Record<string, unknown> = {};
  try {
    const body = await req.text();
    if (body.length > 200_000) return NextResponse.json({ error: 'Requête trop volumineuse.' }, { status: 413 });
    args = body ? JSON.parse(body) : {};
    if (typeof args !== 'object' || args === null || Array.isArray(args)) throw new Error();
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
  try {
    const data = await runAction(action, args);
    return NextResponse.json({ data: data ?? null }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(`[polyamour] action ${action}`, e);
    return NextResponse.json({ error: 'Une erreur est survenue. Réessaie dans un instant.' }, { status: 500 });
  }
}
