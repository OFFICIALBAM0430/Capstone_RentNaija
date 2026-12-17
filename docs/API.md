# RentNaija API Documentation

> **Implementation reference:** This document describes routes and validation rules currently present in the backend repository. Where a response shape or rule is not specified here, consult the linked controller/service implementation rather than assuming behaviour. Keep this document in sync with code changes.

## 1. API Overview

- Production base URL: `https://capstone-rentnaija.onrender.com`
- API prefix: `/api/v1`
- Health check: `GET /api/health`
- Content type for JSON requests: `application/json`
- Authentication: JWT bearer token on protected endpoints.

Example authorization header:

```http
Authorization: Bearer <JWT>
```

The application applies a rate limit of 100 requests per 15-minute window to `/api`. The health endpoint is `/api/health`; versioned routes are mounted at `/api/v1`.

## 2. Roles

The route middleware uses these roles:

- `seeker`
- `landlord`
- `agent`
- `admin`

Some lister operations also require a verified account, an approved lister profile, or ownership/agent authorization. A role alone does not override those service-level checks.

## 3. Response and Error Conventions

Controllers use a shared `ApiResponse` helper. A typical success response has this form:

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Request completed successfully.",
  "data": {}
}
```

The actual `data` value depends on the endpoint and may be an object, array, or paginated result.

Validation and application errors are handled by shared error middleware. Common HTTP outcomes include:

- `200` — successful retrieval or update
- `201` — resource created
- `400` — malformed or invalid upload/request
- `401` — authentication required or invalid session/token
- `403` — authenticated user is not permitted
- `404` — resource not found
- `409` — conflicting/duplicate operation
- `422` — validation or business-rule rejection
- `429` — API rate limit exceeded
- `5xx` — unexpected server or upstream failure

Exact status and message depend on the route's controller, service and middleware.

## 4. Endpoint Catalogue

All paths below are relative to `/api/v1`.

### 4.1 Health

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public; outside version prefix | Health status and server timestamp |

### 4.2 Authentication — `/auth`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a user |
| POST | `/auth/login` | Public | Authenticate user |
| POST | `/auth/logout` | Authenticated | End current authenticated session/token |
| POST | `/auth/forgot-password` | Public; rate limited | Request a password-reset email; response does not disclose whether the email is registered |
| POST | `/auth/reset-password` | Public; rate limited | Set a new password using a single-use reset token |

**Registration body**

| Field | Type | Requirement / rule |
|---|---|---|
| `first_name` | string | Required, 2–120 characters |
| `last_name` | string | Required, 2–120 characters |
| `email` | string | Required, valid email, normalized to lowercase |
| `phone` | string | Required, 7–25 characters |
| `password` | string | Required, 8–128 characters; must contain a letter and a number |
| `role` | string | Optional; `seeker`, `landlord` or `agent`; defaults to `seeker` |

**Login body**

```json
{
  "email": "user@example.com",
  "password": "your-password"
}
```

The login controller returns the authentication service result. Use the token field returned by the live API as the bearer token; do not assume token naming without checking that response.

**Forgot password body**

```json
{ "email": "user@example.com" }
```

Returns HTTP 200 with the same generic message whether or not the account exists:
`If an account exists for that email, a password reset link has been sent.`

**Reset password body**

```json
{
  "token": "64-character-reset-token-from-email",
  "new_password": "NewSecurePass123"
}
```

The reset token is single-use, expires after 30 minutes, and is stored only as a SHA-256 hash. A successful reset revokes all existing login sessions. The new password follows the registration rule: 8–128 characters with at least one letter and one number. Invalid, expired or already-used tokens return HTTP 400. Both endpoints have additional route-level rate limits.

**Brevo configuration**

Configure `BREVO_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME` and `FRONTEND_URL` in the backend environment. The sender address must be registered/verified in Brevo. The frontend must provide a `/reset-password` page that reads the `token` query parameter and submits it with `new_password` to `POST /api/v1/auth/reset-password`. The API can return the generic forgot-password response while email delivery is unavailable; verify Brevo configuration and delivery before production use.

### 4.3 Users — `/users`

All routes in this group require authentication.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/users/me` | Authenticated | Retrieve current user's profile |
| PATCH | `/users/me` | Authenticated | Update current user's profile |
| POST | `/users/me/lister-profile` | Authenticated | Create lister profile |
| GET | `/users/me/lister-profile` | Authenticated | Retrieve own lister profile |
| PATCH | `/users/me/lister-profile` | Authenticated | Update own lister profile |
| POST | `/users/me/verification` | Authenticated | Submit verification information |
| GET | `/users/me/verification` | Authenticated | Retrieve verification status |
| POST | `/users/me/verification/document` | Authenticated; multipart upload | Upload identity/verification document |
| POST | `/users/blocks` | Authenticated | Block another user |
| GET | `/users/blocks` | Authenticated | List users blocked by current user |
| DELETE | `/users/blocks/:userId` | Authenticated | Unblock a user |

