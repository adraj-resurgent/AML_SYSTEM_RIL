import { NextRequest, NextResponse } from 'next/server';

/**
 * PUBLIC sandbox proxy for the hero "Try a Live Scan" demo.
 *
 * Same upstream screening engine and same X-API-Key as /api/screening — the
 * difference is this route is NOT gated behind the logged-in user JWT, because
 * the hero sandbox is used by anonymous marketing-site visitors. Abuse is
 * limited client-side to 2 free scans (localStorage); this route stays a thin
 * proxy so the X-API-Key never ships in the client bundle and CORS is avoided.
 */
const UPSTREAM_URL = 'http://65.1.148.112:8002/api/screen';
const API_KEY = 'screen-live-87086a78-5375-4beb-964e-1abf19efeb2d';

export async function POST(req: NextRequest) {
  let name: string;
  try {
    const body = await req.json();
    name = (body?.name ?? '').toString().trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: 'Please enter a name to screen.' }, { status: 400 });
  }

  try {
    const upstream = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': API_KEY,
      },
      body: JSON.stringify({ name }),
      cache: 'no-store',
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Screening engine returned ${upstream.status}.` },
        { status: 502 },
      );
    }

    const data = await upstream.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error('Sandbox scan proxy error:', err);
    return NextResponse.json(
      { error: 'Could not reach the screening engine. Please try again.' },
      { status: 502 },
    );
  }
}
