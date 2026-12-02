import { submitToSheet } from '../../../lib/sheet-submission.js';
import { normalizeVolunteer } from '../../../lib/volunteer.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(request) {
  return submitToSheet(request, normalizeVolunteer, 'volunteer');
}