**Profile update body**

Supported fields: `first_name`, `last_name`, `phone`. At least one field is required.

**Lister profile body**

| Field | Type | Requirement / rule |
|---|---|---|
| `display_name` | string | Required, 2–150 characters |
| `lister_type` | string | Required: `landlord` or `authorised_agent` |
| `business_name` | string | Optional |
| `bio` | string | Optional, maximum 2,000 characters; plain text only |
| `contact_phone` | string | Required; Nigerian mobile format beginning 070, 080, 081, 090 or 091, or +234 equivalent |
| `contact_email` | string | Required valid email |
| `business_address` | string | Optional |

**Verification submission body**

- `identity_document_type`: required; one of `national_id`, `passport`, `drivers_license`, `voters_card`, `professional_id`, `work_id`, `other`.
- `identity_evidence_reference`: required string, 5–255 characters.
- `identity_evidence_format`: required; `jpg`, `jpeg`, `png` or `pdf`.
- `authority_document_type`: optional; `ownership_deed`, `authorisation_letter`, `utility_bill`, `cac_certificate` or `other`.
- `authority_evidence_reference`, `authority_evidence_format`, `submission_notes`: optional as accepted by the validator.

**Block user body**

```json
{ "blocked_user_id": "UUID" }
```

### 4.4 Lister Profiles — `/lister-profiles`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/lister-profiles/:id` | Public | Retrieve public lister profile |

### 4.5 Properties — `/properties`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/properties` | Public | Browse/search available approved listings |
| GET | `/properties/mine` | Authenticated | Retrieve listings owned or authorised for current user |
| GET | `/properties/:id` | Public | Retrieve property details |
| POST | `/properties` | Authenticated; verified landlord/agent business rule | Create property as draft |
| PATCH | `/properties/:id` | Authenticated; owner/authorised agent and verified publisher | Update property |
| PATCH | `/properties/:id/status` | Authenticated; owner/authorised agent and verified publisher | Change listing status |
| DELETE | `/properties/:id` | Authenticated; owner/authorised agent and verified publisher | Deactivate listing |
| POST | `/properties/:id/images` | Authenticated; property manager | Upload property photos |
| DELETE | `/properties/:id/images/:imageId` | Authenticated; property manager | Delete property photo |
| POST | `/properties/:id/agents/:agentId/authorization` | Authenticated; property owner rules apply | Authorise agent for property |
| DELETE | `/properties/:id/agents/:agentId/authorization` | Authenticated; property owner rules apply | Revoke agent authorisation |

**Property creation body**

Required fields:

- `title`: 5–150 characters
- `description`: 20–5,000 characters
- `property_type`: 2–80 characters
- `state`: 2–100 characters
- `lga`: 2–100 characters
- `area`: 2–150 characters
- `rent_amount`: positive number
- `rent_period`: 3–30 characters

Optional fields:

- `address`
- `bedrooms` and `bathrooms` (integers 0–50)
- `amenities` (array of strings, maximum 30)
- `extra_fees` (array of objects with `name`, optional `amount` and `description`; maximum 30)

New property listings are created with status `draft`.

**Property search query parameters**

