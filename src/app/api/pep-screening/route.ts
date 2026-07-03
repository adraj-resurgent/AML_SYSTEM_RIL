import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { runPepScreening } from '@/lib/prescreening/screening';
import type { PepScreeningRequest } from '@/lib/prescreening/types';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  // ── Auth gate (same pattern as /api/basic-screening) ──────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Parse request body ─────────────────────────────────────────────────────
  let body: PepScreeningRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // ── Server-side required-field validation (defence in depth) ───────────────
  if (!body.fullName?.trim())   return NextResponse.json({ error: 'fullName is required' },   { status: 400 });
  if (!body.customerId?.trim()) return NextResponse.json({ error: 'customerId is required' }, { status: 400 });
  if (!body.alias?.trim())      return NextResponse.json({ error: 'alias is required' },      { status: 400 });
  if (!body.country?.trim())    return NextResponse.json({ error: 'country is required' },    { status: 400 });

  // ── Call screening service ─────────────────────────────────────────────────
  try {
    const result = await runPepScreening(body);
    return NextResponse.json(result);
  } catch (err) {
    // Log server-side, return a clean message to the client.
    console.error('[pep-screening] route error:', err);
    return NextResponse.json(
      { error: 'Screening service unavailable. Please try again.' },
      { status: 502 },
    );
  }
}
