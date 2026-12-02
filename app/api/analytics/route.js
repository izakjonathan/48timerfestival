import { increment, lastWeek, validPath } from '../../../lib/analytics.js';
import { editorChallenge } from '../../../lib/editor-access.js';
import { BodyTooLargeError, mediaType, noStoreJson, readBody, sameOrigin } from '../../../lib/http.js';

export async function GET(request) {
  const challenge = editorChallenge(request);
  if (challenge) return challenge;
  try {
    return noStoreJson(await lastWeek());
  } catch {
    return noStoreJson({ error: 'Analytics unavailable' }, 503);
  }
}

export async function POST(request) {
  if (!sameOrigin(request, { compareHost: true })) return new Response(null, { status: 403 });
  if (request.headers.get('dnt') === '1' || request.headers.get('sec-gpc') === '1') return new Response(null, { status: 204 });
  if (mediaType(request) !== 'application/json') return new Response(null, { status: 415 });

  let report;
  try {
    report = JSON.parse((await readBody(request, 350)).toString('utf8'));
  } catch (error) {
    return new Response(null, { status: error instanceof BodyTooLargeError ? 413 : 400 });
  }
  if (!validPath(report?.path)) return new Response(null, { status: 400 });
  try {
    await increment(report.path);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
