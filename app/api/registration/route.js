import { normalizeRegistration } from '../../../lib/registration.js';
import { submitToSheet } from '../../../lib/sheet-submission.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(request) {
  return submitToSheet(request, normalizeRegistration, 'registration');
}
