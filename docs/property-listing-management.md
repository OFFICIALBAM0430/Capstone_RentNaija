# Property Listing Management (US-008)

**Implementation reference:** This document reflects the routes, Joi validation and service rules currently implemented on `main`.

Base URL: `https://capstone-rentnaija.onrender.com/api/v1`

All endpoints in this document require:

```http
Authorization: Bearer <JWT>
```

All route parameters `:id`, `:agentId`, and `:imageId` are UUIDs.

## 1. Edit a property

**PATCH** `/properties/:id`

Content-Type: `application/json`

The update body is a partial property object: send only fields being changed. At least one supported field is required. Unknown fields are rejected by Joi.

| Field | Validation |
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
| `extra_fees` | Array of fee objects; maximum 30 items |

Example request:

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

### Extra-fee validation

Each fee requires a unique `name` (2–100 characters); uniqueness is case-insensitive within the submitted array.

- `applicability`: `applicable`, `not_applicable`, or `unknown`.
- `amount_type`: `fixed` or `percentage`; defaults to `fixed`.
- `amount`: non-negative number or null.
- `amount_confirmed`: boolean; defaults to false.
- `description`: optional, max 300 characters; empty string or null allowed.

The backend considers an amount confirmed only when `amount_confirmed: true` and an amount is supplied.

The acting user must be a verified landlord or agent and must own the property or have an active property-specific authorization from its owner. Success returns HTTP 200, message `Property listing updated successfully.`, and the updated property in `data`.

## 2. Listing status

**PATCH** `/properties/:id/status`

Request body:

```json
{
  "status": "available"
}
```

Allowed values: `draft`, `available`, `unavailable`, `rented`, `deactivated`.

The service enforces these transitions:

| Current status | Permitted next statuses |
|---|---|
| `draft` | `available`, `unavailable`, `deactivated` |
| `available` | `unavailable`, `rented`, `deactivated` |
| `unavailable` | `available`, `rented`, `deactivated` |
| `rented` | `available`, `unavailable`, `deactivated` |
| `deactivated` | No transitions |

Additional rules:

1. The acting user must be a verified landlord or agent.
2. The user must own the property or have active property-specific authorization.
3. Moving a listing to `available` requires the acting user's lister profile to be approved.
4. An invalid transition is rejected with HTTP 422.
5. Successful transitions are recorded in `property_status_history`.
6. When a listing becomes `available`, `published_at` is set if it was previously null.

Success returns HTTP 200, message `Property listing status updated.`, and the updated property in `data`.

## 3. Authorise an agent for a property

**POST** `/properties/:id/agents/:agentId/authorization`

No request body is required. Supply the property UUID and agent UUID in the URL.

Only the verified landlord who owns the property can grant authorization. The selected agent must:

- Exist and have an active account.
- Have role `agent`.
- Have `verification_status: verified`.
- Have an approved lister profile with `lister_type: authorised_agent`.

The grant is limited to the specified property; it does not grant access to the landlord's other listings. Repeating the grant reactivates an existing authorization for the same property-agent pair.

Success returns HTTP 200, message `Agent authorised to manage this property.`, and the authorization record in `data`.

### Revoke agent authorization

**DELETE** `/properties/:id/agents/:agentId/authorization`

No request body is required. Only the verified owning landlord can revoke an active authorization. Revocation sets `revoked_at`; it does not delete the authorization row. After revocation, the agent can no longer manage that property or its photos.

## 4. Delete a property photo

**DELETE** `/properties/:id/images/:imageId`

No request body is required. Both route parameters must be UUIDs.

The user must be a verified property owner or an agent with active authorization for the property. The image ID must belong to the specified property.

Successful response (HTTP 200):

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

If the image does not exist under that property, the API returns 404.

**Cloudinary cleanup detail:** The database image record is deleted before Cloudinary cleanup is attempted. If Cloudinary deletion fails, the endpoint still returns success; the remote asset may require separate cleanup.

## 5. Property management permissions

- A verified landlord can manage their own listings.
- A verified agent can manage a listing only while the owning landlord's property-specific authorization is active.
- An agent authorization does not apply to other properties.
- A seeker, another landlord, an unapproved agent, or an agent without an active grant cannot manage the listing.
- `GET /properties/mine` returns the authenticated landlord's own listings or, for an agent, listings for which the agent has active authorizations.
- `DELETE /properties/:id` deactivates a listing by setting status to `deactivated`; it does not physically delete the property row.

## 6. Related photo upload endpoint

**POST** `/properties/:id/images`

Upload one or more photos as multipart form data using the field name `images`. The upload middleware accepts JPEG, PNG and WebP, up to 10 images per request and 5 MB per image. The service uploads assets to Cloudinary and stores image metadata.

## 7. Hoppscotch test setup

For all requests, set the environment variable `baseUrl` to:

```text
https://capstone-rentnaija.onrender.com/api/v1
```

Set `token` to a valid JWT for the relevant test account and configure the Authorization header as `Bearer {{token}}`.

Suggested test sequence:

1. Sign in as a verified landlord with an approved lister profile.
2. Create or select a property owned by that landlord.
3. PATCH the property with one or more valid editable fields; verify HTTP 200 and updated `data`.
4. Change status using a permitted transition; verify status and status history.
5. Attempt an invalid transition (for example, `deactivated` to `available`); verify HTTP 422.
6. Sign in as a verified, approved authorised agent. Attempt property editing before a grant; verify HTTP 403.
7. As the owning landlord, POST the authorization URL with the agent UUID; no body. Verify HTTP 200.
8. As the agent, retry property management; verify permission is granted.
9. As the agent, DELETE a photo using an image ID belonging to that property; verify the response and gallery update.
10. As the landlord, revoke authorization; verify the agent can no longer manage the property.

Use separate test accounts for landlord, authorised agent and seeker roles. Do not use a real user's token in shared collections. These are suggested integration cases; they are not a claim that every case has been executed against production.
