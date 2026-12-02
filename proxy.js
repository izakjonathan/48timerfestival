import { NextResponse } from 'next/server';
import { editorChallenge } from './lib/editor-access.js';

export function proxy(request) {
  return editorChallenge(request) ?? NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
