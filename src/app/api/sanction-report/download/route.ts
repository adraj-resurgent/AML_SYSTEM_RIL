import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { verifyJobToken } from '@/lib/jobToken';

const SECRET   = new TextEncoder().encode(process.env.JWT_SECRET!);
const BASE_URL = 'http://3.111.189.124:5000/api/v1/sanction-screening';

export async function GET(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string | number;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    userId = (payload.id ?? payload.sub ?? '') as string | number;
    if (!userId) throw new Error('no user id');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const job_token    = req.nextUrl.searchParams.get('job_token') ?? '';
  const company_name = req.nextUrl.searchParams.get('company_name') ?? 'Report';
  const job_id = verifyJobToken(job_token, userId);
  if (!job_id) {
    return NextResponse.json({ error: 'Invalid or expired job token.' }, { status: 403 });
  }

  try {
    const res = await fetch(`${BASE_URL}/${encodeURIComponent(job_id)}/download`, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json({ error: `Download failed (${res.status}).` }, { status: 502 });
    }
    const blob = await res.arrayBuffer();
    const contentType  = res.headers.get('Content-Type') ?? 'application/pdf';
    const disposition  =
      res.headers.get('Content-Disposition') ??
      `attachment; filename="Sanction_Screening_${company_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf"`;

    return new NextResponse(blob, {
      status: 200,
      headers: { 'Content-Type': contentType, 'Content-Disposition': disposition },
    });
  } catch (err) {
    console.error('Report download error:', err);
    return NextResponse.json({ error: 'Could not download the report.' }, { status: 502 });
  }
}
