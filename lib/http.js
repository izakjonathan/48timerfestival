export function noStoreJson(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function mediaType(request) {
  return request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
}

export function sameOrigin(request, { optional = false, compareHost = false } = {}) {
  const origin = request.headers.get('origin');
  if (origin === null) return optional;
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) return false;
    return compareHost ? url.host === request.headers.get('host') : origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export class BodyTooLargeError extends Error {}

export async function readBody(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) throw new BodyTooLargeError();
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        throw new BodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}
