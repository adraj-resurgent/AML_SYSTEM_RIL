import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { signJobToken, JOB_ID_RE } from '@/lib/jobToken';

const SECRET      = new TextEncoder().encode(process.env.JWT_SECRET!);
const REPORT_URL  = 'http://3.111.189.124:5000/api/v1/sanction-screening';
// NOTE: upstream is plain HTTP — TLS should be enabled on that server to protect KYC data in transit.

// ── Submit job ──────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let userId: string | number;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    userId = (payload.id ?? payload.sub ?? '') as string | number;
    if (!userId) throw new Error('no user id in token');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let company_name: string;
  try {
    const body = await req.json();
    company_name = (body?.company_name ?? '').toString().trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  if (!company_name) {
    return NextResponse.json({ error: 'company_name is required' }, { status: 400 });
  }

  try {
    const res = await fetch(REPORT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_name }),
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Report API returned ${res.status}.` }, { status: 502 });
    }
    const job = await res.json();
    const job_id: string = job.job_id;
    if (!job_id || !JOB_ID_RE.test(job_id)) {
      return NextResponse.json({ error: 'Unexpected API response — invalid job_id.' }, { status: 502 });
    }
    // Return a signed token that binds this job to the submitting user.
    const job_token = signJobToken(job_id, userId);
    return NextResponse.json({ job_token });
  } catch (err) {
    console.error('Sanction report submit error:', err);
    return NextResponse.json({ error: 'Could not reach the report API.' }, { status: 502 });
  }
}
