import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const UPSTREAM_URL =
  process.env.BASIC_SCREENING_API_URL ??
  'http://3.111.189.124:5000/api/v1/basic-screening';

export async function POST(req: NextRequest) {
  // Auth gate — must be a logged-in user
  const token = req.cookies.get('token')?.value;
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await jwtVerify(token, SECRET);
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Validate input
  let company_name: string;
  try {
    const body = await req.json();
    company_name = (body?.company_name ?? '').toString().trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!company_name) {
    return NextResponse.json(
      { error: 'company_name is required' },
      { status: 400 },
    );
  }

  // Forward to upstream
  let upstream: Response;
  try {
    upstream = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_name }),
      cache: 'no-store',
    });
  } catch (err) {
    console.error('Basic screening proxy error:', err);
    return NextResponse.json(
      { error: 'Could not reach the report API.' },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    const outStatus = upstream.status >= 500 ? 502 : upstream.status;
    return NextResponse.json(
      { error: `Report API returned ${upstream.status}.` },
      { status: outStatus },
    );
  }

  const ct = upstream.headers.get('content-type') ?? '';
  if (!ct.includes('application/pdf')) {
    return NextResponse.json(
      { error: 'Unexpected response from report API.' },
      { status: 502 },
    );
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
    },
  });
}