| Parameter | Meaning |
|---|---|
| `state`, `city`, `lga`, `area`, `neighbourhood` | Combine state, city/area, LGA and neighbourhood location filters |
| `property_type` | Property category/type, e.g. self contain, mini flat, flat, house, duplex or bungalow; matched against stored listing type |
| `min_rent`, `max_rent`, `rent_period` | Inclusive base-rent range. Supply `rent_period` with either rent bound so annual and monthly prices are not mixed |
| `rent_period` | Match the listing payment period |
| `bedrooms`, `min_bedrooms`, `max_bedrooms` | Minimum bedroom count or inclusive range; use `min_bedrooms=6` for 6+ |
| `bathrooms`, `toilets`, `parking_spaces` | Minimum counts |
| `furnishing_status` | `furnished`, `semi_furnished` or `unfurnished` |
| `is_serviced`, `is_shared` | Boolean property attributes |
| `min_plot_size`, `max_plot_size`, `plot_size_unit` | Plot-size range in `sqm`, `acres` or `hectares`; stored and compared in square metres |
| `amenities` | One amenity or an array; all supplied values must be present |
| `keyword` | Search title, description, area and neighbourhood |
| `reference` | Partial property-reference match |
| `date_added` | `today`, `week` or `month`, based on publication date |
| `sort` | `newest` (default), `oldest`, `price_asc` or `price_desc` |
| `page` | Page number; defaults to 1 |
| `limit` | Page size; defaults to 20, maximum 50 |

Filters can be combined in one request. Minimum values cannot exceed their corresponding maximum values. Rent-range filtering and price sorting require `rent_period` so monthly and annual rents are never compared as if they were equivalent. Price sorting compares the stored base rent, not the move-in total. Public listing results are restricted to available, unexpired listings with a recorded availability confirmation, approved lister profiles and verified active users.

**Public property card/detail data**

Browse and detail responses expose the structured listing fields where supplied: title, property type, state/city/LGA/area/neighbourhood, base rent and period, bedrooms, bathrooms, toilets, parking spaces, furnishing/serviced/shared attributes, plot size, amenities, property reference, publication/update timestamps, availability confirmation/expiry, status, advertiser profile summary, image gallery and photo count. Video support is not part of this API.

**Move-in cost calculation**

The response includes `move_in_cost` with rent, itemised fees, currency and `total_status`. A fee marked not applicable is excluded. The total is returned only when every applicable fee has a confirmed amount; otherwise `total_amount` is `null` and `total_status` is `unconfirmed`. Percentage fees are calculated against the listing's base rent. This avoids presenting an incomplete estimate as a confirmed amount due.

**Property editing (US-008)**

`PATCH /properties/:id`

Updates only supplied fields. At least one supported field is required; unknown fields are rejected. All fields below are optional in an update request.

| Field | Joi validation |
|---|---|
| `title` | String, trimmed, 5–150 characters |
| `description` | String, trimmed, 20–5,000 characters |
| `property_type` | String, trimmed, 2–80 characters |
| `state` | String, trimmed, 2–100 characters |
| `city` | String, trimmed, 2–120 characters, or null |
| `lga` | String, trimmed, 2–100 characters |
| `area` | String, trimmed, 2–150 characters |
| `address` | String, max 255 characters; empty string or null allowed |
| `neighbourhood` | String, max 150 characters; empty string or null allowed |
| `rent_amount` | Positive number |
| `rent_period` | String, trimmed, 3–30 characters |
| `bedrooms`, `bathrooms` | Integers, 0–50 |
| `toilets` | Integer, 0–50 |
| `parking_spaces` | Integer, 0–100 |
| `furnishing_status` | `furnished`, `semi_furnished`, `unfurnished`, or null |
| `is_serviced`, `is_shared` | Boolean |
| `plot_size_sqm` | Positive number or null |
| `plot_size` | Positive number or null; converted to square metres |
| `plot_size_unit` | `sqm`, `acres`, or `hectares` |
| `amenities` | Array of strings; maximum 30 items, each max 80 characters |
| `extra_fees` | Array of fee objects; maximum 30 items (rules below) |

Example:

```json
{
  "title": "Updated 3-Bedroom Apartment",
  "description": "A spacious apartment with modern fittings and secure parking.",
  "property_type": "Apartment",
  "state": "Lagos",
  "city": "Lagos",
  "lga": "Ikeja",
  "area": "Ikeja GRA",
  "address": "Example Street, Ikeja",
  "rent_amount": 3500000,
  "rent_period": "yearly",
  "bedrooms": 3,
  "bathrooms": 3,
  "toilets": 4,
  "parking_spaces": 2,
  "furnishing_status": "semi_furnished",
  "is_serviced": false,
  "is_shared": false,
  "amenities": ["fitted kitchen", "security", "parking"],
  "extra_fees": [
    {
      "name": "Agency fee",
      "applicability": "applicable",
      "amount_type": "percentage",
      "amount": 10,
      "amount_confirmed": true,
      "description": "Agency fee"
    }
  ]
}
```

