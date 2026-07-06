// src/app/api/adverse-media/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { runAdverseMediaCheck, UpstreamError } from '@/lib/adverse-media/screening';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export async function POST(req: NextRequest) {
  // ── Auth gate (same pattern as /api/pep-screening) ─────────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Parse + validate request body ───────────────────────────────────────────
  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const name = (body.name ?? '').toString().trim();
  if (name.length < 2) {
    return NextResponse.json(
      { error: 'Please enter a valid name (person or organization).' },
      { status: 400 },
    );
  }

  // ── Call screening service ───────────────────────────────────────────────────
  try {
    const result = await runAdverseMediaCheck(name);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof UpstreamError) {
      if (err.status === 401 || err.status === 403) {
        return NextResponse.json(
          { error: 'Screening service credentials are not active. Contact the administrator.' },
          { status: err.status },
        );
      }
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[adverse-media] route error:', err);
    return NextResponse.json(
      { error: "Couldn't reach the adverse media service. Try again." },
      { status: 500 },
    );
  }
}
