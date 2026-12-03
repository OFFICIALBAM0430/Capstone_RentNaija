# Property Listing Availability and Status (US-009)

All routes are mounted under `/api/v1/properties`. Authenticated routes require a valid Bearer access token.

## Change listing status

`PATCH /:id/status`

Request body:

```json
{
  "status": "unavailable"
}
```

Supported statuses are `draft`, `available`, `unavailable`, `rented`, and `deactivated`. The service enforces the existing status-transition rules and rejects invalid transitions with HTTP 422.

A verified landlord can change the status of their own listing. A verified agent can do so only when the owning landlord has granted active, property-specific authorization. Other users receive HTTP 403.

Returning a listing to `available` also requires the acting lister to have an approved lister profile.

## Status history

Every successful status update writes a row to `property_status_history` in the same database transaction as the property update. Each record stores:
- Property ID
- User ID of the landlord or authorised agent who made the change
- Previous status
- New status
- Timestamp of the change

If either write fails, the transaction rolls back so the current status and its history remain consistent.

## Search and current status

The public property search endpoint `GET /` returns only listings whose status is `available`; unavailable, rented, draft, and deactivated listings are excluded from default search results.

Authenticated listers can view their own listings, including their current status, through `GET /mine`. Agents see listings for which they have active authorizations. The response includes the `status` field from the property record.

## Related endpoint

`DELETE /:id` remains the soft-deactivation operation. It sets status to `deactivated` and does not physically delete the property.