Each `extra_fees` item requires a unique `name` (2–100 characters). Names are unique case-insensitively within the submitted array. `applicability` may be `applicable`, `not_applicable`, or `unknown`; `amount_type` may be `fixed` or `percentage` and defaults to `fixed`; `amount` is a non-negative number or null; `amount_confirmed` is boolean and defaults to false; `description` is optional, max 300 characters, and may be empty or null. The backend only treats an amount as confirmed when `amount_confirmed: true` and an amount is supplied.

The update route returns HTTP 200 with message `Property listing updated successfully.` and the updated property in `data`.

**Listing status management**

`PATCH /properties/:id/status`

Request body:

```json
{ "status": "available" }
```

Allowed status values: `draft`, `available`, `unavailable`, `rented`, `deactivated`.

Allowed transitions enforced by the service:

| Current status | Permitted next statuses |
|---|---|
| `draft` | `available`, `unavailable`, `deactivated` |
| `available` | `unavailable`, `rented`, `deactivated` |
| `unavailable` | `available`, `rented`, `deactivated` |
| `rented` | `available`, `unavailable`, `deactivated` |
| `deactivated` | No transitions |

The requested status must be one of the allowed values. The acting user must be a verified landlord or agent and must own the property or have active property-specific authorization. Moving a listing to `available` additionally requires the acting user's lister profile to be approved. An invalid transition returns HTTP 422. Each successful transition is recorded in `property_status_history`; when changing to `available`, `published_at` is set if it was previously null. The controller returns HTTP 200 with message `Property listing status updated.` and the updated property.

**Agent authorization for one property**

`POST /properties/:id/agents/:agentId/authorization`

No request body is required. Supply the property UUID and agent UUID as route parameters.

Only the verified landlord who owns the specified property can grant authorization. The target user must exist, be active, have role `agent`, have `verification_status: verified`, and have an approved lister profile whose `lister_type` is `authorised_agent`. The authorization applies only to that property. Repeating the grant reactivates an existing authorization row for the same property-agent pair.

Success: HTTP 200, message `Agent authorised to manage this property.`, and the authorization record in `data`.

Revoke access with `DELETE /properties/:id/agents/:agentId/authorization`; no request body is required. Only the verified owning landlord can revoke an active authorization. Revocation sets `revoked_at`; it does not delete the authorization row.

**Property photo deletion**

`DELETE /properties/:id/images/:imageId`

No request body is required. Both route parameters must be UUIDs. The authenticated user must be a verified property owner or an agent with active authorization for that property. The image must belong to the specified property.

Success: HTTP 200:

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Property photo deleted successfully.",
  "data": {
    "id": "IMAGE_UUID"
  }
}
```

If the image is not found under the specified property, the API returns 404. The database image record is deleted before Cloudinary cleanup is attempted. If Cloudinary deletion fails, the API still returns success; the remote asset may require separate cleanup.

### 4.6 Seeker Requests — `/seeker-requests`

All routes require authentication.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/seeker-requests` | Seeker | Publish accommodation request |
| GET | `/seeker-requests/mine` | Seeker | List own requests |
| GET | `/seeker-requests` | Landlord, agent or admin; lister approval rules apply to listers | Browse seeker requests |
| GET | `/seeker-requests/:id` | Seeker, landlord, agent or admin; visibility rules apply | Retrieve request details |
| PATCH | `/seeker-requests/:id` | Seeker | Update own request |
| PATCH | `/seeker-requests/:id/status` | Seeker | Change own request status |

**Create request body**

| Field | Rule |
|---|---|
| `property_type` | Required string |
| `state` | Required string |
| `lga` | Required string |
| `max_budget` | Required positive number |
| `description` | Required, 10–3,000 characters |
| `min_budget` | Optional, cannot exceed max budget |
| `area` | Optional |
| `bedrooms`, `bathrooms` | Optional integers 0–50 |
| `move_in_date` | Optional ISO date in the future |

