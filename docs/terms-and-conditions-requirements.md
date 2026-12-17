# RentNaija — Terms and Conditions Product Requirement

Status: Technical foundation added. Legal wording and mandatory enforcement activation remain pending Product approval.

## Product requirement
RentNaija must display the current Terms and Conditions in a readable, accessible form and record affirmative, versioned acceptance. When the published version changes, users must review and accept the new version before the updated agreement is enforced.

The current API copy is explicitly marked DRAFT (version 1.0.0-draft). It is provisional, not a final legal agreement, and must be replaced after Product/Legal approval.

## UI/UX and frontend
- Provide a persistent Terms and Conditions link in the app footer and relevant registration/account screens.
- Present the complete current terms with a clear title, version and effective date.
- Use an unchecked consent control; never preselect acceptance.
- Require an affirmative user action and send accepted=true with the exact displayed terms_version.
- Confirm successful recording and provide a way for authenticated users to review their acceptance status.
- On version mismatch, reload the current terms and ask the user to review them again.
- Never represent draft wording as legally effective.

## Backend API (implemented)
- GET /api/v1/terms/current — public current terms payload.
- GET /api/v1/terms/acceptance — authenticated user's current-version acceptance status.
- POST /api/v1/terms/acceptance — authenticated explicit acceptance.

Request body:
{
  "terms_version": "1.0.0-draft",
  "accepted": true
}

The backend derives user ID from the authenticated session and records the version, server-generated timestamp, acceptance method, request IP and user-agent. A unique constraint prevents duplicate records for the same user/version. Missing affirmative acceptance and stale versions are rejected.

## Cybersecurity and privacy
- Authenticate acceptance writes; never trust a client-supplied user ID.
- Generate acceptance timestamps on the server.
- Validate the exact current version and require accepted=true.
- Keep records append-only at application level; ordinary users have no update/delete endpoint.
- Restrict status reads to the authenticated user's own record.
- Treat IP address and user-agent as audit metadata subject to the platform's retention/privacy policy.
- Never log passwords, bearer tokens or sensitive headers; use HTTPS in production.

## Rollout and enforcement
This delivery records acceptance and exposes status. Global blocking of existing authenticated routes is intentionally not enabled until the frontend integrates the consent flow and existing users can be prompted safely. After approval and frontend integration:
1. Publish the approved wording, version and effective date.
2. Replace the provisional terms payload.
3. Enable acceptance gating at the agreed authentication/session boundary.
4. Prompt existing users who have not accepted the current version.
5. Verify registration, login, version-change and revoked-session behaviour end to end.

## Visual design reference
Use the approved RentNaija design system:
- Deep green #07584F
- Gold #C6AC58
- Off-white #F8F7F2
- Text #1F2937
- Inter, system-ui, sans-serif
- Use the exact approved RentNaija app icon PNG supplied by Product. Do not redraw, recolour or convert it.

## Acceptance criteria
- Current terms can be retrieved without authentication.
- A user can retrieve only their own current-version acceptance status.
- Acceptance requires a valid authenticated session, exact current version and accepted=true.
- Authenticated user ID and server timestamp are recorded.
- Repeated submissions do not create duplicate user/version records.
- Stale versions and false/missing acceptance are rejected.
- UI never prechecks consent and clearly identifies the version.
- Draft wording remains visibly marked as draft until approved.
