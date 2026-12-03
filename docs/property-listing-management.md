# Property Listing Management (US-008)

All routes below are mounted under `/api/v1/properties`. Authenticated routes require a valid Bearer access token.

## Edit a listing

`PATCH /:id`

Updates only the supplied fields. The request body is validated with the property update schema and must contain at least one supported field.

Supported fields:
- `title`, `description`, `property_type`
- `state`, `lga`, `area`, `address`
- `rent_amount`, `rent_period`
- `bedrooms`, `bathrooms`
- `amenities`
- `extra_fees` (each fee has a name and may include an amount and description)

The response returns the updated property. Unknown fields are rejected by Joi validation.

## Manage property photos

- `POST /:id/images` — upload one or more images using multipart form-data field `images`.
- `DELETE /:id/images/:imageId` — remove a photo from the selected listing.

Photo upload uses Cloudinary. The listing permission check is performed before the image operation.

## Grant an agent permission for one property

`POST /:id/agents/:agentId/authorization`

Only the verified landlord who owns the property can grant access. The selected agent must:
- Have an active account and the `agent` role.
- Be verified.
- Have an approved lister profile with `lister_type: authorised_agent`.

The permission applies only to the property identified by `:id`; it does not grant access to the landlord's other listings. Repeating the grant reactivates an existing revoked authorization.

## Revoke an agent's permission

`DELETE /:id/agents/:agentId/authorization`

Only the verified owning landlord can revoke an active authorization. After revocation, the agent can no longer edit the listing, change its status, deactivate it, or upload/delete its photos.

## Listing ownership and access rules

- A verified landlord can manage their own listings.
- A verified agent can manage a listing only while the owning landlord's property-specific authorization is active.
- A different landlord, an unapproved agent, a seeker, or an agent without an active grant receives a forbidden response.
- `GET /mine` returns the authenticated landlord's own listings or, for an agent, listings for which the agent has active authorizations.
- Listing status changes and deactivation use the same owner-or-authorized-agent permission check as listing edits.
- Status transitions remain constrained by the existing listing status transition rules. Publishing as `available` also requires the acting lister's profile to be approved.

## Status and deactivation endpoints

- `PATCH /:id/status` — update status subject to the allowed transition rules.
- `DELETE /:id` — soft-deactivates the listing by setting status to `deactivated`; it does not physically delete the property row.

## Database migration

Run the normal Knex migration command to create `property_agent_authorizations`. The table stores the property, owning landlord, agent, and revocation timestamp. A unique constraint prevents duplicate authorization rows for the same property-agent pair.
