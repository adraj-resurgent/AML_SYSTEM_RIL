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

  const job_token = req.nextUrl.searchParams.get('job_token') ?? '';
  const job_id = verifyJobToken(job_token, userId);
  if (!job_id) {
    return NextResponse.json({ error: 'Invalid or expired job token.' }, { status: 403 });
  }

  try {
    const res = await fetch(`${BASE_URL}/${encodeURIComponent(job_id)}/status`, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json({ error: `Status check returned ${res.status}.` }, { status: 502 });
    }
    return NextResponse.json(await res.json());
  } catch (err) {
    console.error('Status poll error:', err);
    return NextResponse.json({ error: 'Status check failed.' }, { status: 502 });
  }
}