Browse filters include `state`, `lga`, `area`, `property_type`, `min_budget`, `max_budget`, `bedrooms`, `bathrooms`, `status`, `page` and `limit`. Pagination defaults to page 1 and limit 20; maximum limit is 50.

The browse service returns open requests and applies lister approval checks for landlord/agent access. Public-facing lister views omit the seeker's internal user ID. An empty result is represented by an empty requests array and zero-result pagination.

Request status values: `open`, `closed`.

### 4.7 Enquiries — `/enquiries`

All routes require authentication.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/enquiries` | Seeker | Send property enquiry |
| GET | `/enquiries/mine` | Seeker, landlord or agent | Retrieve enquiries relevant to current user |
| PATCH | `/enquiries/:id` | Seeker, landlord or agent; service rules apply | Update enquiry / lister response |

**Create enquiry body**

```json
{
  "property_id": "UUID",
  "message": "I would like to arrange an inspection of this property.",
  "phone": "08012345678",
  "email": "seeker@example.com"
}
```

`property_id` and `message` are required. Message length is 10–3,000 characters. Phone and email are optional.

The update validator accepts `lister_response` (2–3,000 characters). Service-level rules determine which participant may perform an update. Enquiry creation and lister response are blocked when either participant has blocked the other.

### 4.8 Property Reports — `/reports`

All routes require authentication.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/reports` | Authenticated user | Report a property listing |
| GET | `/reports/mine` | Authenticated user | Retrieve own submitted reports |

**Create report body**

```json
{
  "property_id": "UUID",
  "reason": "incorrect_information",
  "description": "The listing details do not match the information provided."
}
```

Allowed reasons:

- `fake_listing`
- `incorrect_information`
- `duplicate_listing`
- `unavailable_property`
- `suspicious_contact`
- `other`

Description is required (10–3,000 characters). The service prevents reporting one's own listing and rejects a duplicate open report by the same reporter for the same listing. A report does not automatically establish fraud or deactivate a listing.

### 4.9 Administration — `/admin`

