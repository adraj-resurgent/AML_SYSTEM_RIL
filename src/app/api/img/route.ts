import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_HOSTNAME = 'www.resurgentindia.com';
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');
  if (!url) return NextResponse.json({ error: 'Missing url' }, { status: 400 });

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: 'Invalid url' }, { status: 400 });
  }

  if (parsed.hostname !== ALLOWED_HOSTNAME || parsed.protocol !== 'https:') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      cache: 'force-cache',
      redirect: 'manual',   // never follow redirects — blocks SSRF via open redirect
    });
  } catch {
    return NextResponse.json({ error: 'Fetch failed' }, { status: 502 });
  }

  // Reject redirects — re-checking the destination hostname is insufficient
  // because a redirect chain could reach an internal IP.
  if (upstream.status >= 300 && upstream.status < 400) {
    return NextResponse.json({ error: 'Redirects not allowed' }, { status: 502 });
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: 'Upstream error' }, { status: 502 });
  }

  // Allowlist MIME types — prevents XSS if upstream returns text/html on our origin.
  const rawCt = (upstream.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const ct = ALLOWED_MIME.has(rawCt) ? rawCt : 'image/jpeg';

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': ct,
      'Content-Disposition': 'inline; filename="img"',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
