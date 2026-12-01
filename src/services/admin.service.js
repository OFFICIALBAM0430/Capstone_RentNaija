const db = require("../config/database");
const ApiError = require("../utils/ApiError");

const listVerificationRequests = async ({ page = 1, limit = 20, status }) => {
  const offset = (page - 1) * limit;

  const query = db("verification_requests")
    .join("users", "verification_requests.user_id", "users.id");

  if (status) {
    query.where("verification_requests.status", status);
  }

  const [{ count }] = await query.clone()
    .count("verification_requests.id as count");

  const requests = await query.clone()
    .select(
      "verification_requests.id",
      "verification_requests.user_id",
      "users.first_name",
      "users.last_name",
      "users.email",
      "users.phone",
      "users.role",
      "verification_requests.identity_document_type",
      "verification_requests.authority_document_type",
      "verification_requests.status",
      "verification_requests.submission_notes",
      "verification_requests.created_at"
    )
    .orderBy("verification_requests.created_at", "desc")
    .limit(limit)
    .offset(offset);

  return {
    requests,
    pagination: {
      page,
      limit,
      total: Number(count),
      total_pages: Math.ceil(Number(count) / limit),
    },
  };
};

const getVerificationRequest = async (requestId) => {
  const request = await db("verification_requests")
    .join("users", "verification_requests.user_id", "users.id")
    .select(
      "verification_requests.id",
      "verification_requests.user_id",
      "users.first_name",
      "users.last_name",
      "users.email",
      "users.phone",
      "users.role",
      "verification_requests.identity_document_type",
      "verification_requests.identity_evidence_reference",
      "verification_requests.identity_evidence_format",
      "verification_requests.authority_document_type",
      "verification_requests.authority_evidence_reference",
      "verification_requests.authority_evidence_format",
      "verification_requests.status",
      "verification_requests.submission_notes",
      "verification_requests.admin_notes",
      "verification_requests.reviewed_at",
      "verification_requests.created_at"
    )
    .where("verification_requests.id", requestId)
    .first();

  if (!request) {
    throw new ApiError(404, "Verification request not found.");
  }

  return request;
};

const reviewVerificationRequest = async (
  requestId,
  adminId,
  { status, admin_notes }
) => {
  return db.transaction(async (trx) => {
    const request = await trx("verification_requests")
      .where({ id: requestId })
      .forUpdate()
      .first();

    if (!request) {
      throw new ApiError(404, "Verification request not found.");
    }

    if (request.status !== "pending") {
      throw new ApiError(409, "This verification request has already been reviewed.");
    }

    const [updatedRequest] = await trx("verification_requests")
      .where({ id: requestId })
      .update({
        status,
        reviewed_by: adminId,
        admin_notes: admin_notes || null,
        reviewed_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      })
      .returning([
        "id",
        "user_id",
        "status",
        "admin_notes",
        "reviewed_by",
        "reviewed_at",
      ]);

    await trx("users")
      .where({ id: request.user_id })
      .update({
        verification_status: status === "approved" ? "verified" : "rejected",
        updated_at: trx.fn.now(),
      });

    return updatedRequest;
  });
};

module.exports = {
  listVerificationRequests,
  getVerificationRequest,
  reviewVerificationRequest,
};