Every route in this group requires authentication and the `admin` role.

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/verification-requests` | List verification requests |
| GET | `/admin/verification-requests/:id` | Retrieve verification request |
| GET | `/admin/verification-requests/:id/documents/:purpose` | Retrieve verification document |
| PATCH | `/admin/verification-requests/:id` | Review verification request |
| PATCH | `/admin/users/:userId/verify` | Verify user account |
| GET | `/admin/lister-profiles` | List lister profiles for review |
| PATCH | `/admin/lister-profiles/:id` | Approve or reject lister profile |
| GET | `/admin/reports` | List property reports |
| GET | `/admin/reports/:id` | Retrieve report and linked property details |
| PATCH | `/admin/reports/:id` | Record report review outcome |

**Report queue filters**

- `status`: `pending`, `reviewing`, `resolved`, `dismissed`
- `reason`: one of the report reasons listed above
- `page`: defaults to 1
- `limit`: defaults to 20, maximum 50

**Report review body**

```json
{
  "status": "reviewing",
  "admin_notes": "Review in progress."
}
```

Allowed review statuses: `reviewing`, `resolved`, `dismissed`. `admin_notes` is optional. The service records the reviewing administrator and review timestamp. Closed reports cannot be changed again through the review service.

**Lister profile review body**

```json
{
  "approval_status": "approved",
  "review_notes": "Verification documents reviewed."
}
```

Allowed `approval_status` values: `approved`, `rejected`.

## 5. Frontend Integration Notes

1. Use the API base URL and version prefix consistently.
2. Store and send the authentication token according to the frontend's security design; never expose secrets.
3. Handle `401` by requiring authentication again and `403` as a permission/approval restriction.
4. Use server-provided pagination metadata rather than assuming a fixed result count.
5. Render listing `status`, `created_at` and `updated_at`; availability is the status recorded by the lister, not an independent guarantee.
6. For image uploads, use multipart form data with the exact field name `images`.
7. Do not expose seeker-only information in lister views or admin-only operations to other roles.
8. Treat property reports as review submissions, not confirmed fraud findings.
9. Respect block restrictions and display a clear, non-sensitive error when contact is unavailable.

## 6. Verification and Documentation Scope

The endpoint catalogue is based on the current route registrations and Joi validators. Automated backend tests have passed in the latest recorded CI run, and the Render service was live at the last deployment check. Production authentication and full end-to-end testing have not been completed for every endpoint.

This document does not claim that every endpoint has been independently exercised in production. Before frontend release, verify each integration against the deployed API using test accounts for the relevant roles and record any response-shape differences.

## 7. Source of Truth

When implementation and this document differ, the current backend code is authoritative. Update this document whenever routes, validation rules, role checks, response formats or business rules change.

## Admin duplicate-photo review (US-020)

All endpoints below require a valid administrator Bearer token. Similarity results are advisory only; they are not proof of fraud and do not automatically reject, hide, or deactivate a listing.

### List duplicate-photo review records

`GET /api/v1/admin/duplicate-photo-flags`

Optional query parameters:
- `detection_status`: `pending`, `completed`, or `failed`
- `review_status`: `pending`, `confirmed_duplicate`, `not_duplicate`, or `action_taken`
- `page`: positive integer (default 1)
- `limit`: integer from 1 to 50 (default 20)

Returns the uploaded image, property reference/title, detection/review status, and number of matched images.

### Get a duplicate-photo review record

`GET /api/v1/admin/duplicate-photo-flags/:id`

Returns the uploaded image, property details, and matching images ordered by ascending Hamming distance. Each match includes `hamming_distance` (0–64), `classification`, and a derived `similarity_indicator` calculated as `(64 - hamming_distance) / 64`. This indicator is not a probability. The response includes `advisory_only: true`.

### Record an administrator's review decision

`PATCH /api/v1/admin/duplicate-photo-flags/:id`

Request body:

```json
{
  "review_status": "confirmed_duplicate",
  "admin_notes": "The photos appear to show the same property image."
}
```

Allowed `review_status` values:
- `confirmed_duplicate`: administrator considers the images duplicates
- `not_duplicate`: administrator considers the match a false positive
- `action_taken`: administrator reviewed the result and recorded that an action was taken separately

`admin_notes` is optional plain text (maximum 3,000 characters). Only completed detection records can be reviewed. The API records the administrator and review timestamp. These endpoints do not automatically change property or image publication status.

### Detection integration status

The backend calls the configured FastAPI service at `POST {DUPLICATE_DETECTION_URL}/search-duplicates` using multipart field `image` and the `x-api-key` header. The uploaded file's multipart filename is the RentNaija `property_images.id` UUID plus its image extension; this preserves the existing one-field request contract while allowing the AI/ML service to associate stored hashes with RentNaija records. The service is expected to return `success: true` and a `matches` array whose entries contain `image_id`, integer `hamming_distance` (0–22), and optional `classification`. The backend resolves matching IDs to Cloudinary URLs and property details from PostgreSQL. Results are limited to the first 10 matches. Configure `DUPLICATE_DETECTION_URL`, `DUPLICATE_DETECTION_API_KEY`, and optional `DUPLICATE_DETECTION_TIMEOUT_MS` in the backend environment. If the service is unavailable or returns an invalid response, the uploaded image remains saved and its detection record is marked failed; image upload is not rejected. Existing-image hash indexing and the AI service's persistent ID-to-hash mapping must be maintained by the AI/ML service.


## Terms and Conditions — /terms

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/terms/current` | Public | Retrieve current terms, version and draft/published status |
| GET | `/terms/acceptance` | Authenticated | Retrieve the current user's acceptance status |
| POST | `/terms/acceptance` | Authenticated | Record explicit acceptance of the current version |

Acceptance request:

```json
{
  "terms_version": "1.0.0-draft",
  "accepted": true
}
```

The authenticated user's ID is taken from the verified session, not the request body. The backend records a server-generated timestamp, version, acceptance method, IP address and user-agent. A unique user/version constraint makes repeated submissions idempotent. The API rejects requests unless `accepted` is exactly `true` and the submitted version matches the current version.

**Important:** Version `1.0.0-draft` and its returned copy are provisional placeholders, not approved legal wording. Replace the content, version and effective date after Product/Legal approval. Global route enforcement is not enabled in this delivery; the frontend must first integrate the consent flow and existing-user prompt. See `docs/terms-and-conditions-requirements.md` for cross-team requirements and rollout criteria.
