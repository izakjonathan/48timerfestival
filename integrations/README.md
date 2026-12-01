# Connect event registration to 48timers
The registration form continues to use its existing Google Forms destination until both Vercel environment variables below are configured. Once active, the native website form writes to the new **Registrations** tab in the existing **48timers** workbook. Existing sheets and data are preserved.

## Google Apps Script (once)
1. Open the existing 48timers spreadsheet as its owner.
2. Select **Extensions → Apps Script**. Replace the starter Code.gs code with the contents of [48timers-registration.gs](48timers-registration.gs), save, select **setupRegistration** and click **Run**. Authorize the requested Sheet and optional email-receipt permissions. The function creates the Registrations tab and a private script property.
3. Select **Project Settings → Script properties** and copy the generated `FESTIVAL_REGISTRATION_SECRET` value. Keep it private.
4. Select **Deploy → New deployment → Web app**. Choose **Execute as: Me** and **Who has access: Anyone**. Deploy and copy the web app URL ending in `/exec`. The app is callable anonymously but rejects all writes without the private secret.

## Vercel
In the 48timerfestival-nextjs project's Settings → Environment Variables, set these for **Production**:
- `FESTIVAL_REGISTRATION_URL`: the deployed web app /exec URL.
- `FESTIVAL_REGISTRATION_SECRET`: the matching private Script Properties value.

Save and redeploy. Do not put either the secret or its value in browser code or a repository. The website sends validated registrations to the server API, which authenticates itself to the script. A registration is only confirmed after a row has been saved. Retry uses a stable submission ID, and optional email copies have a separate status.

## Verification
Submit a clearly labelled synthetic test event via the live registration page after connecting, confirm one row in the Registrations tab and assess email delivery if opted in. Do not submit a real event as a test.

## Volunteer applications
The same deployed script supports the native volunteer form at `/api/volunteer-form` (kind `volunteer`). It creates the **Volunteers** tab on the first successful submission. The tab records submission ID, received time, name, email, phone, selected teams, message, language, source page and review status. Existing event registrations are unchanged. Use **Deploy → Manage deployments → Edit → New version** to update the existing web app without changing its URL or secret. Both forms use the existing server-only environment variables. No volunteer information is exposed through the public editor or a public read endpoint.
