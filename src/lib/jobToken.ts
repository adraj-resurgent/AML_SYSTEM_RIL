// HMAC-signs a (job_id, user_id) pair so report status/download routes can
// verify the requesting user actually owns the async report job.
import { createHmac, timingSafeEqual } from 'crypto';

// job_id from the upstream report APIs is a short hex string; accept only safe chars.
export const JOB_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function signJobToken(jobId: string, userId: string | number): string {
  const mac = createHmac('sha256', process.env.JWT_SECRET!)
    .update(`${jobId}:${userId}`)
    .digest('base64url');
  return `${jobId}.${mac}`;
}

export function verifyJobToken(
  token: string,
  userId: string | number,
): string | null {
  const dot = token.indexOf('.');
  if (dot < 1) return null;
  const jobId    = token.slice(0, dot);
  const provided = token.slice(dot + 1);
  if (!JOB_ID_RE.test(jobId)) return null;
  const expected = createHmac('sha256', process.env.JWT_SECRET!)
    .update(`${jobId}:${userId}`)
    .digest('base64url');
  try {
    if (!timingSafeEqual(Buffer.from(provided), Buffer.from(expected))) return null;
  } catch {
    return null; // length mismatch → not equal
  }
  return jobId;
}
