// src/app/api/pep-screening/report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

// Only proxy URLs from the PreScreening.io domain.
const ALLOWED_HOST_SUFFIX = 'prescreening.io';

export async function GET(req: NextRequest) {
  // ── Auth gate ──────────────────────────────────────────────────────────────
  const sessionToken = req.cookies.get('token')?.value;
  if (!sessionToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(sessionToken, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // ── Validate the target URL ────────────────────────────────────────────────
  const rawUrl = req.nextUrl.searchParams.get('url') ?? '';
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: 'Invalid URL parameter' }, { status: 400 });
  }

  if (
    target.protocol !== 'https:' ||
    !target.hostname.endsWith(ALLOWED_HOST_SUFFIX)
  ) {
    return NextResponse.json({ error: 'URL not permitted' }, { status: 400 });
  }

  // ── Proxy the PDF ──────────────────────────────────────────────────────────
  try {
    const pdfRes = await fetch(rawUrl, { cache: 'no-store' });
    if (!pdfRes.ok) {
      console.error(`[pep-report] PDF fetch failed: upstream returned ${pdfRes.status}`);
      return NextResponse.json(
        { error: 'Could not fetch the report.' },
        { status: 502 },
      );
    }
    const blob = await pdfRes.arrayBuffer();
    return new NextResponse(blob, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="PEP-Screening-Report.pdf"',
      },
    });
  } catch (err) {
    console.error('[pep-report] proxy error:', err);
    return NextResponse.json({ error: 'Could not fetch the report.' }, { status: 502 });
  }
}
