import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const UPSTREAM_URL =
  process.env.BASIC_SCREENING_API_URL ??
  'http://3.111.189.124:5000/api/v1/basic-screening';

const MAX_POLL_MS = 5 * 60 * 1000; // 5 minutes
const POLL_INTERVAL_MS = 5_000;    // poll every 5 seconds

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
    return NextResponse.json({ error: 'company_name is required' }, { status: 400 });
  }

  // Step 1: Submit job
  let submitRes: Response;
  try {
    submitRes = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company_name }),
      cache: 'no-store',
    });
  } catch (err) {
    console.error('Basic screening submit error:', err);
    return NextResponse.json({ error: 'Could not reach the report API.' }, { status: 502 });
  }

  if (!submitRes.ok) {
    const outStatus = submitRes.status >= 500 ? 502 : submitRes.status;
    return NextResponse.json(
      { error: `Report API returned ${submitRes.status}.` },
      { status: outStatus },
    );
  }

  let job: { job_id: string; status_url: string; download_url: string };
  try {
    job = await submitRes.json();
  } catch {
    return NextResponse.json({ error: 'Unexpected response from report API.' }, { status: 502 });
  }

  if (!job.job_id || !job.status_url || !job.download_url) {
    return NextResponse.json({ error: 'Unexpected response from report API.' }, { status: 502 });
  }

  // Step 2: Poll status_url until completed or timeout
  const deadline = Date.now() + MAX_POLL_MS;
  let completed = false;

  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));

    let statusRes: Response;
    try {
      statusRes = await fetch(job.status_url, { cache: 'no-store' });
    } catch {
      return NextResponse.json({ error: 'Could not reach the report API.' }, { status: 502 });
    }

    if (!statusRes.ok) {
      return NextResponse.json({ error: 'Status check failed.' }, { status: 502 });
    }

    let statusData: { status: string };
    try {
      statusData = await statusRes.json();
    } catch {
      return NextResponse.json({ error: 'Unexpected status response.' }, { status: 502 });
    }

    const status = (statusData.status ?? '').toLowerCase();
    if (status === 'failed' || status === 'error') {
      return NextResponse.json({ error: 'Report generation failed on server.' }, { status: 502 });
    }
    if (status === 'completed' || status === 'ready' || status === 'done') {
      completed = true;
      break;
    }
  }

  if (!completed) {
    return NextResponse.json({ error: 'Report timed out. Please try again.' }, { status: 504 });
  }

  // Step 3: Download PDF from download_url and stream to client
  let downloadRes: Response;
  try {
    downloadRes = await fetch(job.download_url, { cache: 'no-store' });
  } catch (err) {
    console.error('Basic screening download error:', err);
    return NextResponse.json({ error: 'Could not download the report.' }, { status: 502 });
  }

  if (!downloadRes.ok) {
    return NextResponse.json({ error: 'Failed to download the report.' }, { status: 502 });
  }

  const ct = downloadRes.headers.get('content-type') ?? '';
  if (!ct.includes('application/pdf')) {
    return NextResponse.json({ error: 'Unexpected response from report API.' }, { status: 502 });
  }

  return new Response(downloadRes.body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline',
    },
  });
}
