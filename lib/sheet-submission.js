import { createHmac } from 'node:crypto';
import { registrationConfig } from './registration.js';
import { BodyTooLargeError, mediaType, noStoreJson, readBody, sameOrigin } from './http.js';

export async function submitToSheet(request, normalize, kind) {
  const config = registrationConfig();
  if (!config) return noStoreJson({ error: 'not_configured' }, 503);
  if (!sameOrigin(request, { optional: true })) return noStoreJson({ error: 'invalid_origin' }, 403);
  if (mediaType(request) !== 'application/json') return noStoreJson({ error: 'invalid_request' }, 415);

  let input;
  try {
    input = JSON.parse((await readBody(request, 20000)).toString('utf8'));
  } catch (error) {
    return noStoreJson({ error: 'invalid_request' }, error instanceof BodyTooLargeError ? 413 : 400);
  }
  const values = normalize(input);
  if (!values) return noStoreJson({ error: 'invalid_fields' }, 400);

  const ip = request.headers.get('x-vercel-forwarded-for') ??
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const rateKey = createHmac('sha256', config.secret).update(ip).digest('hex');
  const submission = kind === 'volunteer' ? { kind, volunteer: values } : { registration: values };
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: config.secret, rateKey, ...submission }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return noStoreJson({ error: 'unavailable' }, 502);
    const receipt = await response.json();
    if (receipt?.error === 'rate_limit') return noStoreJson({ error: 'rate_limit' }, 429);
    if (receipt?.ok !== true) return noStoreJson({ error: 'unavailable' }, 502);
    return noStoreJson(kind === 'volunteer' ? { ok: true } : { ok: true, receiptSent: receipt.receiptSent === true });
  } catch {
    return noStoreJson({ error: 'unavailable' }, 502);
  }
}
